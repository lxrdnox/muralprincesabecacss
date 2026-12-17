// A surpresa pertence a este mural e só é registrada depois de dispensada.
(function () {
  const key = 'muralprincesabecacss:boas-vindas:v1'
  try {
    if (localStorage.getItem(key)) return
  } catch { /* A navegação pode bloquear o armazenamento. */ }

  const greeting = document.createElement('dialog')
  greeting.className = 'welcome'
  greeting.setAttribute('aria-labelledby', 'welcomeTitle')
  greeting.innerHTML = `
    <img src="assets/adesivo-1.gif" width="52" height="52" alt="">
    <h2 id="welcomeTitle">Um cantinho apenas para você</h2>
    <p>Minha princesa, cada entrada aqui é uma memória guardada com carinho. Entre cartinhas, fotos e músicas, tem um pouquinho da nossa história.</p>
    <p>Dei uma cara nova ao nosso cantinho pensando em você. Espero que, ao abrir cada cartinha, você sinta o meu abraço.</p>
    <form method="dialog">
      <button autofocus>Entrar no nosso cantinho</button>
    </form>`
  document.body.append(greeting)
  greeting.addEventListener('close', () => {
    try { localStorage.setItem(key, '1') } catch { /* Continua sem persistência. */ }
    greeting.remove()
    const title = document.querySelector('.hero h1')
    title.tabIndex = -1
    title.focus({preventScroll:true})
  }, {once:true})
  greeting.showModal()
})()
