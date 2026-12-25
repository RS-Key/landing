// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

const drawing = document.querySelector('.drawing')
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

const menu = document.querySelector('.menu')
const header = document.querySelector('.masthead')
const navigation = document.querySelector('#navigation')

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  menu.querySelector('path').setAttribute('d', open ? 'M5 5l14 14M5 19 19 5' : 'M3 8h18M3 16h18')
}

menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') === 'false'
  setMenu(open)
  if (open) navigation.querySelector('a').focus({ preventScroll: true })
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false)
    menu.focus()
  }
})
document.addEventListener('click', event => {
  if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) setMenu(false)
})
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false)
})
menu.hidden = false

const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)')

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

// Keep the indicator inside the selected button so it follows font and layout changes.
function slideIndicator(indicator, button) {
  if (indicator.parentElement === button) return
  const from = indicator.getBoundingClientRect()
  const to = button.getBoundingClientRect()
  for (const animation of indicator.getAnimations()) animation.cancel()
  button.append(indicator)
  if (!motionAllowed.matches) return
  indicator.animate([
    { transform: `translateX(${from.left - to.left}px)`, width: `${from.width}px` },
    { transform: 'none', width: `${to.width}px` },
  ], { duration: 230, easing: 'cubic-bezier(.22, .75, .25, 1)' })
}

for (const modes of document.querySelectorAll('.modes')) {
  let requested
  const buttons = modes.querySelectorAll('button')
  const indicator = document.createElement('span')
  indicator.className = 'indicator'
  modes.querySelector('[aria-pressed="true"]').append(indicator)
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      requested = button
      const target = document.getElementById(button.getAttribute('aria-controls'))
      const image = target.matches('img') ? target : target.querySelector('img')
      if (target.hidden && image && !image.closest('.interactive')) {
        if (!await decodeView(image) || requested !== button) return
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
