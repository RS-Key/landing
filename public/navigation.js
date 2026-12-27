// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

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
    menu.focus({ preventScroll: true })
  }
})
document.addEventListener('click', event => {
  if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) setMenu(false)
})
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false)
})
menu.hidden = false

// A file preview has no web server to resolve a directory to its index.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.protocol === 'file:' && link.pathname.endsWith('/')) link.pathname += 'index.html'
  }
}

const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)')

// Keep the indicator inside the selected control so it follows font and layout changes.
function slideIndicator(indicator, control) {
  if (indicator.parentElement === control) return
  const from = indicator.getBoundingClientRect()
  const to = control.getBoundingClientRect()
  for (const animation of indicator.getAnimations()) animation.cancel()
  control.append(indicator)
  if (!motionAllowed.matches || !to.width) return
  if (!from.width) {
    indicator.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    return
  }
  indicator.animate([
    { transform: `translateX(${from.left - to.left}px)`, width: `${from.width}px` },
    { transform: 'none', width: `${to.width}px` },
  ], { duration: 230, easing: 'cubic-bezier(.22, .75, .25, 1)' })
}

const sectionLinks = new Map([...navigation.querySelectorAll('a[href^="#"]')].map(link => [link.hash.slice(1), link]))
// Each header link stays active until the next linked section starts.
const sections = [...document.querySelectorAll('main > section[id]')]
  .filter(section => sectionLinks.has(section.id))
  .reverse()
const navLine = document.createElement('span')
navLine.className = 'nav-line'

function markSection(link) {
  const previous = navigation.querySelector('[aria-current]')
  if (previous === link) return
  previous?.removeAttribute('aria-current')
  if (!link) {
    navLine.remove()
    return
  }
  link.setAttribute('aria-current', 'location')
  slideIndicator(navLine, link)
}

function followScroll() {
  const threshold = Math.max(header.offsetHeight + 1, innerHeight * 0.3)
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1
  const section = atEnd ? sections[0] : sections.find(item => item.getBoundingClientRect().top <= threshold)
  markSection(sectionLinks.get(section?.id) ?? null)
}

// A long anchor jump should move the line straight to the destination.
let settling
function settle() {
  clearTimeout(settling)
  settling = setTimeout(() => {
    settling = undefined
    followScroll()
  }, 150)
}
for (const link of sectionLinks.values()) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return
    markSection(link)
    settle()
  })
}
window.addEventListener('scroll', () => {
  if (settling) settle()
  else followScroll()
}, { passive: true })
window.addEventListener('pageshow', followScroll)
window.addEventListener('resize', followScroll)
new ResizeObserver(() => {
  if (!settling) followScroll()
}).observe(document.body)
followScroll()
