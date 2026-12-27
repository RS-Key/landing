<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 RS-Key contributors -->

# RS-Key landing page

This repository hosts the static website for [RS-Key](https://github.com/TheMaxMur/RS-Key),
open-source firmware that turns an RP2350 or RP2354 board into a USB security key.

[Documentation](https://docs.rskey.dev/) · [Web flasher](https://flash.rskey.dev/) · [Firmware releases](https://github.com/TheMaxMur/RS-Key/releases/latest)

## Local preview

Open [public/index.html](public/index.html) in a browser or run this command from the repository root.

```sh
python3 -m http.server 4818 --bind 127.0.0.1 --directory public
```

Visit [localhost:4818](http://127.0.0.1:4818/). No build step is required.
Load `navigation.js` before `landing.js`. They share the sliding indicator for
the current section and the preview controls.

[GitHub Pages](.github/workflows/pages.yml) publishes only `public/`.
The [Trust Center](public/trust/index.html) is available at [localhost:4818/trust/](http://127.0.0.1:4818/trust/).
The [design reference](design/index.html), original logo and Blender scenes live in [design/](design/).

## Brand book

Link to [rskey.dev/brand/](https://rskey.dev/brand/) or a specific example such as
[the touchscreen](https://rskey.dev/brand/#display). Open the
[local preview](http://127.0.0.1:4818/brand/) to check both themes.
[DESIGN.md](public/brand/DESIGN.md) covers the web tools, docs, device and emulator.

Load [tokens.css](public/brand/tokens.css) before the site stylesheet. This file
supplies the site and the downloadable kit with the same fonts and colors.
The [starter](public/brand/starter.html) pairs these tokens with
[ui.css](public/brand/ui.css). The ZIP includes a standalone `index.html`
built from the same form and submit handler as the live preview.
After editing any included files, regenerate
[the offline kit](public/brand/rs-key-ui.zip) from the repository root.

```sh
python3 design/kit.py
```

The [logo preview](https://rskey.dev/brand/#identity) and
[product badges](https://rskey.dev/brand/#badges) serve static SVG and PNG
files. The [artwork ZIP](public/brand/rs-key-artwork.zip) bundles them with
the original mark, favicon and licenses. The same packaging command refreshes
the board and USB examples from [the landing page](public/index.html).
Run it after changing the callouts or the BOOT illustration.

To redraw the artwork, run these commands from the repository root.
The temporary tools unpack Geist (wawoff2), convert glyphs to paths (fontkit)
and render the PNGs (resvg). The site and UI kit have no runtime dependency
on these packages.

```sh
tools=$(mktemp -d)
cp design/artwork.mjs "$tools/"
npm install --prefix "$tools" --no-save --ignore-scripts fontkit@2.0.4 wawoff2@2.0.1 @resvg/resvg-js@2.6.2
node "$tools/artwork.mjs"
python3 design/kit.py
```

For the web examples, capture the same 1360 × 840 viewport in each theme.
Use a test account in the Playground, **Local file** in the flasher and
**Quick start** in the docs. The device and emulator examples reuse the
landing page assets described below.

## Link previews

[Social artwork](design/social.html) contains the 1200 × 630 layouts for the
sites. Open the file in Chrome, inspect the corresponding `article` and use
**Capture node screenshot** at device scale 1. Keep the original Web Flasher
image in the flasher repository.

Serve each PNG from the site that owns the page. The landing page, Trust Center
and brand book use `og.png` next to their HTML. The starter uses `og-starter.png`.
The Playground uses `static/og.png`. The flasher serves `og-api.png` and
`og-preview.png` from `public/`. The docs use the four files in `assets/social/`.
Check the absolute URLs in the exported HTML with JavaScript disabled.

## Quick start illustrations

Hover over a step or tap its illustration to play it once. Use Tab to focus
an illustration and Enter or Space to replay it. The [SVG animations](public/illustrations.css)
and the sliding screenshot selectors respect reduced motion. All three steps
remain readable without JavaScript.

## Firmware architecture and security evidence

Select **Authentication**, **Secure Boot** or **Key storage** in **Inside RS-Key**
to trace a request, a boot check or a write to flash. Each diagram plays once
when most of it comes into view. Hover over the diagram again or tap to replay.
Hover, focus or tap a step for an explanation. Press Escape to dismiss it.
Reduced motion keeps the diagrams static. Without JavaScript, the page shows
all three scenarios.

The security table and Trust Center link to [GitHub Releases](https://github.com/TheMaxMur/RS-Key/releases)
and the [verification guide](https://docs.rskey.dev/releases.html). Keep the
firmware image, signed checksums, provenance and SBOMs together by directing
readers to the release they use. For revision-specific evidence, match the
source tag and CI run to that release. Review the
[public advisories](https://github.com/TheMaxMur/RS-Key/security/advisories)
and audit status separately.

The path from source to release in **Security** and the **Trust Center**
plays once when it comes into view. Reduced motion keeps the steps static.

## Choosing a board

Select a row in **Hardware** to see its flasher link. The `board` parameter
selects a flash size in MB (`2`, `4`, `16`) or a board (`romu`, `token2-pico`,
`display`). Only the V1 touchscreen uses the release image. The V2 link opens
the custom build instructions. Without JavaScript, the board names link
directly to the flasher or to the display guide.

## Board motion and previews

Drag a board sideways to rotate it or vertically to tilt it. On a phone,
swipe beside the board to scroll the page. Pinch with two fingers to zoom.
Tap an edge to rock the board. On the RP2350-One, press BOOT on the board
or activate its label with the keyboard. The cap moves and the LED pulses
on release. Dragging cancels the pulse.
Keyboard users can choose **Flip board** or **Back**. The touchscreen starts
on **Boot**. Choose a PicoForge view in the sidebar or the selector below.
The sidebar hit areas use row centers as percentages of the 3072 × 2022
capture. Click outside the controls in either app screenshot to zoom in and
use the arrow keys to browse. The viewer shows the original screenshots.

The [emulator examples](public/examples.js) simulate a sign-in or registration.
Use the pictured buttons or the controls below the preview. Hold to approve
with a pointer, Enter or Space. Release early to cancel. The CLI shows sample
results and copies individual commands. The SDK shows separate sign-in attempts
in Python or TypeScript. No example starts a process or contacts a device.

The LCD, screenshots and code follow the site theme.
Nearby previews load the other views in the current theme before selection.
With data saving enabled, hidden views load on demand.

[Board motion](public/motion.js) uses unlit orthographic textures for the board
faces and vertex materials for the sides. The exporter packs the base colour
and metallic value into each WebP. WebGL captures component heights on both
sides once per board and shades the model under fixed lights as it rotates.

The boards sway like the [playground](https://demo.rskey.dev/)
and steady under the pointer. The callout dots follow their components. Idle
motion runs at up to 30 fps and pauses outside the viewport, in a hidden tab or
behind the image viewer. [Press feedback](public/press.js) checks the mesh
on pointer down so the LCD and the space around each board stay inactive.
The original renders work with reduced motion, data saving, a direct file
preview or missing graphics support.

The meshes are already included. After editing a Blender scene, regenerate the
three compressed meshes and five WebP textures from the repository root with Blender 5.1.

```sh
blender --background --factory-startup --python-exit-code 1 --python design/export.py
```

Keep both themes of the four screens in `design/screens/` packed into their
matching scenes in `design/display-board.blend`. Render the emulator’s
`--screenshots` fixtures with `rsk_ui` in each theme. For the `-light` PNGs,
wrap each draw call in `Theme::Light.with(...)` with the `std` feature enabled.
Regenerate the WebP for any screen that changes.

The [exporter](design/export.py) uses the sign-in view for the shared geometry
and copies the 240 × 320 screen images to `public/assets/`. The touchscreen
switches between these textures without reloading the board.

When capturing the desktop emulator, match the window theme and the virtual
key’s **Settings → Display → Theme**. The two settings are independent.

## Pre-commit checks

Install [Betterleaks 2.0.3](https://github.com/betterleaks/betterleaks/releases/tag/v2.0.3)
and [Biome 2.6.12](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.12)
on your PATH. Both are standalone tools. Enable the hook once per clone.

```sh
git config --local core.hooksPath .githooks
git hook run pre-commit
```

The [hook](.githooks/pre-commit) runs Betterleaks, Git whitespace checks and Biome
on the staged snapshot. It works offline and leaves unstaged edits alone.

On pull requests, before publishing and every Monday at 04:17 UTC,
[repository checks](.github/workflows/security.yml) lint the site and scan Git history.
Run `biome lint --error-on-warnings .` to check the working tree.
Scheduled and manual checks run independently of Pages deployment.

## License and credits

The site is licensed under [AGPL-3.0-only](LICENSE).

- The [Token2 Pico model](design/token2.blend) is an original illustration based on [Token2’s photos and component list](https://www.token2.com/pages/token2-pico-rp2350-based-fido2-security-keys). The geometry is illustrative. For the 1500 × 900 static renders, use the saved camera for the front and rotate it 180° around the board’s Y axis for the back.
- [PicoForge](https://github.com/librekeys/picoforge/tree/92f9eab7e396071f7865e92e7b0302c1eaa2d91d) © 2026 Suyog Tandel and PicoForge contributors, [AGPL-3.0](https://github.com/librekeys/picoforge/blob/92f9eab7e396071f7865e92e7b0302c1eaa2d91d/LICENSE). Both themes were captured in version 0.11.0 using sample device data.
- Emulator screenshots show the native desktop app with a disposable localhost test key.
- [Geist](public/assets/fonts/geist-LICENSE.txt) and [Geist Mono](public/assets/fonts/geist-mono-LICENSE.txt) are distributed under the SIL Open Font License 1.1.
