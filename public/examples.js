// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

(() => {
  // The full-size controls below each screenshot handle keyboard and small touch targets.
  function hotspot(frame, action, name) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `hotspot ${name}`
    button.tabIndex = -1
    button.setAttribute('aria-label', action.textContent)
    button.addEventListener('click', () => action.click())
    frame.append(button)
    return button
  }

  const tour = document.querySelector('.tour')
  for (const control of document.querySelectorAll('#picoforge [data-row]')) {
    const row = hotspot(tour, control, 'sidebar-row')
    row.style.top = `${control.dataset.row}%`
  }

  const emulator = document.getElementById('emulator')
  const views = emulator.querySelector('figcaption .modes')
  const template = document.getElementById('sample-controls')

  // Only the sample window changes. No device, local service or browser credential is involved.
  for (const sample of emulator.querySelectorAll('.sample')) {
    const screen = sample.id === 'screen-preview'
    const frame = sample.querySelector('.sample-window')
    const controls = template.content.cloneNode(true)
    const result = controls.querySelector('.response')
    const bar = controls.querySelector('.sample-bar')
    const status = bar.querySelector('[role="status"]')
    const confirm = bar.querySelector('.confirm')
    const decline = bar.querySelector('.decline')
    const retry = bar.querySelector('.retry')
    const prompt = screen ? 'Sign‑in demo' : 'Registration demo'
    status.textContent = prompt
    confirm.textContent = screen ? 'Hold to approve' : 'Press BOOT'
    result.querySelector('.request').textContent = screen ? 'Touch requested' : 'Button requested'
    result.querySelector('.operation').textContent = screen ? 'FIDO · GetAssertion' : 'FIDO · MakeCredential'
    frame.append(result)
    sample.append(bar)

    const approve = hotspot(frame, confirm, 'approve-target')
    hotspot(frame, decline, 'deny-target')
    if (screen) hotspot(frame, decline, 'side-deny')
    else hotspot(frame, confirm, 'boot-target')

    function decide(accepted) {
      if (!result.hidden) return
      const label = accepted ? 'Approved' : 'Denied'
      const focused = sample.contains(document.activeElement)
      result.querySelector('use').setAttribute('href', accepted ? '#yes' : '#no')
      for (const field of result.querySelectorAll('strong')) field.textContent = label
      result.querySelector('.decision').textContent = accepted ? 'Request approved' : 'Request denied'
      status.textContent = (accepted ? '✓ ' : '× ') + (screen ? 'Sign-in ' : 'Registration ') + label.toLowerCase()
      sample.dataset.answer = accepted ? 'approved' : 'denied'
      result.hidden = retry.hidden = false
      confirm.hidden = decline.hidden = true
      if (focused) retry.focus({ preventScroll: true })
    }

    function reset() {
      delete sample.dataset.answer
      result.hidden = retry.hidden = true
      confirm.hidden = decline.hidden = false
      status.textContent = prompt
    }

    decline.addEventListener('click', () => decide(false))
    retry.addEventListener('keydown', event => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
    })
    retry.addEventListener('click', () => {
      reset()
      confirm.focus({ preventScroll: true })
    })
    views.addEventListener('viewchange', reset)
    if (!screen) {
      confirm.addEventListener('click', () => decide(true))
      continue
    }

    const duration = 800
    sample.style.setProperty('--hold-time', `${duration}ms`)
    let timer
    function cancel() {
      clearTimeout(timer)
      timer = undefined
      sample.classList.remove('holding')
    }
    function hold() {
      if (timer || !result.hidden) return
      sample.classList.add('holding')
      timer = setTimeout(() => {
        cancel()
        decide(true)
      }, duration)
    }
    function release() {
      if (timer) status.textContent = `Hold for ${duration / 1000} s`
      cancel()
    }
    for (const button of [confirm, approve]) {
      // A synthesized click after approval would hit the screenshot or the new retry button.
      button.addEventListener('touchstart', event => event.preventDefault(), { passive: false })
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return
        button.setPointerCapture(event.pointerId)
        hold()
      })
      button.addEventListener('pointermove', event => {
        if (!timer || !button.hasPointerCapture(event.pointerId)) return
        const rect = button.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) cancel()
      })
      button.addEventListener('pointerup', release)
      button.addEventListener('pointercancel', cancel)
      button.addEventListener('lostpointercapture', cancel)
      button.addEventListener('contextmenu', event => event.preventDefault())
      button.addEventListener('blur', cancel)
    }
    // Assistive technology can activate a button without a pointer or a held key.
    confirm.addEventListener('click', event => {
      if (event.detail === 0 && event.isTrusted) decide(true)
    })
    confirm.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        if (!event.repeat) hold()
      }
      if (event.key === 'Escape') cancel()
    })
    confirm.addEventListener('keyup', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        release()
      }
    })
    decline.addEventListener('click', cancel)
    views.addEventListener('viewchange', cancel)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancel)
  }

  for (const example of emulator.querySelectorAll('.example')) {
    const replay = example.querySelector('.rerun')
    const sequence = () => {
      const list = example.querySelector('.terminal, .snippet:not([hidden]) ol')
      list.classList.remove('running')
      if (!motionAllowed.matches || example.hidden) return
      list.getBoundingClientRect()
      list.classList.add('running')
    }
    const update = () => { replay.hidden = !motionAllowed.matches }
    update()
    motionAllowed.addEventListener('change', update)
    for (const list of example.querySelectorAll('ol')) {
      for (const [index, item] of [...list.children].entries()) item.style.setProperty('--step', index)
    }
    replay.addEventListener('click', sequence)
    views.addEventListener('viewchange', sequence)
    example.addEventListener('viewchange', sequence)
  }

  for (const command of emulator.querySelectorAll('.terminal code')) {
    const copy = document.createElement('button')
    const label = `Copy ${command.textContent}`
    copy.type = 'button'
    copy.className = 'copy-command'
    copy.setAttribute('aria-label', label)
    copy.title = label
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const use = document.createElementNS(icon.namespaceURI, 'use')
    use.setAttribute('href', '#copy')
    icon.append(use)
    copy.append(icon)
    command.after(copy)
    let timeout
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(command.textContent)
        copy.dataset.result = 'copied'
        copy.setAttribute('aria-label', 'Copied')
        use.setAttribute('href', '#yes')
      } catch {
        const range = document.createRange()
        range.selectNodeContents(command)
        window.getSelection().removeAllRanges()
        window.getSelection().addRange(range)
        copy.dataset.result = 'failed'
        copy.setAttribute('aria-label', 'Copy manually')
        use.setAttribute('href', '#no')
      }
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        delete copy.dataset.result
        copy.setAttribute('aria-label', label)
        use.setAttribute('href', '#copy')
      }, 1800)
    })
  }
})()
