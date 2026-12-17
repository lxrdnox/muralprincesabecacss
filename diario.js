// O nome e o artista continuam no mesmo campo do Firestore.
function showTrack(element, name) {
  const parts = name.split(/ (?:-|–|—) /)
  element.textContent = parts.shift()
  if (parts.length) {
    const artist = document.createElement('small')
    artist.textContent = parts.join(' - ')
    element.append(artist)
  }
}

function countUp(id, target) {
  const el = document.getElementById(id)
  if (el.dataset.target === String(target)) return
  el.dataset.target = target
  const start = performance.now()
  const from = Number(el.textContent)
  function frame(now) {
    if (el.dataset.target !== String(target)) return
    const t = Math.min(1, (now - start) / 650)
    el.textContent = Math.round(target - (target - from) * (1-t)**3)
    if (t < 1) requestAnimationFrame(frame)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) el.textContent = target
  else requestAnimationFrame(frame)
}

function setupDiary() {
  const $ = selector => document.querySelector(selector)
  const phone = matchMedia('(max-width: 960px)')
  const sheet = $('#filterDialog')
  const sidebar = $('.sidebar')
  const pin = $('[data-filter=pinned]')
  function arrange() {
    sheet.close()
    if (phone.matches) {
      sheet.append(sidebar)
      $('#doneFilters').before(pin)
    } else {
      sheet.after(sidebar)
      $('.filterbar').append(pin)
    }
  }
  arrange()
  phone.addEventListener('change', arrange)
  $('#openFilters').onclick = () => sheet.showModal()
  $('#doneFilters').onclick = () => sheet.close()
  sheet.onclick = e => { if (e.target === sheet) sheet.close() }
  $('#clearFilters').onclick = () => $('.nav-link').click()
  const keyboard = el => {
    el.tabIndex = 0
    el.setAttribute('role','button')
    el.onkeydown = e => {
      if (['Enter',' '].includes(e.key)) { e.preventDefault(); el.click() }
    }
  }
  sidebar.querySelectorAll('.sidebar-item').forEach(keyboard)
  new MutationObserver(() => $('#sidebarMonths').querySelectorAll('.sidebar-item').forEach(keyboard))
    .observe($('#sidebarMonths'), {childList:true})

  const select = $('#fCharacter')
  const choices = document.createElement('fieldset')
  choices.innerHTML = '<legend>personagem</legend>'
  select.parentElement.before(choices)
  for (const option of select.options) {
    const label = document.createElement('label')
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'character'
    radio.defaultChecked = option.selected
    radio.onchange = () => { select.value = option.value }
    const gif = $('.sidebar-item[data-value="'+option.value+'"] img').cloneNode()
    gif.alt = ''
    label.append(radio, gif, option.textContent)
    choices.append(label)
  }
  select.parentElement.hidden = true
  $('.chat-head').prepend($('.hero-music-icon:last-child').cloneNode())
  $('#musicEditor').ontoggle = e => {
    if (!e.target.open) return
    $('#heroMusicName').value = $('#heroMusicSavedName').dataset.original || ''
    $('#heroMusicNote').value = $('#heroMusicSavedNote').textContent
  }
  const viewport = window.visualViewport
  if (viewport) {
    function resize() {
      const root = document.documentElement.style
      root.setProperty('--vh', viewport.height+'px')
      root.setProperty('--offset', viewport.offsetTop+'px')
    }
    resize()
    viewport.addEventListener('resize', resize)
    viewport.addEventListener('scroll', resize)
  }
}
