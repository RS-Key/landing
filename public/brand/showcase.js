// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

(() => {
  const proof = document.querySelector('.proof')
  const canvas = proof.querySelector('.proof-canvas')
  const initial = canvas.querySelector('img')
  const caption = proof.querySelector('.art-caption')
  const logos = new Map()
  let revision = 0
  const width = proof.querySelector('#logo-width')
  const guides = proof.querySelector('#guides')
  const mono = proof.querySelector('#mono')
  const layouts = {
    mark: { min: 24, start: 144, max: 192, ratio: 1 },
    horizontal: { min: 112, start: 280, max: 420, ratio: 48 / 140 },
    stacked: { min: 84, start: 144, max: 176, ratio: 72 / 96 },
  }

  function logoDownloads(svg) {
    const [vector, bitmap] = proof.querySelectorAll('a[download]')
    vector.href = svg
    bitmap.href = svg.replace(/\.svg$/, '.png')
  }

  function prepareLogo(svg) {
    if (logos.has(svg)) return logos.get(svg)
    const image = initial.getAttribute('src') === svg ? initial : new Image()
    if (image !== initial) image.src = svg
    const ready = image.decode().then(() => image).catch(() => {
      logos.delete(svg)
      return null
    })
    logos.set(svg, ready)
    return ready
  }

  if (!navigator.connection?.saveData) {
    for (const layout of Object.keys(layouts)) {
      const colors = layout === 'mark' ? ['blue'] : ['light', 'dark']
      for (const variant of [...colors, 'black', 'white']) {
        prepareLogo(`artwork/rs-key-${layout}-${variant}.svg`)
      }
    }
  }

  async function showLogo(reset = false) {
    const current = ++revision
    const choice = proof.querySelector('[name="layout"]:checked')
    const background = proof.querySelector('[name="surface"]:checked')
    for (const radio of [choice, background]) {
      slideIndicator(radio.closest('.choices').querySelector('.indicator'), radio.parentElement)
    }
    const layout = choice.value
    const surface = background.value
    const { min, start, max, ratio } = layouts[layout]
    width.min = min
    width.max = Math.max(min, Math.min(max, Math.floor((canvas.clientWidth - 24) / (1 + ratio * .2))))
    if (reset) width.value = start
    const size = width.valueAsNumber
    const space = Math.ceil(size * ratio / 10)
    const ink = surface === 'light' ? 'black' : 'white'
    const variant = mono.checked ? ink : layout === 'mark' ? 'blue' : surface
    const svg = `artwork/rs-key-${layout}-${variant}.svg`
    width.setAttribute('aria-valuetext', `${size} px`)
    proof.querySelector('output').value = `${size} px`
    logoDownloads(svg)

    // Keep the previous artwork and background together until the latest choice is ready.
    const logo = await prepareLogo(svg)
    if (current !== revision) return
    if (!logo) {
      caption.textContent = 'Preview unavailable. Choose another logo or try again.'
      return
    }
    logo.alt = `RS-Key ${layout} logo`
    logo.width = size
    logo.style.outlineOffset = `${space}px`
    canvas.dataset.theme = surface
    canvas.classList.toggle('guided', guides.checked)
    if (canvas.firstElementChild !== logo) canvas.replaceChildren(logo)
    const label = choice.parentElement.textContent
    caption.textContent =
      `${label} · ${mono.checked ? ink : 'full color'}${guides.checked ? ` · ${space} px clear` : ''}`
  }

  for (const controls of proof.querySelectorAll('.proof-controls')) controls.hidden = false
  proof.addEventListener('input', event => showLogo(event.target.name === 'layout'))
  if (window.ResizeObserver) new ResizeObserver(() => showLogo()).observe(canvas)
  else window.addEventListener('resize', () => showLogo())

  document.addEventListener('previewthemechange', () => {
    const mode = document.documentElement.dataset.theme
    proof.querySelector(`[name="surface"][value="${mode}"]`).checked = true
    showLogo()
  })

  const picker = document.querySelector('.step-picker')
  const line = picker.querySelector('.nav-line')
  const instruction = document.querySelector('.step-instruction')
  for (const button of picker.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      picker.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false')
      button.setAttribute('aria-pressed', 'true')
      instruction.textContent = button.dataset.instruction
      slideIndicator(line, button)
    })
  }
  picker.hidden = instruction.hidden = false
  const theme = document.querySelector('.replay-theme')
  theme.addEventListener('click', () => document.querySelector('.theme-toggle').click())
  theme.hidden = false

  for (const button of document.querySelectorAll('.study-art button')) {
    const action = button.matches('.trace') ? 'tracing' : 'playing'
    const play = () => {
      if (!button.disabled) button.classList.add(action)
    }
    const reset = () => {
      button.classList.remove(action)
      button.disabled = !motionAllowed.matches
    }
    reset()
    motionAllowed.addEventListener('change', reset)
    button.addEventListener('click', play)
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') play()
    })
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) play()
    })
    button.addEventListener('animationend', () => {
      if (!button.getAnimations({ subtree: true }).length) reset()
    })
  }

  const drawing = document.querySelector('.board-study .drawing')
  const flip = drawing.querySelector('.flip')
  flip.addEventListener('click', () => {
    const rear = drawing.classList.toggle('flipped')
    flip.setAttribute('aria-pressed', String(rear))
    for (const node of drawing.querySelectorAll('.labels, .model img')) {
      node.setAttribute('aria-hidden', String(node.matches('.front, img:first-child') === rear))
    }
  })
  flip.hidden = false
  document.querySelector('.motion-hint').hidden = false
  document.querySelector('.board-hint').hidden = false
})()
