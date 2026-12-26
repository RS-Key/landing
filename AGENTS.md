<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 RS-Key contributors -->

# RS-Key landing page

This repository contains the static website. The [firmware](https://github.com/TheMaxMur/RS-Key),
[documentation](https://docs.rskey.dev/) and [web flasher](https://flash.rskey.dev/)
are separate projects.

## Editing the site

- Edit [public/index.html](public/index.html) for content, links and inline icons.
  Keep the main instructions and links usable without JavaScript.
- Follow the [brand book](public/brand/index.html) and its
  [interface guidelines](public/brand/DESIGN.md). Load the shared
  [tokens](public/brand/tokens.css) before [public/styles.css](public/styles.css).
  Regenerate the [offline kit](README.md#brand-book) when its contents change.
  Check the [design reference](design/index.html) for board illustrations and callouts.
- [public/theme.js](public/theme.js) applies the theme before the stylesheet loads.
  [public/landing.js](public/landing.js) handles the menu, board flip, view
  selectors and image viewer.
- Keep asset URLs relative. GitHub Pages serves [public/](public/) as-is and
  the site may live under a repository path. There is no build step.
- Write site copy and repository files in English. Check hardware, firmware
  variants and setup instructions against the matching RS-Key guides and
  release. Distinguish experimental features and custom builds from defaults.
- Keep security guidance easy to find. Link to the threat model, production
  setup and limitations when discussing real credentials.

## Artwork

- Keep [the original PNG](design/rs-key.png) and the [SVG logo](public/assets/rs-key.svg)
  aligned on the same 1254 × 1254 canvas, including transparent margins.
- Use Blender 5.1 for the scenes in [design/](design/). Keep paths relative and
  pack the three [screen images](design/screens/) into the touchscreen scene.
- Render both sides of the [RP2350-One](https://www.waveshare.com/wiki/RP2350-One)
  at 1920 × 1440 and all four [touchscreen](https://www.waveshare.com/wiki/RP2350-Touch-LCD-2.8#Dimensions)
  views at 1200 × 1440. Export transparent WebP files without cropping. Check
  callouts against the 600 × 450 SVG coordinates after a camera change.
- Keep source artwork in `design/` and browser assets in `public/assets/`.
  Preserve source credits and bundled font licenses when replacing assets.

## Verification

Enable the [pre-commit hook](README.md#pre-commit-checks) once per clone.
Run `biome lint --error-on-warnings .` on the working tree. Use `git hook run pre-commit`
to check the staged snapshot without changing the index. Keep Betterleaks output redacted.

Run the [local preview](README.md#local-preview) from the repository root.
For layout or interaction changes, check the affected views in both themes
at 320, 390, 800 and 1440 px.

- Check the mobile menu with Tab, Enter and Escape. Confirm the theme survives a reload.
- Flip the board and check both sets of labels. Check reduced motion.
- Switch PicoForge, touchscreen and emulator views. Check image zoom, arrow
  navigation, Escape and focus return. CLI and SDK examples have no image viewer.
- Check local links and assets, including a direct file preview. If a
  workflow changes, run `actionlint .github/workflows/*.yml`. Keep the weekly
  scan read-only and separate from deployment.

A push to `main` that changes `public/` or the [workflow](.github/workflows/pages.yml)
triggers deployment. Commit, push or deploy only when requested.
