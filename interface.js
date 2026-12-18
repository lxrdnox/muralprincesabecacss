// Apenas marcação fixa. Mensagens e dedicatórias são inseridas via textContent.
(function () {
  const sky = `<div class="sky" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`

  const header = `<div class="topnav">
  <div class="nav-brand">
    <img src="assets/adesivo-1.gif" style="width:22px;height:22px;image-rendering:pixelated;vertical-align:middle;">
    mural da minha princesa <img src="assets/adesivo-1.gif" style="width:22px;height:22px;image-rendering:pixelated;vertical-align:middle;">
  </div>
  <div class="nav-links">
    <button class="nav-link active" data-filter="month" data-value="all">Todos</button>
    <span class="nav-badge" id="navBadgeDias">1º dia</span>
  </div>
</div>`

  const cover = `<div class="hero">
  <div class="hero-left">
    <div class="hero-eyebrow">diário visual</div>
    <h1><img src="assets/adesivo-2.gif" style="width:32px;height:32px;image-rendering:pixelated;vertical-align:middle;"> um cantinho <img src="assets/adesivo-3.gif" style="width:32px;height:32px;image-rendering:pixelated;vertical-align:middle;"><br><img src="assets/adesivo-4.gif" style="width:32px;height:32px;image-rendering:pixelated;vertical-align:middle;"> <span>apenas para você</span> <img src="assets/adesivo-4.gif" style="width:32px;height:32px;image-rendering:pixelated;vertical-align:middle;"></h1>
    <p class="hero-sub">Cada entrada é uma memória guardada com carinho. Um dia de cada vez, pra você. <img src="assets/adesivo-5.gif" style="width:22px;height:22px;image-rendering:pixelated;vertical-align:middle;"></p>
    <a class="chapter-back" href="https://lxrdnox.github.io/muraldaprincesabeca/?v=memorias"><span aria-hidden="true">←</span> Revisitar nossas memórias</a>
    <div class="hero-stats">
      <div class="stat">
        <span class="stat-num" id="statEntradas">0</span>
        <span class="stat-label">entradas</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat">
        <span class="stat-num" id="statDias">1</span>
        <span class="stat-label" id="statDiasLabel">dia</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat">
        <span class="stat-num">∞</span>
        <span class="stat-label">amor</span>
      </div>
    </div>
    <a class="hero-music hero-music-history-card music-history-open" href="musicas.html">
      <span class="history-gift-title"><img class="history-gift" src="assets/adesivo-6.gif" alt="" aria-hidden="true"><span>Músicas que te dedico neste mural.</span><img class="history-gift" src="assets/adesivo-6.gif" alt="" aria-hidden="true"></span>
      <small class="history-description"><img class="history-description-gif" src="assets/adesivo-7.gif" alt="" aria-hidden="true"><span>Registro de todas as músicas do mural</span><img class="history-description-gif" src="assets/adesivo-7.gif" alt="" aria-hidden="true"></small>
      <span class="history-click-hint"><span>Clique aqui para ver as músicas</span><img class="history-click-gif" src="assets/adesivo-8.gif" alt="" aria-hidden="true"></span>
    </a>
  </div>
  <div class="hero-right">
    <section class="hero-music hero-music-daily" aria-labelledby="heroMusicTitle">
      <div class="hero-music-title" id="heroMusicTitle"><img class="hero-music-icon" src="assets/adesivo-9.gif" alt="Hello Kitty acenando"><span>Música que te dedico para o dia: <span id="heroMusicDate"></span></span><img class="hero-music-icon" src="assets/adesivo-10.gif" alt="Hello Kitty e Dear Daniel"></div>
      <div class="hero-music-empty" id="heroMusicEmpty">Cole um link do YouTube Music abaixo para escolher a música do dia 💖</div>
      <div class="hero-music-player" id="heroMusicPlayer" hidden></div>
      <div class="hero-music-dedication" id="heroMusicDedication" hidden aria-live="polite">
        <p class="hero-music-saved-name" id="heroMusicSavedName" hidden></p>
        <p class="hero-music-saved-note" id="heroMusicSavedNote" hidden></p>
      </div>
      <details id="musicEditor"><summary>escolher música</summary>
      <form class="hero-music-form" id="heroMusicForm">
        <input class="hero-music-input" id="heroYoutubeInput" type="text" inputmode="url" autocomplete="off" placeholder="cole o link do YouTube Music" aria-label="Link do YouTube Music">
        <button class="hero-music-save" id="heroMusicSave" type="submit" style="--hero-replace-gif: url('assets/adesivo-11.gif')">salvar</button>
        <input class="hero-music-input hero-music-detail" id="heroMusicName" type="text" maxlength="120" placeholder="Nome da música e artista (opcional)" aria-label="Nome da música e artista (opcional)">
        <textarea class="hero-music-input hero-music-detail" id="heroMusicNote" maxlength="500" placeholder="Escolhi essa música porque… (opcional)" aria-label="Por que escolhi esta música (opcional)"></textarea>
      </form></details>
      <p class="hero-music-status" id="heroMusicStatus" aria-live="polite"></p>

    </section>
  </div>
</div>`

  const filters = `<div class="filterbar">
  <button id="openFilters">☷ Filtros</button>
  <button class="filter-btn active" data-filter="mood" data-value="all">Todos <span class="filter-count" id="fCountAll">0</span></button>
  <button class="filter-btn" data-filter="mood" data-value="apaixonado"><img src="assets/adesivo-12.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> apaixonado <span class="filter-count" id="fCountApaixonado">0</span></button>
  <button class="filter-btn" data-filter="mood" data-value="saudade"><img src="assets/adesivo-13.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> saudade <span class="filter-count" id="fCountSaudade">0</span></button>
  <button class="filter-btn" data-filter="mood" data-value="feliz"><img src="assets/adesivo-14.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> feliz <span class="filter-count" id="fCountFeliz">0</span></button>
  <button class="filter-btn" data-filter="mood" data-value="animado"><img src="assets/adesivo-15.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> animado <span class="filter-count" id="fCountAnimado">0</span></button>
  <button class="filter-btn" data-filter="pinned" data-value="true">📌 fixados <span class="filter-count" id="fCountPinned">0</span></button>
</div>`

  const wall = `<div class="layout">

  <!-- SIDEBAR -->
  <dialog id="filterDialog" aria-label="Filtros do mural"></dialog>
  <aside class="sidebar">
    <button id="clearFilters">limpar filtros</button>
    <div class="sidebar-section">
      <div class="sidebar-title">meses</div>
      <div id="sidebarMonths"></div>
    </div>
    <div class="sidebar-section">
      <div class="sidebar-title">personagem</div>
      <div class="sidebar-item" data-filter="character" data-value="hk">
        <img src="assets/adesivo-16.gif" style="width:18px;height:18px;image-rendering:pixelated;vertical-align:middle;">
        Hello Kitty
        <span class="sidebar-num" id="sCharHk">0</span>
      </div>
      <div class="sidebar-item" data-filter="character" data-value="ku">
        <img src="assets/adesivo-17.gif" style="width:18px;height:18px;image-rendering:pixelated;vertical-align:middle;">
        Kuromi
        <span class="sidebar-num" id="sCharKu">0</span>
      </div>
      <div class="sidebar-item" data-filter="character" data-value="mm">
        <img src="assets/adesivo-18.gif" style="width:18px;height:18px;image-rendering:pixelated;vertical-align:middle;">
        My Melody
        <span class="sidebar-num" id="sCharMm">0</span>
      </div>
    </div>
    <div class="sidebar-section">
      <div class="sidebar-title">humor</div>
      <div class="sidebar-item" data-filter="mood" data-value="apaixonado"><img src="assets/adesivo-12.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> apaixonado <span class="sidebar-num" id="sMoodApaixonado">0</span></div>
      <div class="sidebar-item" data-filter="mood" data-value="saudade"><img src="assets/adesivo-13.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> saudade <span class="sidebar-num" id="sMoodSaudade">0</span></div>
      <div class="sidebar-item" data-filter="mood" data-value="feliz"><img src="assets/adesivo-14.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> feliz <span class="sidebar-num" id="sMoodFeliz">0</span></div>
      <div class="sidebar-item" data-filter="mood" data-value="animado"><img src="assets/adesivo-15.gif" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;"> animado <span class="sidebar-num" id="sMoodAnimado">0</span></div>
    </div>
    <button id="doneFilters">ver mensagens</button>
  </aside>

  <!-- CONTENT -->
  <main class="content">

    <div class="cards-grid">
    </div>

    <div class="empty-state" id="emptyState" style="display:none">
      <span class="empty-emoji">🌷</span>
      <p>nenhuma entrada por aqui ainda...</p>
    </div>
  </main>
</div>`

  const composer = `<button id="fabAdd" class="fab-add" title="nova mensagem" aria-label="Nova mensagem"></button>

<div class="mural-overlay" id="addOverlay"></div>
<div class="add-modal" id="addModal" role="dialog" aria-modal="true" aria-label="nova mensagem">
  <div class="add-modal-header">
    <span>✏️ nova mensagem</span>
    <button type="button" class="add-modal-close" id="addModalClose">✕</button>
  </div>
  <form id="addForm" class="add-form">
    <label>
      personagem
      <select id="fCharacter" required>
        <option value="hk">Hello Kitty</option>
        <option value="ku">Kuromi</option>
        <option value="mm">My Melody</option>
      </select>
    </label>
    <label>
      humor
      <select id="fMood" required>
        <option value="apaixonado">apaixonado</option>
        <option value="saudade">saudade</option>
        <option value="feliz">feliz</option>
        <option value="animado">animado</option>
      </select>
    </label>
    <label>
      título
      <input type="text" id="fTitle" maxlength="60" placeholder="um título curtinho" required>
    </label>
    <label>
      mensagem
      <textarea id="fMessage" rows="4" maxlength="5000" placeholder="escreva aqui..." required></textarea>
    </label>
    <label class="add-form-check">
      <input type="checkbox" id="fPinned">
      fixar essa mensagem no topo
    </label>
    <label class="add-form-check">
      <input type="checkbox" id="fFromRebeca">
      destacar como mensagem da Rebeca ✨
    </label>
    <button type="submit" class="add-form-submit" id="addFormSubmit">publicar no mural <img class="button-gif" src="assets/kuromi-beijo.gif" alt="" aria-hidden="true"></button>
    <p class="add-form-status" id="addFormStatus"></p>
  </form>
</div>`

  const footer = `<div class="page-footer">
  <img class="footer-kuromi" src="assets/adesivo-19.gif" alt="kuromi">
  feito com muito amor para você, minha princesa
  <img class="footer-kuromi" src="assets/adesivo-19.gif" alt="kuromi">
</div>`

  const overlay = `<div class="mural-overlay" id="muralOverlay"></div>`

  const chat = `<button type="button" class="chat-launch" id="chatOpen" aria-haspopup="dialog" aria-controls="privateChat">💬 Nosso chat</button>
<dialog class="private-chat" id="privateChat" aria-labelledby="privateChatTitle">
  <div class="chat-shell">
    <header class="chat-head">
      <div><h2 id="privateChatTitle">Nosso chat</h2><p>Conversar.</p></div>
      <button type="button" class="chat-close" id="chatClose" aria-label="Fechar chat">×</button>
    </header>
    <div class="chat-session" id="chatSession" hidden><span class="chat-account" id="chatAccount"></span><button type="button" class="chat-signout" id="chatSignOut">Sair</button></div>
    <section class="chat-gate" id="chatGate">
      <div class="chat-gate-icon" aria-hidden="true">🔐</div>
      <h3>Tem carinho esperando aqui</h3>
      <p>Entre com sua conta Google para conversar.<br>Este espaço é reservado para nós dois</p>
      <button type="button" class="chat-primary" id="chatSignIn">Entrar com Google</button>
    </section>
    <section class="chat-room" id="chatRoom" aria-label="Conversa privada" hidden>
      <ol class="chat-messages" id="chatMessages" aria-label="Mensagens da conversa"></ol>
      <form class="chat-compose" id="chatForm">
        <label for="chatText">Sua mensagem</label>
        <textarea id="chatText" maxlength="2000" placeholder="Escreva um carinho…" required></textarea>
        <div class="chat-compose-footer"><span class="chat-counter" id="chatCounter">0 / 2000</span><button type="submit" class="chat-primary" id="chatSend">Enviar 💌</button></div>
      </form>
    </section>
    <p class="chat-status" id="chatStatus" role="status" aria-live="polite"></p>
  </div>
</dialog>`

  document.getElementById('diary').innerHTML = [
    sky, header, cover, filters, wall, composer, footer, overlay, chat
  ].join('')
})()
