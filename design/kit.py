# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 RS-Key contributors

"""Package the brand book's offline starter with its original relative paths."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
FILES = (
    "brand/starter.html",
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


def main():
    files = {name: (PUBLIC / name).read_bytes() for name in FILES}
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    with ZipFile(PUBLIC / "brand/rs-key-ui.zip", "w") as archive:
        for name, data in files.items():
            # Fixed timestamps and permissions keep the archive independent of the checkout.
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)


if __name__ == "__main__":
    main()
