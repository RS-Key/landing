// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

for (const drawing of document.querySelectorAll('.drawing')) {
  const flip = drawing.querySelector('.flip')
  const front = drawing.querySelectorAll('.front, .model img:first-child')
  const rear = drawing.querySelectorAll('.rear, .model img:last-child')

  flip.addEventListener('click', () => {
    const flipped = drawing.classList.toggle('flipped')
    flip.setAttribute('aria-pressed', String(flipped))
    for (const node of front) node.setAttribute('aria-hidden', String(flipped))
    for (const node of rear) node.setAttribute('aria-hidden', String(!flipped))
  })
  flip.hidden = false
}

for (const illustration of document.querySelectorAll('.illustration')) {
  const step = illustration.closest('li')
  const play = () => {
    if (motionAllowed.matches) illustration.classList.add('playing')
  }
  const reset = () => {
    illustration.classList.remove('playing')
    illustration.disabled = !motionAllowed.matches
  }
  reset()
  motionAllowed.addEventListener('change', reset)
  step.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') play()
  })
  step.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) play()
  })
  illustration.addEventListener('click', play)
  illustration.addEventListener('animationend', reset)
}

// Fetch the current theme's hidden screenshots only as their section approaches.
if (window.IntersectionObserver && !navigator.connection?.saveData) {
  const preload = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      observer.unobserve(entry.target)
      for (const image of entry.target.querySelectorAll('img')) image.loading = 'eager'
    }
  }, { rootMargin: '480px 0px' })
  for (const figure of document.querySelectorAll('.preview')) preload.observe(figure)
  // The 3D display loads all its native-resolution screens together in motion.js.
  if (!motionAllowed.matches || location.protocol === 'file:' || !window.WebGL2RenderingContext) {
    preload.observe(document.querySelector('.display-demo'))
  }
}

async function decodeView(image) {
  image.loading = 'eager'
  for (;;) {
    const src = image.src
    try {
      await image.decode()
    } catch {
      // Changing themes cancels a pending decode. Keep the last good view on failure.
      if (src === image.src) return image.complete && image.naturalWidth > 0
    }
    if (src === image.src) return true
  }
}

for (const modes of document.querySelectorAll('.modes')) {
  let requested
  const buttons = modes.querySelectorAll('button')
  const indicator = document.createElement('span')
  indicator.className = 'indicator'
  modes.querySelector('[aria-pressed="true"]').append(indicator)
  for (const button of buttons) {
    const target = document.getElementById(button.getAttribute('aria-controls'))
    target.hidden = button.getAttribute('aria-pressed') !== 'true'
    button.addEventListener('click', async () => {
      requested = button
      const image = target.matches('img') ? target : target.querySelector('img')
      if (target.hidden && image && !image.closest('.interactive')) {
        if (!await decodeView(image) || requested !== button) return
      }
      if (target.hidden && image && motionAllowed.matches && modes.closest('.preview')) {
        const previous = document.getElementById(indicator.parentElement.getAttribute('aria-controls'))
        const outgoing = previous.querySelector('img')
        if (outgoing) {
          const layer = outgoing.cloneNode()
          layer.alt = ''
          layer.className = 'outgoing'
          image.after(layer)
          const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' })
          fade.onfinish = fade.oncancel = () => layer.remove()
        }
      }
      slideIndicator(indicator, button)
      for (const option of buttons) {
        const active = option === button
        const view = document.getElementById(option.getAttribute('aria-controls'))
        option.setAttribute('aria-pressed', String(active))
        view.hidden = !active
      }
      button.dispatchEvent(new Event('viewchange', { bubbles: true }))
    })
  }
  modes.hidden = false
}

// Keep direct firmware links usable without JavaScript.
const boards = document.querySelector('.boards tbody')
const actions = document.getElementById('board-actions')
let closeOpenBoard
for (const link of boards.querySelectorAll('th a')) {
  const row = link.closest('tr')
  const revisions = link.hasAttribute('data-revisions')
  const details = actions.content.firstElementChild.cloneNode(true)
  const [first, second] = details.querySelectorAll('.board-option')
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = link.textContent
  details.id = `board-${row.querySelector('code').textContent}`
  details.hidden = true
  if (revisions) {
    first.querySelector('span').textContent = 'V1 · CST328'
  } else {
    first.querySelector('span').textContent = `${row.cells[1].textContent} · ${row.cells[2].textContent}`
    first.querySelector('a').href = link.href
    second.remove()
  }
  for (const action of details.querySelectorAll('a')) {
    action.setAttribute('aria-label', [action.textContent.trim(), link.textContent, action.previousElementSibling.textContent].join(' · '))
  }
  function close() {
    button.setAttribute('aria-expanded', 'false')
    details.hidden = true
    closeOpenBoard = undefined
  }
  button.setAttribute('aria-expanded', 'false')
  button.setAttribute('aria-controls', details.id)
  button.addEventListener('click', () => {
    if (!details.hidden) return close()
    closeOpenBoard?.()
    button.setAttribute('aria-expanded', 'true')
    details.hidden = false
    closeOpenBoard = close
  })
  for (const element of [button, details]) {
    element.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || details.hidden) return
      close()
      button.focus()
    })
  }
  link.replaceWith(button)
  row.after(details)
}


