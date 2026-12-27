// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 RS-Key contributors

// Authoring only. The site and offline kit serve plain SVG and PNG files.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { create } from 'fontkit'
import woff2 from 'wawoff2'

const assets = pathToFileURL('public/assets/')
const output = pathToFileURL('public/brand/artwork/')
mkdirSync(output, { recursive: true })
const geist = create(Buffer.from(await woff2.decompress(readFileSync(new URL('fonts/geist.woff2', assets)))))
const source = readFileSync(new URL('rs-key.svg', assets), 'utf8')
const mark = source.slice(source.indexOf('<g '), source.indexOf('</svg>')).trim()
const paths = [...mark.matchAll(/ d="([^"]+)"/g)].map(match => match[1]).join(' ')

// Outlines keep the spacing intact in applications without Geist.
function lettering(label, weight, size, tracking, x, baseline) {
  const font = geist.getVariation({ wght: weight })
  const { glyphs, positions } = font.layout(label)
  const scale = size / font.unitsPerEm
  let pen = 0
  const lines = glyphs.map((glyph, i) => {
    const { xOffset, yOffset, xAdvance } = positions[i]
    const path = glyph.path.toSVG()
    const offset = pen + xOffset
    pen += xAdvance + tracking * font.unitsPerEm
    return path && `<path transform="translate(${offset} ${yOffset})" d="${path}"/>`
  })
  return `<g transform="translate(${x} ${baseline}) scale(${scale} -${scale})">${lines.join('')}</g>`
}

function save(name, title, width, height, ink, content, pixels) {
  const svg = `<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 RS-Key contributors -->
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="${ink}" role="img">
  <title>${title}</title>
  ${content}
</svg>
`
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: pixels } }).render().asPng()
  writeFileSync(new URL(`rs-key-${name}.svg`, output), svg)
  writeFileSync(new URL(`rs-key-${name}.png`, output), png)
}

function icon(art, x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size / 1254})">${art}</g>`
}

const colors = { light: '#101a2b', dark: '#e7e8e5', black: '#000', white: '#fff' }
for (const [variant, ink] of Object.entries(colors)) {
  const mono = variant === 'black' || variant === 'white'
  const art = mono ? `<path fill-rule="evenodd" d="${paths}"/>` : mark
  if (variant !== 'dark') save(`mark-${mono ? variant : 'blue'}`, 'RS-Key', 1254, 1254, ink, art, 1254)
  save(`horizontal-${variant}`, 'RS-Key', 140, 48, ink,
    icon(art, 0, 0, 48) + lettering('RS-Key', 650, 26, -.05, 52, 33), 1400)
  save(`stacked-${variant}`, 'RS-Key', 96, 108, ink,
    icon(art, 12, 0, 72) + lettering('RS-Key', 650, 26, -.05, 5, 95), 960)

  if (mono) continue
  const surface = variant === 'light' ? '#fff' : '#1b1c1c'
  const line = variant === 'light' ? '#cdd7e3' : '#444745'
  const frame = `<rect x=".5" y=".5" width="175" height="59" rx="9" fill="${surface}" stroke="${line}"/>`
  for (const [id, label] of [['powered', 'Powered by'], ['compatible', 'Compatible with'], ['based', 'Based on']]) {
    save(`${id}-${variant}`, `${label} RS-Key`, 176, 60, ink, frame + icon(mark, 8, 6, 48) +
      lettering(label, 500, 13, 0, 63, 23) + lettering('RS-Key', 650, 23, -.05, 62, 46), 704)
  }
}
