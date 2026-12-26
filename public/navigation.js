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

// A file preview has no web server to resolve a directory to its index.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.protocol === 'file:' && link.pathname.endsWith('/')) link.pathname += 'index.html'
  }
}