const inside = document.getElementById('inside')
for (const panel of inside.querySelectorAll('.scenario')) {
  const diagram = panel.querySelector('.circuit')
  const note = panel.querySelector('.explanation')
  const stations = diagram.querySelectorAll('.station')
  let pending = true
  let visible = !window.IntersectionObserver
  let inView = visible
  let delay

  function trace() {
    if (panel.hidden || !motionAllowed.matches || document.hidden) return
    if (diagram.getAnimations({ subtree: true }).length) return
    clearTimeout(delay)
    pending = false
    diagram.classList.remove('tracing')
    diagram.getBoundingClientRect()
    diagram.classList.add('tracing')
  }

  function update() {
    clearTimeout(delay)
    if (!inView || !motionAllowed.matches || panel.hidden || document.hidden) {
      diagram.classList.remove('tracing')
      note.hidden = true
    } else if (pending && visible) {
      delay = setTimeout(trace, 260)
    }
  }

  if (window.IntersectionObserver) {
    // Watch the chip itself. On a phone the scenario text can fill the viewport first.
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      visible = entry.intersectionRatio >= 0.65
      update()
    }, { threshold: [0, 0.65] })
    observer.observe(diagram)
  }
  motionAllowed.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  inside.querySelector('.modes').addEventListener('viewchange', () => {
    pending = !panel.hidden
    if (visible) trace()
    update()
  })
  diagram.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && visible && !pending) trace()
  })
  diagram.addEventListener('click', trace)

  diagram.setAttribute('role', 'group')
  for (const station of stations) {
    station.setAttribute('role', 'button')
    station.setAttribute('tabindex', '0')
    station.setAttribute('aria-description', station.dataset.hint)
    const show = () => {
      note.textContent = station.dataset.hint
      note.hidden = false
    }
    const hide = () => { note.hidden = true }
    station.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') show()
    })
    station.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') hide()
    })
    station.addEventListener('click', show)
    station.addEventListener('focus', show)
    station.addEventListener('blur', hide)
    station.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        show()
        trace()
      }
    })
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') note.hidden = true
  })
  document.addEventListener('pointerdown', event => {
    if (!diagram.contains(event.target) || !event.target.closest('.station')) note.hidden = true
  })
}

const viewer = document.querySelector('.viewer')
const title = viewer.querySelector('#viewer-title')
const frame = viewer.querySelector('.viewer-image')
const photo = new Image()
const zoom = viewer.querySelector('.zoom')
let gallery
let current

frame.append(photo)

// System appearance can change while the full-size view is open.
document.addEventListener('previewthemechange', () => {
  if (!viewer.open) return
  const src = gallery[current].href
  if (photo.src !== src) photo.src = src
})

function setZoom(enlarge, x = 0.5, y = 0.5) {
  photo.style.width = enlarge ? `${Math.max(photo.naturalWidth, photo.width * 2)}px` : ''
  viewer.classList.toggle('zoomed', enlarge)
  zoom.setAttribute('aria-label', enlarge ? 'Zoom out' : 'Zoom in')
  frame.tabIndex = enlarge ? 0 : -1
  if (enlarge) {
    frame.scrollLeft = x * photo.width - frame.clientWidth / 2
    frame.scrollTop = y * photo.height - frame.clientHeight / 2
  }
}

function showImage(index) {
  current = (index + gallery.length) % gallery.length
  const link = gallery[current]
  setZoom(false)
  title.textContent = link.dataset.caption
  photo.alt = link.querySelector('img').alt
  photo.src = link.href
  // Keep keyboard focus on the zoom button while the next screenshot loads.
  zoom.setAttribute('aria-disabled', String(!photo.complete || !photo.naturalWidth))
}

if (viewer.showModal) {
  for (const figure of document.querySelectorAll('.preview')) {
    const images = [...figure.querySelectorAll('a[data-caption]')]
    for (const [index, link] of images.entries()) {
      link.setAttribute('aria-haspopup', 'dialog')
      link.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        gallery = images
        showImage(index)
        viewer.showModal()
      })
    }
  }
}

viewer.querySelector('.close').addEventListener('click', () => viewer.close())
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close()
})
viewer.querySelector('.previous').addEventListener('click', () => showImage(current - 1))
viewer.querySelector('.next').addEventListener('click', () => showImage(current + 1))
viewer.addEventListener('keydown', event => {
  if (viewer.classList.contains('zoomed') || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === 'ArrowLeft') showImage(current - 1)
  if (event.key === 'ArrowRight') showImage(current + 1)
})
photo.addEventListener('load', () => zoom.removeAttribute('aria-disabled'))
zoom.addEventListener('click', () => {
  if (photo.complete && photo.naturalWidth) setZoom(!viewer.classList.contains('zoomed'))
})
photo.addEventListener('click', event => {
  setZoom(!viewer.classList.contains('zoomed'), event.offsetX / photo.width, event.offsetY / photo.height)
})
