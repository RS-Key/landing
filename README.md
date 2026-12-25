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

[GitHub Pages](.github/workflows/pages.yml) publishes only `public/`.
The [design reference](design/index.html), original logo and Blender scenes live in [design/](design/).

## Quick start illustrations

Hover over a step or tap its illustration to play it once. Use Tab to focus
an illustration and Enter or Space to replay it. The [SVG animations](public/illustrations.css)
and the sliding screenshot selectors respect reduced motion. All three steps
remain readable without JavaScript.

## Board motion and previews

Drag either board horizontally to rotate it or press an edge to tilt it.
Keyboard users can choose **Flip board** or **Back**. The touchscreen starts
on **Boot**. Click a PicoForge or emulator screenshot to zoom in and use
the arrow keys to browse. The LCD, screenshots and code follow the site theme.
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
two compressed meshes and three WebP textures from the repository root with Blender 5.1.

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

- [PicoForge](https://github.com/librekeys/picoforge/tree/92f9eab7e396071f7865e92e7b0302c1eaa2d91d) © 2026 Suyog Tandel and PicoForge contributors, [AGPL-3.0](https://github.com/librekeys/picoforge/blob/92f9eab7e396071f7865e92e7b0302c1eaa2d91d/LICENSE). Both themes were captured in version 0.11.0 using sample device data.
- Emulator screenshots show the native desktop app with a disposable localhost test key.
- [Geist](public/assets/fonts/geist-LICENSE.txt) and [Geist Mono](public/assets/fonts/geist-mono-LICENSE.txt) are distributed under the SIL Open Font License 1.1.
