(function () {
  var dateElement = document.getElementById('heroMusicDate');
  var brasiliaDate = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });

  // O dia 1 do novo capítulo foi 17/12/2026, no horário de Brasília.
  var chapterStart = Date.UTC(2026, 11, 17);
  var lastDay;
  function updateDiaryDate() {
    var now = new Date();
    var today = brasiliaDate.format(now);
    if (lastDay === today) return;
    lastDay = today;
    dateElement.textContent = today;
    var parts = {};
    brasiliaDate.formatToParts(now).forEach(function (part) {
      parts[part.type] = part.value;
    });
    var calendarDay = Date.UTC(parts.year, parts.month - 1, parts.day);
    var days = Math.max(1, 1 + (calendarDay - chapterStart) / 86400000);
    countUp('statDias', days);
    document.getElementById('navBadgeDias').textContent = days + 'º dia';
    document.getElementById('statDiasLabel').textContent = days === 1 ? 'dia' : 'dias';
  }

  updateDiaryDate();
  // Detecta a virada do dia em Brasília, inclusive com a página aberta.
  window.setInterval(updateDiaryDate, 1000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) updateDiaryDate();
  });
  window.addEventListener('focus', updateDiaryDate);
})();

(function () {
  // ══════════════════════════════════════════════════════════════
  // CONFIGURAÇÃO DO EMAILJS — cole aqui suas 3 chaves depois de
  // criar a conta grátis em https://www.emailjs.com
  //
  // 1) Account → General → copie a "Public Key"     → EMAILJS_PUBLIC_KEY
  // 2) Email Services → adicione o Gmail → copie o "Service ID" → EMAILJS_SERVICE_ID
  // 3) Email Templates → crie um template usando as variáveis
  //    {{to_email}}, {{card_title}}, {{card_date}}, {{message}}
  //    → copie o "Template ID" → EMAILJS_TEMPLATE_ID
  //
  // Enquanto os valores abaixo tiverem "COLE_", o botão usa o
  // mailto: como reserva (continua funcionando normalmente).
  // ══════════════════════════════════════════════════════════════
  var EMAILJS_PUBLIC_KEY  = 'elAhzbNkDmw2Py-vc';
  var EMAILJS_SERVICE_ID  = 'service_d2kvkc7';
  var EMAILJS_TEMPLATE_ID = 'template_8bimhke';
  var DESTINATARIO = 'rodrigo.ferraro.dev@gmail.com';

  // ══════════════════════════════════════════════════════════════
  // CONFIGURAÇÃO DO FIREBASE — banco de dados que guarda as
  // mensagens pra sempre, visível pra qualquer pessoa que abrir
  // a página (funciona liso no GitHub Pages).
  //
  // Como pegar:
  // 1) console.firebase.google.com → "Adicionar projeto"
  // 2) Dentro do projeto → ícone "</>" (Web) → registre um app
  // 3) Copie o objeto "firebaseConfig" que aparece e cole abaixo
  // 4) No menu lateral → Firestore Database → "Criar banco de dados"
  //    → comece em modo de teste (ou configure as regras — veja
  //    o texto que te mando junto com o código)
  // ══════════════════════════════════════════════════════════════
  var firebaseConfig = {
    apiKey: "AIzaSyBfHARsW44dZrIrCAZ14MXhYFkBAFOFohU",
    authDomain: "muraldabebeca.firebaseapp.com",
    projectId: "muraldabebeca",
    storageBucket: "muraldabebeca.firebasestorage.app",
    messagingSenderId: "506473995430",
    appId: "1:506473995430:web:d26f7aad0d92446cb3e867"
  };

  // Mesmo formato de dados e permissões do mural original, com IDs próprios.
  var chapterPrefix = 'capitulo2_';
  var db = null;
  if (firebaseConfig.apiKey.indexOf('COLE_') !== 0 && typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
  }

  function emailjsConfigurado() {
    return EMAILJS_PUBLIC_KEY.indexOf('COLE_') !== 0 &&
           EMAILJS_SERVICE_ID.indexOf('COLE_') !== 0 &&
           EMAILJS_TEMPLATE_ID.indexOf('COLE_') !== 0 &&
           typeof emailjs !== 'undefined';
  }

  if (typeof emailjs !== 'undefined' && emailjsConfigurado()) {
    emailjs.init(EMAILJS_PUBLIC_KEY);
  }

  // Estado por mensagem, compartilhado pelo Firestore; o armazenamento local
  // é um cache e permite importar confirmações feitas antes da sincronização.
  var confirmedViews = new Set();
  var pendingViews = new Set();
  var remoteConfirmedViews = new Set();
  var syncingViews = new Map();
  var failedViewSyncs = new Set();
  var attemptedViewMigrations = new Set();

  function viewStorageKey(messageId) {
    return 'mural:' + chapterPrefix + 'visualizada:' + messageId;
  }

  function isViewConfirmed(messageId) {
    if (confirmedViews.has(messageId)) return true;
    try { return localStorage.getItem(viewStorageKey(messageId)) === '1'; }
    catch (_) { return false; }
  }

  function rememberViewConfirmation(messageId) {
    confirmedViews.add(messageId);
    try { localStorage.setItem(viewStorageKey(messageId), '1'); }
    catch (_) { /* Continua confirmado durante esta sessão. */ }
  }

  function syncViewConfirmation(messageId) {
    if (!db || !messageId || remoteConfirmedViews.has(messageId)) return Promise.resolve();
    if (syncingViews.has(messageId)) return syncingViews.get(messageId);
    failedViewSyncs.delete(messageId);
    attemptedViewMigrations.add(messageId);
    var write = Promise.resolve().then(function () {
      // update mantém os demais campos e não cria mensagens inexistentes.
      return db.collection('mensagens').doc(messageId).update({ visualizada: true });
    }).then(function () {
      remoteConfirmedViews.add(messageId);
      failedViewSyncs.delete(messageId);
    }).catch(function (err) {
      console.error('Erro ao sincronizar visualização:', err);
      if (!remoteConfirmedViews.has(messageId)) failedViewSyncs.add(messageId);
    }).finally(function () {
      syncingViews.delete(messageId);
      refreshActiveViewConfirmation(messageId);
    });
    syncingViews.set(messageId, write);
    refreshActiveViewConfirmation(messageId);
    return write;
  }

  function receiveViewConfirmation(messageId, data, serverAcknowledged) {
    if (data.visualizada === true && serverAcknowledged) {
      var wasRemote = remoteConfirmedViews.has(messageId);
      remoteConfirmedViews.add(messageId);
      failedViewSyncs.delete(messageId);
      rememberViewConfirmation(messageId);
      if (!wasRemote) refreshActiveViewConfirmation(messageId);
    } else if (isViewConfirmed(messageId) && !remoteConfirmedViews.has(messageId) &&
               !attemptedViewMigrations.has(messageId)) {
      // Importa somente leituras já confirmadas neste navegador, sem e-mail.
      syncViewConfirmation(messageId);
    }
  }

  function renderViewSyncStatus(btn, messageId) {
    var status = btn.parentElement && btn.parentElement.querySelector('.view-sync-status');
    if (!status) return;
    var message = '';
    if (isViewConfirmed(messageId) && !remoteConfirmedViews.has(messageId)) {
      if (syncingViews.has(messageId)) message = 'sincronizando leitura...';
      else if (failedViewSyncs.has(messageId) || !db) {
        message = 'leitura salva neste aparelho. Não foi possível sincronizar; reabra a mensagem para tentar novamente.';
      }
    }
    status.textContent = message;
    status.hidden = !message;
  }

  function refreshActiveViewConfirmation(messageId) {
    var btn = activeClone && activeClone.dataset.id === messageId
      ? activeClone.querySelector('.view-confirm-btn') : null;
    if (btn) {
      // Evita recriar os GIFs quando apenas o estado de sincronização muda.
      var shouldBeConfirmed = isViewConfirmed(messageId);
      if (btn.classList.contains('is-confirmed') !== shouldBeConfirmed ||
          btn.disabled !== pendingViews.has(messageId)) {
        renderViewConfirmation(btn, messageId);
      }
      renderViewSyncStatus(btn, messageId);
    }
  }

  // GIFs escolhidos para a confirmação de leitura de cada personagem.
  var viewConfirmationGifs = {
    hk: 'assets/816767-hellokittywave.gif',
    ku: 'assets/932709-kuromicheer.gif',
    mm: 'assets/385998-mymelodyspin.gif'
  };

  function renderViewConfirmation(btn, messageId) {
    var confirmed = isViewConfirmed(messageId);
    var pending = pendingViews.has(messageId);
    btn.classList.toggle('is-confirmed', confirmed);
    btn.disabled = pending;
    if (pending) btn.textContent = confirmed ? 'reenviando...' : 'enviando...';
    else if (confirmed) {
      btn.textContent = 'mensagem visualizada';
      var gifSrc = Object.hasOwn(viewConfirmationGifs, btn.dataset.character)
        ? viewConfirmationGifs[btn.dataset.character] : null;
      if (gifSrc) {
        var gif = document.createElement('img');
        gif.className = 'button-gif';
        gif.src = gifSrc;
        gif.alt = '';
        gif.setAttribute('aria-hidden', 'true');
        btn.prepend(gif);
        btn.appendChild(gif.cloneNode(true));
      }
    }
    else btn.innerHTML = viewConfirmLabel;
    renderViewSyncStatus(btn, messageId);
  }

  function updateViewConfirmation(btn, messageId, animate) {
    renderViewConfirmation(btn, messageId);
    var current = activeClone && activeClone.dataset.id === messageId
      ? activeClone.querySelector('.view-confirm-btn') : null;
    if (current && current !== btn) renderViewConfirmation(current, messageId);
    if (animate && isViewConfirmed(messageId)) {
      (current || btn).classList.add('just-confirmed');
    }
    return current || btn;
  }

  function setViewConfirmationStatus(btn, message) {
    var status = btn.parentElement.querySelector('.view-confirm-status');
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  function sendViewConfirmation(btn, cardTitle, cardDate, messageId, allowResend) {
    var alreadyConfirmed = isViewConfirmed(messageId);
    if ((alreadyConfirmed && !allowResend) || pendingViews.has(messageId)) {
      updateViewConfirmation(btn, messageId, false);
      return;
    }
    setViewConfirmationStatus(btn, '');
    var message = 'Só pra confirmar que vi a mensagem "' + cardTitle + '"' +
      (cardDate ? ' (' + cardDate + ')' : '') + ' no mural. 💌';

    if (emailjsConfigurado()) {
      pendingViews.add(messageId);
      updateViewConfirmation(btn, messageId, false);

      Promise.resolve().then(function () {
        return emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
          to_email: DESTINATARIO,
          card_title: cardTitle,
          card_date: cardDate,
          message: message
        });
      }).then(function () {
        pendingViews.delete(messageId);
        rememberViewConfirmation(messageId);
        syncViewConfirmation(messageId);
        var current = updateViewConfirmation(btn, messageId, true);
        if (alreadyConfirmed) setViewConfirmationStatus(current, 'confirmação reenviada!');
      }).catch(function (err) {
        console.error('Erro ao enviar via EmailJS:', err);
        pendingViews.delete(messageId);
        var current = updateViewConfirmation(btn, messageId, false);
        if (alreadyConfirmed) setViewConfirmationStatus(current, 'não foi possível reenviar, tente de novo.');
        else current.textContent = '⚠ erro ao enviar, tente de novo';
      });
    } else {
      // A leitura foi confirmada, mas o envio pelo app de e-mail é manual.
      var subject = 'Confirmação de visualização: ' + cardTitle;
      var mailtoUrl = 'mailto:' + DESTINATARIO +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent('Oi!\n\n' + message);

      window.location.href = mailtoUrl;
      rememberViewConfirmation(messageId);
      syncViewConfirmation(messageId);
      var current = updateViewConfirmation(btn, messageId, true);
      setViewConfirmationStatus(current, 'e-mail aberto, é só enviar!');
    }
  }

  var overlay = document.getElementById('muralOverlay');
  var viewConfirmLabel = '<img class="button-gif" src="assets/hello-kitty-acenando.gif" alt="" aria-hidden="true">visualizei essa mensagem';
  var activeClone = null;
  var activeOriginal = null;
  var activeRepliesUnsubscribe = null;

  function renderReplies(replyList, snapshot) {
    replyList.innerHTML = '';
    if (snapshot.empty) {
      var empty = document.createElement('p');
      empty.className = 'reply-empty';
      empty.textContent = 'Ainda não há respostas da bebeca.';
      var emptyGif = document.createElement('img');
      emptyGif.className = 'reply-empty-gif';
      emptyGif.src = 'assets/adesivo-20.gif';
      emptyGif.alt = 'Hello Kitty com sono';
      empty.appendChild(emptyGif);
      replyList.appendChild(empty);
      return;
    }
    snapshot.forEach(function (doc) {
      var data = doc.data();
      var item = document.createElement('div');
      item.className = 'reply-item';
      var author = document.createElement('span');
      author.className = 'reply-author';
      author.textContent = data.author || 'Visitante';
      var text = document.createElement('p');
      text.className = 'reply-text';
      text.textContent = data.message || '';
      item.appendChild(author);
      item.appendChild(text);
      replyList.appendChild(item);
    });
  }

  function createReplyPanel(messageId) {
    var panel = document.createElement('section');
    panel.className = 'reply-panel';
    panel.innerHTML =
      '<div class="reply-panel-title">💬 respostas</div>' +
      '<div class="reply-list"></div>' +
      '<form class="reply-form">' +
        '<input type="text" maxlength="40" placeholder="seu nome">' +
        '<textarea rows="3" maxlength="1000" placeholder="escreva uma resposta..." required></textarea>' +
        '<button class="reply-submit" type="submit">responder 💌</button>' +
        '<p class="reply-status"></p>' +
      '</form>';

    panel.addEventListener('click', function (e) { e.stopPropagation(); });
    var list = panel.querySelector('.reply-list');
    var form = panel.querySelector('.reply-form');
    var nameInput = form.querySelector('input');
    var messageInput = form.querySelector('textarea');
    var submit = form.querySelector('button');
    var status = panel.querySelector('.reply-status');

    if (!db || !messageId) {
      form.style.display = 'none';
      list.innerHTML = '<p class="reply-empty">As respostas ficam disponíveis quando a mensagem está salva no mural.</p>';
      return panel;
    }

    activeRepliesUnsubscribe = db.collection('respostas')
      .where('mensagemId', '==', messageId)
      .onSnapshot(function (snapshot) {
        var replies = [];
        snapshot.forEach(function (doc) { replies.push({ id: doc.id, data: doc.data() }); });
        replies.sort(function (a, b) {
          return new Date(a.data.dateISO || 0) - new Date(b.data.dateISO || 0);
        });
        renderReplies(list, {
          empty: replies.length === 0,
          forEach: function (callback) { replies.forEach(function (reply) { callback({ data: function () { return reply.data; } }); }); }
        });
      }, function (err) {
        console.error('Erro ao carregar respostas:', err);
        list.innerHTML = '<p class="reply-empty">Não foi possível carregar as respostas agora.</p>';
      });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var message = messageInput.value.trim();
      if (!message) return;
      submit.disabled = true;
      status.textContent = 'enviando...';
      db.collection('respostas').add({
        mensagemId: messageId,
        author: nameInput.value.trim() || 'Visitante',
        message: message,
        dateISO: new Date().toISOString(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function () {
        messageInput.value = '';
        submit.disabled = false;
        status.textContent = '✔ resposta enviada!';
        setTimeout(function () { status.textContent = ''; }, 1800);
      }).catch(function (err) {
        console.error('Erro ao salvar resposta:', err);
        submit.disabled = false;
        status.textContent = err && err.code === 'permission-denied'
          ? '⚠ sem permissão para salvar. Atualize as regras do Firestore.'
          : '⚠ não foi possível enviar a resposta. (' + ((err && err.code) || 'erro desconhecido') + ')';
      });
    });
    return panel;
  }

  function closeExpanded() {
    if (!activeClone) return;
    var clone = activeClone;

    clone.style.overflowY = 'hidden';
    clone.classList.remove('active');

    overlay.classList.remove('active');
    document.body.classList.remove('mural-locked');
    if (activeOriginal) { activeOriginal.style.visibility = ''; activeOriginal.focus({preventScroll:true}); }
    if (activeRepliesUnsubscribe) activeRepliesUnsubscribe();

    setTimeout(function () { clone.remove(); }, 260);
    activeClone = null;
    activeOriginal = null;
    activeRepliesUnsubscribe = null;
  }

  function expandCard(card) {
    if (activeClone) return;

    activeOriginal = card;

    var clone = card.cloneNode(true);
    clone.classList.add('card-expanded-clone');
    clone.setAttribute('role','dialog');
    clone.setAttribute('aria-modal','true');
    clone.setAttribute('aria-label',card.querySelector('.card-title').textContent);
    clone.style.overflowY = 'auto';

    clone.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('button, input, a, form, textarea')) return;
      e.stopPropagation();
      closeExpanded();
    });

    // Confirmação de leitura individual, exibida somente na mensagem aberta.
    var titleEl = clone.querySelector('.card-title');
    var dateEl = clone.querySelector('.card-date-str');
    var cardTitle = titleEl ? titleEl.textContent.trim() : 'mensagem do mural';
    var cardDate = dateEl ? dateEl.textContent.trim() : '';

    var confirmWrap = document.createElement('div');
    confirmWrap.className = 'view-confirm-wrap';
    var confirmBtn = document.createElement('button');
    confirmBtn.className = 'view-confirm-btn';
    confirmBtn.type = 'button';
    confirmBtn.setAttribute('aria-live', 'polite');
    confirmBtn.dataset.character = card.dataset.character;
    renderViewConfirmation(confirmBtn, card.dataset.id);
    confirmWrap.appendChild(confirmBtn);
    var resendPrompt = document.createElement('div');
    resendPrompt.className = 'view-resend-prompt';
    resendPrompt.hidden = true;
    resendPrompt.innerHTML =
      '<p>você deseja enviar novamente?</p>' +
      '<div class="view-resend-actions">' +
        '<button type="button" class="view-resend-yes">sim</button>' +
        '<button type="button" class="view-resend-no">não</button>' +
      '</div>';
    resendPrompt.addEventListener('click', function (e) { e.stopPropagation(); });
    var resendYes = resendPrompt.querySelector('.view-resend-yes');
    var resendNo = resendPrompt.querySelector('.view-resend-no');
    var confirmStatus = document.createElement('p');
    confirmStatus.className = 'view-confirm-status';
    confirmStatus.setAttribute('role', 'status');
    confirmStatus.hidden = true;
    confirmWrap.appendChild(resendPrompt);
    confirmWrap.appendChild(confirmStatus);
    var syncStatus = document.createElement('p');
    syncStatus.className = 'view-confirm-status view-sync-status';
    syncStatus.setAttribute('role', 'status');
    syncStatus.hidden = true;
    confirmWrap.appendChild(syncStatus);
    clone.appendChild(confirmWrap);
    var close = document.createElement('button');
    close.className = 'letter-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Fechar mensagem');
    close.onclick = closeExpanded;
    clone.prepend(close);

    function closeResendPrompt() {
      resendPrompt.hidden = true;
      confirmBtn.setAttribute('aria-expanded', 'false');
    }

    confirmBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (pendingViews.has(card.dataset.id)) return;
      if (isViewConfirmed(card.dataset.id)) {
        if (!resendPrompt.hidden) {
          closeResendPrompt();
          return;
        }
        setViewConfirmationStatus(confirmBtn, '');
        resendPrompt.hidden = false;
        confirmBtn.setAttribute('aria-expanded', 'true');
        resendNo.focus({preventScroll:true});
      } else {
        sendViewConfirmation(confirmBtn, cardTitle, cardDate, card.dataset.id);
      }
    });

    resendNo.addEventListener('click', function () {
      closeResendPrompt();
      confirmBtn.focus({preventScroll:true});
    });
    resendYes.addEventListener('click', function () {
      closeResendPrompt();
      sendViewConfirmation(confirmBtn, cardTitle, cardDate, card.dataset.id, true);
    });

    clone.appendChild(createReplyPanel(card.dataset.id));

    document.body.appendChild(clone);
    activeClone = clone;
    if (isViewConfirmed(card.dataset.id) && !remoteConfirmedViews.has(card.dataset.id)) {
      syncViewConfirmation(card.dataset.id);
    }
    renderViewSyncStatus(confirmBtn, card.dataset.id);
    close.focus({preventScroll:true});
    card.style.visibility = 'hidden';

    overlay.classList.add('active');
    document.body.classList.add('mural-locked');

    void clone.offsetWidth; // força reflow antes da animação

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        clone.classList.add('active');
        clone.addEventListener('transitionend', function onDone(e) {
          if (e.propertyName !== 'transform') return;
          clone.removeEventListener('transitionend', onDone);
          clone.style.overflowY = 'auto';
        });
      });
    });
  }

  function wireCardClick(card) {
    card.tabIndex = 0;
    card.addEventListener('click', function (e) {
      if (!e.target.closest('button, input, a')) expandCard(card);
    });
    card.addEventListener('keydown', function (e) {
      if (e.target === card && e.key === 'Enter') expandCard(card);
    });
  }
  document.querySelectorAll('.card').forEach(wireCardClick);

  overlay.addEventListener('click', closeExpanded);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeExpanded();
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Tab') return;
    var modal = activeClone || document.querySelector('.add-modal.active');
    if (!modal) return;
    var targets = Array.from(modal.querySelectorAll('button,input,textarea,select,a[href]'))
      .filter(el => el.getClientRects().length && !el.disabled);
    var first = targets[0], last = targets[targets.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  // ── FILTROS (barra superior, menu de meses e sidebar) ──
  var state = { month: 'all', mood: 'all', character: 'all', pinned: false };
  var emptyState = document.getElementById('emptyState');
  var filterControls = document.querySelectorAll('[data-filter]');

  function applyFilters() {
    var visibleCount = 0;
    cardsGrid.querySelectorAll('.month-header').forEach(header => header.remove());
    var groups = new Map();
    cardsGrid.querySelectorAll('.card').forEach(function (card) {
      var d = card.dataset;
      card.hidden = (state.month !== 'all' && d.month !== state.month) ||
        (state.character !== 'all' && d.character !== state.character) ||
        (state.mood !== 'all' && d.mood !== state.mood) ||
        (state.pinned && d.pinned !== 'true');
      if (card.hidden) return;
      visibleCount++;
      if (!groups.has(d.month)) groups.set(d.month, []);
      groups.get(d.month).push(card);
    });
    groups.forEach(function (cards, month) {
      var header = document.createElement('h2');
      header.className = 'month-header';
      header.textContent = month;
      var count = document.createElement('small');
      count.textContent = cards.length + (cards.length === 1 ? ' entrada' : ' entradas');
      header.append(count);
      cards[0].before(header);
    });
    emptyState.style.display = visibleCount ? 'none' : 'block';
    document.getElementById('doneFilters').textContent = 'ver ' + visibleCount + (visibleCount === 1 ? ' mensagem' : ' mensagens');
    var active = Object.values(state).filter(v => v && v !== 'all').length;
    document.getElementById('openFilters').textContent = '☷ Filtros' + (active ? ' (' + active + ')' : '');
  }

  function updateActiveStates() {
    document.querySelectorAll('[data-filter]').forEach(function (el) {
      var type = el.dataset.filter;
      var value = el.dataset.value;
      var isActive = false;
      if (type === 'month') isActive = state.month === value;
      else if (type === 'character') isActive = state.character === value;
      else if (type === 'pinned') isActive = state.pinned === true;
      else if (type === 'mood') {
        isActive = value === 'all' ? (state.mood === 'all' && !state.pinned) : state.mood === value;
      }
      if (value === 'all') isActive = Object.values(state).every(v => !v || v === 'all');
      el.classList.toggle('active', isActive);
      el.setAttribute('aria-pressed', isActive);
    });
  }

  filterControls.forEach(function (el) {
    el.addEventListener('click', function () {
      var type = el.dataset.filter;
      var value = el.dataset.value;

      if (value === 'all') {
        state = {month:'all', mood:'all', character:'all', pinned:false};
      } else if (type === 'month') {
        state.month = (state.month === value) ? 'all' : value;
      } else if (type === 'character') {
        state.character = (state.character === value) ? 'all' : value;
      } else if (type === 'pinned') {
        state.pinned = !state.pinned;
      } else if (type === 'mood') {
        if (value === 'all') {
          state.mood = 'all';
          state.pinned = false;
        } else {
          state.mood = (state.mood === value) ? 'all' : value;
        }
      }

      updateActiveStates();
      applyFilters();
    });
  });

  // ── NOVAS MENSAGENS (formulário + Firestore) ──
  var cardsGrid = document.querySelector('.cards-grid');
  var fab = document.getElementById('fabAdd');
  var addOverlay = document.getElementById('addOverlay');
  var addModal = document.getElementById('addModal');
  var addModalClose = document.getElementById('addModalClose');
  var addForm = document.getElementById('addForm');
  var addFormSubmit = document.getElementById('addFormSubmit');
  var addFormStatus = document.getElementById('addFormStatus');

  var MESES_PT = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  var DIAS_PT = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  var MOOD_EMOJI = { apaixonado: '<img src="assets/adesivo-12.gif" style="width:14px;height:14px;image-rendering:pixelated;vertical-align:middle;">', saudade: '<img src="assets/adesivo-13.gif" style="width:14px;height:14px;image-rendering:pixelated;vertical-align:middle;">', feliz: '<img src="assets/adesivo-14.gif" style="width:14px;height:14px;image-rendering:pixelated;vertical-align:middle;">', animado: '<img src="assets/adesivo-15.gif" style="width:14px;height:14px;image-rendering:pixelated;vertical-align:middle;">' };
  var KU_IMG = '<img src="assets/adesivo-17.gif" style="width:36px;height:36px;image-rendering:pixelated;object-fit:contain;background:#f5f0ff;border-radius:50%;padding:2px" alt="kuromi">';
  var HK_IMG = '<img src="assets/adesivo-16.gif" style="width:36px;height:36px;image-rendering:pixelated;object-fit:contain;background:#fff0f5;border-radius:50%;padding:2px" alt="hello kitty">';
  var MM_IMG = '<img src="assets/adesivo-18.gif" style="width:36px;height:36px;image-rendering:pixelated;object-fit:contain;background:#fff0f8;border-radius:50%;padding:2px" alt="my melody">';
  var CHAR_EMOJI = { hk: HK_IMG, ku: KU_IMG, mm: MM_IMG };

  var publicationDayFormatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  var publicationTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });

  function getPublicationDate(data) {
    var timestamp = data.createdAt && typeof data.createdAt.toDate === 'function'
      ? data.createdAt.toDate() : null;
    if (timestamp && Number.isFinite(timestamp.getTime())) return { date: timestamp, hasTime: true };
    if (typeof data.dateISO !== 'string' || !data.dateISO.trim()) return null;
    var iso = data.dateISO.trim();
    // Uma data antiga sem horário não pode ser apresentada como se fosse meia-noite.
    var dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    var parsed = new Date(dateOnly ? iso + 'T12:00:00-03:00' : iso);
    if (!Number.isFinite(parsed.getTime())) return null;
    return { date: parsed, hasTime: !dateOnly && /T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) };
  }

  // Representa o dia civil de Brasília em UTC apenas para comparar datas.
  function publicationDay(date) {
    var parts = {};
    publicationDayFormatter.formatToParts(date).forEach(function (part) {
      parts[part.type] = part.value;
    });
    return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  }

  function relativeAgo(date, hasTime, now) {
    if (!date || !Number.isFinite(date.getTime())) return 'horário indisponível';
    var diffDays = (publicationDay(now || new Date()) - publicationDay(date)) / 86400000;
    var relative = diffDays <= 0 ? 'hoje' : diffDays === 1 ? 'ontem' : diffDays + ' dias atrás';
    return hasTime ? relative + ' às ' + publicationTimeFormatter.format(date) : relative;
  }

  function refreshPublicationLabels() {
    var now = new Date();
    document.querySelectorAll('.card-ago[data-publication-date]').forEach(function (label) {
      var text = relativeAgo(new Date(label.dataset.publicationDate), label.dataset.hasTime === 'true', now);
      if (label.textContent !== text) label.textContent = text;
    });
  }
  window.setInterval(refreshPublicationLabels, 60000);
  window.addEventListener('focus', refreshPublicationLabels);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refreshPublicationLabels();
  });

  function youtubeEmbedData(rawUrl) {
    var value = String(rawUrl || '').trim();
    if (!value) return null;
    try {
      var parsed = new URL(value);
      var hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
      var parts = parsed.pathname.split('/').filter(Boolean);
      var videoId = '';
      var playlistId = parsed.searchParams.get('list') || '';

      if (hostname === 'youtu.be') {
        videoId = parts[0] || '';
      } else if (hostname === 'youtube.com' || hostname === 'm.youtube.com' || hostname === 'music.youtube.com') {
        if (parts[0] === 'watch') videoId = parsed.searchParams.get('v') || '';
        if (parts[0] === 'embed' || parts[0] === 'shorts') videoId = parts[1] || '';
      } else {
        return null;
      }

      if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
        return {
          url: 'https://www.youtube-nocookie.com/embed/' + videoId + '?rel=0',
          saveUrl: 'https://www.youtube.com/watch?v=' + videoId
        };
      }
      if (/^[A-Za-z0-9_-]{10,80}$/.test(playlistId)) {
        return {
          url: 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(playlistId) + '&rel=0',
          saveUrl: 'https://www.youtube.com/playlist?list=' + playlistId
        };
      }
      return null;
    } catch (err) {
      return null;
    }
  }

  function renderHeroYoutubePlayer(youtubeUrl) {
    var embed = youtubeEmbedData(youtubeUrl);
    var player = document.getElementById('heroMusicPlayer');
    var empty = document.getElementById('heroMusicEmpty');
    var input = document.getElementById('heroYoutubeInput');
    var saveButton = document.getElementById('heroMusicSave');
    player.innerHTML = '';
    document.querySelector('#musicEditor summary').textContent = embed ? 'editar dedicação' : 'escolher música';

    if (!embed) {
      player.hidden = true;
      empty.hidden = false;
      setHeroMusicSaveButton(saveButton, 'salvar');
      return;
    }

    var iframe = document.createElement('iframe');
    iframe.className = 'music-player';
    iframe.src = embed.url;
    iframe.title = 'Player do YouTube Music — música dedicada para este dia';
    iframe.loading = 'lazy';
    iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    iframe.setAttribute('allowfullscreen', '');
    player.appendChild(iframe);
    player.hidden = false;
    empty.hidden = true;
    setHeroMusicSaveButton(saveButton, '', true);
    if (document.activeElement !== input) input.value = youtubeUrl;
  }

  function setHeroMusicSaveButton(button, label, showGif) {
    button.classList.toggle('is-replace', !!showGif);
    button.textContent = showGif ? '' : label;
    button.setAttribute('aria-label', showGif ? 'Trocar música' : label);
    button.title = showGif ? 'Trocar música' : '';
  }

  var currentMusic = {};
  var heroMusicForm = document.getElementById('heroMusicForm');
  var heroYoutubeInput = document.getElementById('heroYoutubeInput');
  var heroMusicSave = document.getElementById('heroMusicSave');
  var heroMusicStatus = document.getElementById('heroMusicStatus');
  var heroMusicName = document.getElementById('heroMusicName');
  var heroMusicNote = document.getElementById('heroMusicNote');
  function musicDate(entry) {
    var date = entry.updatedAt && entry.updatedAt.toDate ? entry.updatedAt.toDate() :
      (entry.dateISO ? new Date(entry.dateISO) : null);
    return date && !isNaN(date.getTime()) ? date : null;
  }


  heroMusicForm.addEventListener('submit', function (event) {
    event.preventDefault();
    if (heroMusicSave.disabled) return;
    var youtubeUrl = heroYoutubeInput.value.trim();
    var track = youtubeEmbedData(youtubeUrl);
    if (!track) {
      heroMusicStatus.textContent = '⚠ cole um link válido do YouTube Music.';
      heroYoutubeInput.focus();
      return;
    }
    if (!db) {
      heroMusicStatus.textContent = '⚠ o banco do mural ainda não está disponível.';
      return;
    }

    var configs = db.collection('configuracoes');
    var entry = {
      type: 'music-history-capitulo2',
      chapter: 'capitulo2',
      youtubeUrl: track.saveUrl,
      name: heroMusicName.value.trim(),
      note: heroMusicNote.value.trim(),
      dateISO: new Date().toISOString(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    heroMusicSave.disabled = true;
    setHeroMusicSaveButton(heroMusicSave, 'salvando...');
    heroMusicStatus.textContent = '';

    // Cada dedicação é uma entrada do capítulo novo. A mais recente toca no player.
    configs.add(entry).then(function () {
      document.getElementById('musicEditor').open = false;
      heroMusicName.value = '';
      heroMusicNote.value = '';
      heroMusicStatus.textContent = '✔ música atualizada e guardada no nosso histórico!';
      setTimeout(function () { heroMusicStatus.textContent = ''; }, 3500);
    }).catch(function (err) {
      console.error('Erro ao salvar música e histórico:', err);
      heroMusicStatus.textContent = err && err.code === 'permission-denied'
        ? '⚠ O Firebase recusou a música. Confira as regras de music-history-capitulo2 no projeto muraldabebeca.'
        : '⚠ não foi possível salvar. Tente novamente.';
    }).then(function () {
      heroMusicSave.disabled = false;
      setHeroMusicSaveButton(heroMusicSave, currentMusic.youtubeUrl ? '' : 'salvar', !!currentMusic.youtubeUrl);
    });
  });

  if (db) {
    db.collection('configuracoes').where('type', 'in', ['music-history', 'music-history-capitulo2']).onSnapshot(function (snapshot) {
      var entries = [];
      snapshot.forEach(function (doc) {
        var data = doc.data();
        if (data.chapter === 'capitulo2') entries.push(data);
      });
      entries.sort(function (a, b) {
        return (musicDate(b) || 0) - (musicDate(a) || 0);
      });
      currentMusic = entries[0] || {};
      var savedName = document.getElementById('heroMusicSavedName');
      var savedNote = document.getElementById('heroMusicSavedNote');
      savedName.dataset.original = currentMusic.name || '';
      showTrack(savedName, currentMusic.name || '');
      savedNote.textContent = currentMusic.note || '';
      savedName.hidden = !savedName.textContent;
      savedNote.hidden = !savedNote.textContent;
      document.getElementById('heroMusicDedication').hidden = savedName.hidden && savedNote.hidden;
      renderHeroYoutubePlayer(currentMusic.youtubeUrl || '');
    }, function (err) {
      console.error('Erro ao carregar música do dia:', err);
      heroMusicStatus.textContent = '⚠ não foi possível carregar a música agora.';
    });
  }


  function getMessageImages(data) {
    var images = [];
    if (Array.isArray(data.images)) {
      images = images.concat(data.images.filter(function (image) { return image && image.url; }).map(function (image) {
        return Object.assign({ source: 'storage' }, image);
      }));
    }
    if (data.imageData && data.imageData.url) images.push(Object.assign({ source: 'inline' }, data.imageData));
    if (!images.length && data.imageUrl) images.push({ id: 'legacy', url: data.imageUrl, name: 'Imagem da mensagem' });
    return images;
  }

  function appendImageToGallery(gallery, image) {
    if (!gallery || !image || !image.url) return;
    var imageId = String(image.id || image.url);
    var duplicate = Array.prototype.some.call(gallery.querySelectorAll('.card-image-link'), function (link) {
      return link.dataset.imageId === imageId;
    });
    if (duplicate) return;

    var link = document.createElement('a');
    link.className = 'card-image-link';
    link.href = image.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.imageId = imageId;
    link.dataset.imageSource = image.source || '';
    link.setAttribute('aria-label', 'Abrir imagem em tamanho completo');

    var img = document.createElement('img');
    img.className = 'card-image';
    img.src = image.url;
    img.alt = image.name ? 'Imagem anexada: ' + image.name : 'Imagem anexada à mensagem';
    img.loading = 'lazy';
    link.appendChild(img);
    link.addEventListener('click', function (event) { event.stopPropagation(); });
    gallery.appendChild(link);
  }

  function renderMessageImages(card, data) {
    var gallery = card.querySelector('.card-images');
    var images = getMessageImages(data);
    images.forEach(function (image) { appendImageToGallery(gallery, image); });
    syncImageControls(card, images.length > 0);
  }

  function syncImageControls(card, hasImage) {
    var addButton = card.querySelector('.card-image-add');
    var removeButton = card.querySelector('.card-image-remove');
    if (addButton && !addButton.disabled) addButton.textContent = hasImage ? '📷 trocar imagem' : '📷 adicionar imagem';
    if (removeButton) removeButton.hidden = !hasImage;
  }

  function eachCardWithId(messageId, callback) {
    document.querySelectorAll('.card[data-id]').forEach(function (card) {
      if (card.dataset.id === messageId) callback(card);
    });
  }

  function setImageUploadState(messageId, options) {
    eachCardWithId(messageId, function (card) {
      var button = card.querySelector('.card-image-add');
      var status = card.querySelector('.card-image-status');
      if (button) {
        button.disabled = !!options.busy;
        button.textContent = options.buttonText || (card.querySelector('.card-image-link') ? '📷 trocar imagem' : '📷 adicionar imagem');
      }
      if (status) status.textContent = options.statusText || '';
    });
  }

  function appendUploadedImage(messageId, image) {
    eachCardWithId(messageId, function (card) {
      var gallery = card.querySelector('.card-images');
      if (image.source === 'inline') {
        gallery.querySelectorAll('.card-image-link[data-image-source="inline"]').forEach(function (oldImage) { oldImage.remove(); });
      }
      appendImageToGallery(gallery, image);
      syncImageControls(card, true);
    });
  }

  function setImageRemovalState(messageId, busy, statusText) {
    eachCardWithId(messageId, function (card) {
      var addButton = card.querySelector('.card-image-add');
      var removeButton = card.querySelector('.card-image-remove');
      var status = card.querySelector('.card-image-status');
      if (addButton) addButton.disabled = busy;
      if (removeButton) {
        removeButton.disabled = busy;
        removeButton.textContent = busy ? 'removendo...' : '🗑 remover imagem';
      }
      if (status) status.textContent = statusText || '';
    });
  }

  function clearMessageImages(messageId) {
    eachCardWithId(messageId, function (card) {
      var gallery = card.querySelector('.card-images');
      if (gallery) gallery.innerHTML = '';
      card.style.height = 'auto';
      card.style.minHeight = '0';
      syncImageControls(card, false);
    });
  }

  function removeMessageImages(messageId) {
    if (!window.confirm('Remover a imagem desta mensagem?')) return;
    if (!db) {
      setImageRemovalState(messageId, false, '⚠ o banco do mural ainda não está disponível.');
      return;
    }

    setImageRemovalState(messageId, true, 'removendo imagem...');
    db.collection('mensagens').doc(messageId).update({
      imageData: firebase.firestore.FieldValue.delete(),
      imageUrl: firebase.firestore.FieldValue.delete(),
      images: firebase.firestore.FieldValue.delete()
    }).then(function () {
      clearMessageImages(messageId);
      setImageRemovalState(messageId, false, '✔ imagem removida!');
      setTimeout(function () { setImageRemovalState(messageId, false, ''); }, 2200);
    }).catch(function (err) {
      console.error('Erro ao remover imagem:', err);
      setImageRemovalState(messageId, false, err && err.code === 'permission-denied'
        ? '⚠ sem permissão para alterar esta mensagem.'
        : '⚠ não foi possível remover a imagem. Tente novamente.');
    });
  }

  function compressImageForFirestore(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Não foi possível ler o arquivo.')); };
      reader.onload = function () {
        // GIFs pequenos são mantidos como enviados, inclusive com animação.
        if (file.type === 'image/gif' && file.size <= 480 * 1024) {
          resolve({ url: reader.result, type: file.type, size: file.size });
          return;
        }

        var img = new Image();
        img.onerror = function () { reject(new Error('O arquivo não é uma imagem válida.')); };
        img.onload = function () {
          var maxSide = 1600;
          var scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
          var width = Math.max(1, Math.round(img.naturalWidth * scale));
          var height = Math.max(1, Math.round(img.naturalHeight * scale));
          var canvas = document.createElement('canvas');
          var context = canvas.getContext('2d');
          var dataUrl = '';
          var quality = 0.84;
          var maxEncodedLength = 650000;

          for (var attempt = 0; attempt < 8; attempt++) {
            canvas.width = width;
            canvas.height = height;
            context = canvas.getContext('2d');
            context.clearRect(0, 0, width, height);
            context.drawImage(img, 0, 0, width, height);
            dataUrl = canvas.toDataURL('image/webp', quality);
            if (dataUrl.length <= maxEncodedLength) break;
            if (quality > 0.58) {
              quality -= 0.09;
            } else {
              width = Math.max(1, Math.round(width * 0.78));
              height = Math.max(1, Math.round(height * 0.78));
            }
          }

          if (!dataUrl || dataUrl.length > maxEncodedLength) {
            reject(new Error('A imagem ficou grande demais mesmo após a otimização.'));
            return;
          }
          resolve({
            url: dataUrl,
            type: dataUrl.slice(5, dataUrl.indexOf(';')) || 'image/webp',
            size: Math.round(dataUrl.length * 0.75)
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function uploadMessageImage(messageId, file) {
    var allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    var maxSize = 10 * 1024 * 1024;

    if (!file || allowedTypes.indexOf(file.type) === -1) {
      setImageUploadState(messageId, { statusText: '⚠ escolha uma imagem JPG, PNG, WEBP ou GIF.' });
      return;
    }
    if (file.size > maxSize) {
      setImageUploadState(messageId, { statusText: '⚠ a imagem deve ter no máximo 10 MB.' });
      return;
    }
    if (!db) {
      setImageUploadState(messageId, { statusText: '⚠ o banco do mural ainda não está disponível.' });
      return;
    }

    var imageId = Date.now() + '-' + Math.random().toString(36).slice(2, 9);
    setImageUploadState(messageId, { busy: true, buttonText: 'preparando imagem...', statusText: 'otimizando para enviar mais rápido' });

    compressImageForFirestore(file).then(function (optimized) {
      var image = {
        id: imageId,
        url: optimized.url,
        name: file.name,
        type: optimized.type,
        size: optimized.size,
        source: 'inline',
        uploadedAtISO: new Date().toISOString()
      };
      setImageUploadState(messageId, { busy: true, buttonText: 'salvando imagem...', statusText: 'só mais um instante' });
      return db.collection('mensagens').doc(messageId).update({ imageData: image }).then(function () { return image; });
    }).then(function (image) {
      appendUploadedImage(messageId, image);
      setImageUploadState(messageId, { statusText: '✔ imagem adicionada!' });
      setTimeout(function () { setImageUploadState(messageId, {}); }, 2200);
    }).catch(function (err) {
      console.error('Erro ao salvar imagem:', err);
      var message = err && err.code === 'permission-denied'
        ? '⚠ sem permissão para atualizar esta mensagem no banco.'
        : '⚠ não foi possível salvar a imagem. Tente outra imagem.';
      setImageUploadState(messageId, { statusText: message });
    });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('.card-image-add');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    var card = button.closest('.card');
    var input = card && card.querySelector('.card-image-input');
    if (input) input.click();
  });

  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('.card-image-remove');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    var card = button.closest('.card');
    if (card && card.dataset.id) removeMessageImages(card.dataset.id);
  });

  document.addEventListener('change', function (event) {
    if (!event.target.classList || !event.target.classList.contains('card-image-input')) return;
    event.stopPropagation();
    var input = event.target;
    var card = input.closest('.card');
    var file = input.files && input.files[0];
    input.value = '';
    if (card && card.dataset.id && file) uploadMessageImage(card.dataset.id, file);
  });

  // Cria o elemento DOM de um card a partir dos dados salvos
  function renderCard(id, data) {
    var publication = getPublicationDate(data);
    var date = publication ? publication.date : new Date();
    var calendarDate = publicationDay(date);
    var card = document.createElement('div');
    var character = Object.hasOwn(CHAR_EMOJI, data.character) ? data.character : '';
    var mood = Object.hasOwn(MOOD_EMOJI, data.mood) ? data.mood : '';
    card.className = 'card ' + character;
    card.dataset.id = id;
    card.dataset.month = MESES_PT[calendarDate.getUTCMonth()] + ' ' + calendarDate.getUTCFullYear();
    card.dataset.character = data.character;
    card.dataset.mood = data.mood;
    card.dataset.pinned = data.pinned ? 'true' : 'false';
    if (data.pinned) card.classList.add('pinned');
    if (data.fromPrincesaBeca) card.classList.add('rebeca-post');

    var moodEmoji = MOOD_EMOJI[mood] || '✨';
    var charEmoji = CHAR_EMOJI[character] || '💌';

    card.innerHTML =
      '<div class="card-accent ' + character + '"></div>' +
        '<div class="card-body">' +
        '<div class="card-top-row">' +
          '<div class="card-date-block">' +
            '<span class="card-weekday ' + character + '">' + DIAS_PT[calendarDate.getUTCDay()] + '</span>' +
            '<span class="card-date-str">' + calendarDate.getUTCDate() + ' ' + MESES_PT[calendarDate.getUTCMonth()].slice(0,3) + ' ' + calendarDate.getUTCFullYear() + '</span>' +
          '</div>' +
          '<div class="card-emoji-big">' + charEmoji + '</div>' +
        '</div>' +
        (data.fromPrincesaBeca ? '<div class="rebeca-tag">💖 mensagem da Princesa Beca</div>' : '') +
        '<div class="card-title"></div>' +
        '<div class="card-msg"></div>' +
        '<div class="card-images" aria-label="Imagens da mensagem"></div>' +
        '<div class="card-image-actions">' +
          '<div class="card-image-buttons">' +
            '<button type="button" class="card-image-add">📷 adicionar imagem</button>' +
            '<button type="button" class="card-image-remove" hidden>🗑 remover imagem</button>' +
          '</div>' +
          '<input class="card-image-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Selecionar imagem para esta mensagem">' +
          '<p class="card-image-status" aria-live="polite"></p>' +
        '</div>' +
      '</div>' +
      '<div class="card-footer">' +
        '<div class="mood-tag ' + mood + '">' + moodEmoji + ' ' + mood + '</div>' +
        '<span class="card-ago"></span>' +
      '</div>';

    // texto via textContent evita qualquer HTML indevido digitado no formulário
    var agoLabel = card.querySelector('.card-ago');
    if (publication) {
      agoLabel.dataset.publicationDate = date.toISOString();
      agoLabel.dataset.hasTime = String(publication.hasTime);
    }
    agoLabel.textContent = relativeAgo(publication ? date : null, publication && publication.hasTime);
    card.querySelector('.card-title').textContent = data.title;
    card.querySelector('.card-msg').textContent = data.message;
    renderMessageImages(card, data);

    wireCardClick(card);
    return card;
  }

  function openAddModal() {
    addOverlay.classList.add('active');
    addModal.classList.add('active');
    addModal.scrollTop = 0;
    addModalClose.focus({preventScroll:true});
    document.body.classList.add('mural-locked');
  }
  function closeAddModal() {
    if (!addModal.classList.contains('active')) return;
    fab.focus({preventScroll:true});
    addOverlay.classList.remove('active');
    addModal.classList.remove('active');
    document.body.classList.remove('mural-locked');
    addFormStatus.textContent = '';
  }

  fab.addEventListener('click', openAddModal);
  addModalClose.addEventListener('click', closeAddModal);
  addOverlay.addEventListener('click', closeAddModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAddModal();
  });

  addForm.addEventListener('submit', function (e) {
    e.preventDefault();

    if (!db) {
      addFormStatus.textContent = '⚠ o banco de dados ainda não foi configurado (veja firebaseConfig no código).';
      return;
    }

    var data = {
      character: document.getElementById('fCharacter').value,
      mood: document.getElementById('fMood').value,
      title: document.getElementById('fTitle').value.trim(),
      message: document.getElementById('fMessage').value.trim(),
      pinned: document.getElementById('fPinned').checked,
      fromPrincesaBeca: document.getElementById('fFromRebeca').checked,
      images: [],
      dateISO: new Date().toISOString(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    if (!data.title || !data.message) return;

    addFormSubmit.disabled = true;
    addFormStatus.textContent = 'publicando...';

    var messages = db.collection('mensagens');
    var ref = messages.doc(chapterPrefix + messages.doc().id);
    ref.set(data).then(function () {
      addForm.reset();
      addFormSubmit.disabled = false;
      addFormStatus.textContent = '✔ mensagem publicada!';
      setTimeout(closeAddModal, 900);
    }).catch(function (err) {
      console.error('Erro ao salvar no Firestore:', err);
      addFormSubmit.disabled = false;
      addFormStatus.textContent = '⚠ erro ao publicar, tente de novo.';
    });
  });

  function atualizarEstatísticas(snapshot) {
    var moodCounts = { apaixonado: 0, saudade: 0, feliz: 0, animado: 0 };
    var charCounts = { hk: 0, ku: 0, mm: 0 };
    var pinnedCount = 0;
    var monthCounts = {}; // { 'agosto 2026': N, ... }
    var total = 0;

    snapshot.forEach(function (doc) {
      var data = doc.data();
      total++;
      var publication = getPublicationDate(data);
      var date = publicationDay(publication ? publication.date : new Date());

      if (moodCounts.hasOwnProperty(data.mood)) moodCounts[data.mood]++;
      if (charCounts.hasOwnProperty(data.character)) charCounts[data.character]++;
      if (data.pinned) pinnedCount++;

      var mes = MESES_PT[date.getUTCMonth()];
      var ano = date.getUTCFullYear();
      var label = mes + ' ' + ano;
      monthCounts[label] = (monthCounts[label] || 0) + 1;
    });

    // Hero stats
    countUp('statEntradas', total);

    // Filter bar
    document.getElementById('fCountAll').textContent = total;
    document.getElementById('fCountApaixonado').textContent = moodCounts.apaixonado;
    document.getElementById('fCountSaudade').textContent = moodCounts.saudade;
    document.getElementById('fCountFeliz').textContent = moodCounts.feliz;
    document.getElementById('fCountAnimado').textContent = moodCounts.animado;
    document.getElementById('fCountPinned').textContent = pinnedCount;

    // Sidebar – personagem
    document.getElementById('sCharHk').textContent = charCounts.hk;
    document.getElementById('sCharKu').textContent = charCounts.ku;
    document.getElementById('sCharMm').textContent = charCounts.mm;

    // Sidebar – humor
    document.getElementById('sMoodApaixonado').textContent = moodCounts.apaixonado;
    document.getElementById('sMoodSaudade').textContent = moodCounts.saudade;
    document.getElementById('sMoodFeliz').textContent = moodCounts.feliz;
    document.getElementById('sMoodAnimado').textContent = moodCounts.animado;

    // Sidebar – meses (dinâmico)
    var sidebarMonths = document.getElementById('sidebarMonths');
    sidebarMonths.innerHTML = '';
    Object.keys(monthCounts).forEach(function (label) {
      var item = document.createElement('div');
      item.className = 'sidebar-item';
      item.dataset.filter = 'month';
      item.dataset.value = label;
      item.innerHTML =
        label +
        '<span class="sidebar-num">' + monthCounts[label] + '</span>';
      item.addEventListener('click', function () {
        state.month = (state.month === label) ? 'all' : label;
        updateActiveStates();
        applyFilters();
      });
      sidebarMonths.appendChild(item);
    });

    updateActiveStates();
  }

  // Escuta o banco em tempo real: toda mensagem nova aparece pra todo mundo, na hora
  if (db) {
    db.collection('mensagens')
      .orderBy(firebase.firestore.FieldPath.documentId())
      .startAt(chapterPrefix).endAt(chapterPrefix + '\uf8ff')
      .onSnapshot(function (snapshot) {
      // A consulta por intervalo ordena por ID. Exiba as mais recentes primeiro.
      function created(doc) {
        var data = doc.data();
        return data.createdAt && data.createdAt.toMillis
          ? data.createdAt.toMillis() : Date.parse(data.dateISO) || 0;
      }
      var entries = snapshot.docs.slice().sort((a,b) => created(b) - created(a));
      emptyState.querySelector('p').textContent = entries.length
        ? 'nenhuma entrada por aqui ainda...'
        : 'Um novo capítulo começa aqui. A primeira cartinha pode ser sua.';
      document.querySelectorAll('.cards-grid .card[data-id]').forEach(function (el) { el.remove(); });
      // Mantém a ordem cronológica dos meses e destaca as fixadas em cada mês.
      var months = new Map();
      entries.forEach(function (doc) {
        var data = doc.data();
        receiveViewConfirmation(doc.id, data, !doc.metadata.hasPendingWrites);
        var card = renderCard(doc.id, data);
        if (activeClone && activeClone.dataset.id === doc.id) {
          card.style.visibility = 'hidden';
          activeOriginal = card;
        }
        if (!months.has(card.dataset.month)) months.set(card.dataset.month, []);
        months.get(card.dataset.month).push(card);
      });
      months.forEach(cards => {
        cards.sort((a,b) => Number(b.classList.contains('pinned')) - Number(a.classList.contains('pinned')));
        cardsGrid.append(...cards);
      });
      atualizarEstatísticas(entries);
      applyFilters();
    }, function (err) {
      console.error('Erro ao carregar mensagens do Firestore:', err);
      emptyState.style.display = 'block';
      emptyState.querySelector('p').textContent = 'Não foi possível carregar as mensagens. Tente recarregar a página.';
    });
  }

  if (!db) {
    emptyState.style.display = 'block';
    emptyState.querySelector('p').textContent = 'Mural indisponível. Confira sua conexão e recarregue a página.';
  }

})();

setupDiary()
