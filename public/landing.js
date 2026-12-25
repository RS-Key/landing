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

const imageSource = view => view.href || view.src

for (const modes of document.querySelectorAll('.modes')) {
  const fullSize = modes.closest('figure').querySelector('.text-link:not([data-caption])')
  const buttons = modes.querySelectorAll('button')
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const option of buttons) {
        const active = option === button
        const view = document.getElementById(option.getAttribute('aria-controls'))
        option.setAttribute('aria-pressed', String(active))
        view.hidden = !active
        if (active && fullSize) {
          const src = imageSource(view)
          fullSize.hidden = !src
          if (src) fullSize.href = src
        }
      }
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
  const src = imageSource(gallery[current])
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
  photo.alt = link.alt || link.querySelector('img')?.alt || link.dataset.description
  photo.src = imageSource(link)
  // Keep keyboard focus on the zoom button while the next screenshot loads.
  zoom.setAttribute('aria-disabled', String(!photo.complete || !photo.naturalWidth))
}

if (viewer.showModal) {
  for (const figure of document.querySelectorAll('.display-demo, .preview')) {
    const images = [...figure.querySelectorAll('[data-caption]')]
    for (const link of figure.querySelectorAll('a[data-caption], a.text-link')) {
      link.setAttribute('aria-haspopup', 'dialog')
      link.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const index = images.findIndex(image => imageSource(image) === link.href)
        if (index < 0) return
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
