# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 RS-Key contributors

"""Refresh the brand book examples and package the offline starter and artwork."""

from pathlib import Path
from textwrap import dedent, indent
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
FILES = (
    "brand/starter.html",
    "theme.js",
    "brand/DESIGN.md",
    "brand/tokens.css",
    "brand/ui.css",
    "assets/rs-key.svg",
    "assets/fonts/geist.woff2",
    "assets/fonts/geist-mono.woff2",
    "assets/fonts/geist-LICENSE.txt",
    "assets/fonts/geist-mono-LICENSE.txt",
    "favicon.ico",
)


def example_page(starter):
    """Ship the exact form and behavior shown in the guide, without the guide UI."""

    def snippet(start_tag, end_tag, spaces):
        start = starter.index(start_tag)
        end = starter.index(end_tag, start) + len(end_tag)
        lines = starter[starter.rindex("\n", 0, start) + 1:end]
        return indent(dedent(lines), " " * spaces)

    toggle = snippet('<button type="button" class="theme-toggle', "</button>", 6)
    example = snippet('<form id="profile"', "</script>", 4)
    return f"""<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 RS-Key contributors -->
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Label a test key · RS-Key</title>
  <link rel="icon" href="assets/rs-key.svg">
  <script src="theme.js"></script>
  <link rel="stylesheet" href="brand/tokens.css">
  <link rel="stylesheet" href="brand/ui.css">
  <style>
    main {{ width: min(460px, 100% - 40px); margin: 8vh auto }}
    header {{ justify-content: space-between }}
    .rsk-form {{ margin-top: var(--space-8) }}
  </style>
</head>
<body class="rsk-page">
  <main>
    <header class="rsk-row">
      <div class="rsk-label"><img src="assets/rs-key.svg" alt="" width="32" height="32">RS-Key</div>
{toggle}
    </header>
    <h1 class="rsk-title">Label a test key</h1>
    <p class="rsk-text">Choose a name and interface to preview your label.</p>
{example}
  </main>
</body>
</html>
""".encode()


def sync_illustrations():
    """Keep the live examples tied to the landing page's callouts and animation."""
    landing = (PUBLIC / "index.html").read_text()
    path = PUBLIC / "brand/index.html"
    original = page = path.read_text()
    for name, tag, closing, spaces in (
        ("board", '<figure class="drawing" aria-label="Waveshare RP2350-One board">', "</figure>", 10),
        ("usb", '<button type="button" class="illustration" aria-label="Play BOOT', "</button>", 12),
    ):
        start = landing.index(tag)
        end = landing.index(closing, start) + len(closing)
        html = dedent(landing[landing.rindex("\n", 0, start) + 1:end])
        html = html.replace('src="assets/', 'src="../assets/').replace(' fetchpriority="high"', '')
        marker = f"<!-- begin {name} -->\n"
        start = page.index(marker) + len(marker)
        end = page.index(" " * spaces + f"<!-- end {name} -->", start)
        page = page[:start] + indent(html, " " * spaces) + "\n" + page[end:]
    if page != original:
        path.write_text(page)


def write_archive(filename, files):
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    with ZipFile(PUBLIC / "brand" / filename, "w") as archive:
        for name, data in files.items():
            # Fixed timestamps and permissions keep the archive independent of the checkout.
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)


def main():
    sync_illustrations()
    files = {name: (PUBLIC / name).read_bytes() for name in FILES}
    files["index.html"] = example_page(files["brand/starter.html"].decode())
    write_archive("rs-key-ui.zip", files)
    artwork = {
        path.name: path.read_bytes()
        for path in sorted((PUBLIC / "brand/artwork").glob("rs-key-*"))
        if path.suffix in (".svg", ".png")
    }
    for name in ("assets/rs-key.svg", "assets/fonts/geist-LICENSE.txt", "favicon.ico"):
        artwork[Path(name).name] = files[name]
    write_archive("rs-key-artwork.zip", artwork)


if __name__ == "__main__":
    main()
