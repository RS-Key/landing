// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

// Play the release sequence once, when the links themselves come into view.
if (window.IntersectionObserver && motionAllowed.matches) {
  const release = document.querySelector('.pipeline, .timeline')
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.65) return
    observer.disconnect()
    release.classList.add('tracing')
  }, { threshold: 0.65 })
  observer.observe(release)
}
