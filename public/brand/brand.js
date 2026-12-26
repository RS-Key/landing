// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

const result = document.querySelector('.copy-result')
let clearResult

async function copyText(value, message) {
  try {
    await navigator.clipboard.writeText(value)
    clearTimeout(clearResult)
    result.textContent = message
    clearResult = setTimeout(() => { result.textContent = '' }, 2000)
  } catch {
    // The local file preview and embedded browsers can deny clipboard access.
    window.prompt('Copy this text', value)
  }
}

function copyButton(label, value, message) {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', label)
  button.addEventListener('click', () => copyText(value, message))
  return button
}

for (const link of document.querySelectorAll('.permalink')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    copyText(link.href, 'Section link copied')
  })
  link.title = 'Copy section link'
  link.querySelector('span').textContent = `Copy link to ${link.parentElement.firstChild.textContent.trim()}`
}

for (const row of document.querySelectorAll('.palette tbody tr')) {
  const token = row.querySelector('code')
  const property = token.textContent
  const css = property.startsWith('--') ? `var(${property})` : property
  const button = copyButton(`Copy ${css}`, css, `Copied ${css}`)
  token.replaceWith(button)
  button.append(token)
  for (const cell of row.querySelectorAll('td')) {
    const chip = cell.querySelector('i')
    const color = getComputedStyle(chip).getPropertyValue('--swatch').trim().toUpperCase()
    const value = color.length === 4 ? color.replace(/[A-F0-9]/g, '$&$&') : color
    const swatch = copyButton(`Copy ${chip.dataset.theme} ${property} ${value}`, value, `Copied ${value}`)
    swatch.append(chip, value)
    cell.append(swatch)
  }
}
document.querySelector('.js-only').hidden = false

for (const sample of document.querySelectorAll('.sample')) {
  const html = sample.innerHTML.trimEnd().replace(/^\n/, '').replace(/^ {12}/gm, '')
  const tools = document.createElement('div')
  tools.className = 'example-tools'
  const code = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = 'View HTML'
  const pre = document.createElement('pre')
  pre.textContent = html
  code.append(summary, pre)
  const title = sample.parentElement.querySelector('h3').firstChild.textContent.trim()
  const copy = copyButton(`Copy HTML for ${title}`, html, 'HTML copied')
  copy.className = 'copy'
  copy.innerHTML = '<svg aria-hidden="true"><use href="#copy"/></svg>Copy HTML'
  tools.append(code, copy)
  sample.after(tools)
}

const gallery = document.querySelector('.gallery')
const examples = [...gallery.querySelectorAll('.platform')]
const links = gallery.querySelectorAll('.switcher a')

function selectPlatform() {
  const target = examples.find(example => example.id === location.hash.slice(1))
  const selected = target || examples[0]
  if (!target && gallery.classList.contains('enhanced')) return
  const wasHidden = selected.hidden
  for (const example of examples) example.hidden = example !== selected
  for (const link of links) {
    if (link.hash === `#${selected.id}`) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
  // A fragment pointing to a hidden example cannot trigger native scrolling.
  if (wasHidden) {
    const rect = gallery.getBoundingClientRect()
    if (rect.top > innerHeight / 2 || rect.top < 0) selected.scrollIntoView()
  }
}

selectPlatform()
gallery.classList.add('enhanced')
window.addEventListener('hashchange', selectPlatform)
