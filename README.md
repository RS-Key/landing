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

- [PicoForge screenshots](https://github.com/librekeys/picoforge/tree/9abee1bb10d424712e3ff050ec687259d59ec7f8/data/screenshots) © 2026 Suyog Tandel and PicoForge contributors, [AGPL-3.0](https://github.com/librekeys/picoforge/blob/9abee1bb10d424712e3ff050ec687259d59ec7f8/LICENSE).
- [Geist](public/assets/fonts/geist-LICENSE.txt) and [Geist Mono](public/assets/fonts/geist-mono-LICENSE.txt) are distributed under the SIL Open Font License 1.1.
