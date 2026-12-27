<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 RS-Key contributors -->

# RS-Key interface design

Use this brief when designing a new RS-Key screen. The [brand book](https://rskey.dev/brand/)
shows the [components](https://rskey.dev/brand/#components) and
[platform examples](https://rskey.dev/brand/#platforms) in light and dark themes.

## Start a web interface

Extract the [UI kit](https://rskey.dev/brand/rs-key-ui.zip) and open `index.html`.
Edit its form and submit handler, save the file and reload. The example runs
offline. Open `brand/starter.html` for the preview and copyable snippets.

To add the form to another page, keep `brand/` alongside `assets/` for the
relative font URLs. Load the styles in order from the project root.
Paste the HTML in the body and put the JavaScript in a script after the form.

```html
<link rel="stylesheet" href="brand/tokens.css">
<link rel="stylesheet" href="brand/ui.css">
```

Apply `rsk-page` to the body of a standalone page. Set `data-theme="light"`
or `data-theme="dark"` on the HTML element. Start with the system preference
and retain an explicit choice on return visits. The kit defines custom properties
on the root. When integrating with an existing product, map the roles to its
theme variables before introducing another set of global names.

```html
<main>
  <h1 class="rsk-title">Choose a key</h1>
  <p class="rsk-text">Connect your device to continue.</p>
  <div class="rsk-row">
    <a class="rsk-button rsk-primary" href="https://demo.rskey.dev/">Try the demo</a>
    <a class="rsk-link" href="https://docs.rskey.dev/quickstart.html">Read the guide</a>
  </div>
</main>
```

For native surfaces, use the platform measurements below. CSS applies to the web UI.

## [Logo](https://rskey.dev/brand/#identity)

Write **RS-Key**. Keep the three shapes upright, with both white arcs in the
original blue mark (`#0076FB`) on light and dark screens. Keep the transparent
margins of the [square SVG](../assets/rs-key.svg). Avoid stretching, rotation,
shadows, outlines, new colors and gradients.

The [artwork kit](https://rskey.dev/brand/rs-key-artwork.zip) contains SVGs
with outlined lettering and high-resolution PNGs. Choose the horizontal logo
for wide spaces, the stacked logo for narrow spaces and the mark for an avatar.
`light` and `dark` refer to the background. The blue mark works on either.
The black and white files have transparent arcs for one-color production.

Keep a clear area around the whole logo at least one tenth as wide as the
mark’s square canvas. A horizontal file 140 px wide contains a 48 px mark,
so leave at least 5 px on each side. At 96 px wide the stacked file has
a 72 px mark and needs at least 8 px.

| Full file width | Mark | Horizontal | Stacked |
| --- | --- | --- | --- |
| Screen | 24 px | 112 px | 84 px |
| Print | 6 mm | 28 mm | 21 mm |

Use the supplied ICO in browser tabs. For PCB silkscreen, start at 4 mm
with the one-color mark. Print and PCB minimums are recommendations. Test the
actual material and enlarge until both arcs and all three gaps stay open.

For a live header, pair a 48 px mark with the name in Geist 650, 26 px, line
height 1, tracking −0.05 em. Leave 4 px between the mark and name. Compact
headers use a 40 px mark with 23 px text.

## [Product names](https://rskey.dev/brand/#naming)

Use the full name on first mention and the short form in context. Keep the
same mark across products. Use the page name followed by ` · RS-Key` for a
browser title, as in **Web Flasher · RS-Key**. Keep commands such as `rsk-emu` literal.

| First mention | Short label |
| --- | --- |
| RS-Key Firmware | Firmware |
| RS-Key WebAuthn Playground | Playground |
| RS-Key Web Flasher | Web Flasher |
| RS-Key Emulator | Emulator |
| RS-Key SDK for Python | Python SDK |
| RS-Key SDK for TypeScript | TypeScript SDK |
| RS-Key Docs | Docs |
| RS-Key Blog | Blog |
| RS-Key Trust Center | Trust Center |

## [Product badges](https://rskey.dev/brand/#badges)

Keep the manufacturer’s name and logo first. Set one badge apart from the
manufacturer’s mark, beside the specifications or on the next line. A badge
expresses a technical relationship only. Avoid suggesting endorsement,
certification, a security review or an official partnership.

- **Powered by RS-Key** for hardware shipped with RS-Key. For example, identify
  Token2 as the manufacturer of Token2 Pico and specify its custom build.
- **Compatible with RS-Key** for tested interoperability. Name the features and
  versions tested. Keep third-party names and credits, such as PicoForge by LibreKeys.
- **Based on RS-Key** for a fork under its own name. Describe its changes and
  link to the upstream source.

## [Writing](https://rskey.dev/brand/#voice)

Use sentence case and address the reader directly.

- Describe an outcome. “Turn an RP2350 board into a USB security key.”
- Use the physical label and a visible result. “Hold BOOT while you plug in the
  board. Release it and look for the RP2350 drive.”
- Label a task with its verb and object. “Create passkey.”
- Explain the consequence before confirmation. “Delete this passkey? You’ll
  need another way to sign in to this account.”
- Limit a security claim to the check performed. “Release signature verified.”
  Link to evidence and limitations in the [Trust Center](https://rskey.dev/trust/).
- State the known problem and a recovery step. “The key disconnected. Plug it
  back in and try again.”

## Web foundations

Use [tokens.css](tokens.css) for the full palette. The **role** determines the
color. In dark mode, blue controls take dark text. The mark keeps its original hue.

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Canvas | `--surface` | #FFFFFF | #1B1C1C |
| Section or code background | `--paper` | #F8FBFF | #202121 |
| Headings | `--ink` | #101A2B | #E7E8E5 |
| Instructions | `--text` | #455369 | #C5C9C6 |
| Supporting text | `--muted` | #596980 | #A9ADAA |
| Focus and diagrams | `--blue` | #0079FA | #8DB9DC |
| Links and primary fill | `--action` | #0069E5 | #8DB9DC |
| Primary foreground | `--on-action` | #FFFFFF | #171818 |
| Dividers | `--line` | #DCE4ED | #343535 |
| Control borders | `--edge` | #CDD7E3 | #444745 |
| Success | `--success` | #13734C | #88D8AA |
| Warning | `--warn` | #946000 | #EFB962 |
| Error | `--danger` | #C51636 | #FF9790 |

Use Geist for text and Geist Mono for technical values. Set web body text at
16 px with 1.5–1.65 line height. Tool titles use weight 580, 1.12 line height
and −0.05 em tracking. A 22 px section heading uses weight 550. Labels use
14 px mono at weight 500. Keep code selectable and long identifiers readable.

Use a 4 px spacing grid. Allow 8 px between labels and fields, 12–16 px between
related controls, 24–32 px between groups and 48 px or more between major sections.
Use a 1 px rule between steps. Reserve dotted 20 px grids for artwork and diagrams.
Limit the main web layout to 1248 px. On phones use 20 px side margins and stack
the controls in task order.

## Components and states

- Give each task one filled primary action. Use a bordered secondary button or an
  underlined link for alternatives. Use native buttons for actions and anchors for navigation.
- Tool buttons and fields are 46 px high. A prominent landing action is 52 px high.
  Use radii of 10 px for buttons, 8 px for fields and 6 px for selected segments.
- Place field labels above inputs. Use radio buttons for mutually exclusive choices.
  Use real disabled controls with a visible explanation of the prerequisite.
- Show a 3 px focus outline with a 4 px offset on actions. Use a 2 px outline
  with a 1 px offset on fields. Check tab order and keyboard dismissal of overlays.
- Wrap a single `select.rsk-input` in `span.rsk-select`. Keep the native
  keyboard controls. Where the browser supports custom option styling,
  mark the selected row with a check and a tinted background.
- Pair status colors (`--success`, `--warn`, `--danger`) with text and a symbol.
  Label warnings and errors explicitly so the message also works in grayscale.
  Announce asynchronous results and keep entered values available after a failure.

## [Motion](https://rskey.dev/brand/#motion) and [illustration](https://rskey.dev/brand/#illustrations)

- Mark the current section with `aria-current` and a 2 px line in `--action` at
  the bottom of the header. Slide the line between labels in 230 ms. On narrow
  screens, underline the current label in the open menu.
- Reveal the new theme from the header switch in 460 ms. Apply saved and
  system preferences immediately, including on the first paint.
- Use 160 ms ease-out for hover feedback. Keep text still. Pause motion
  offscreen. With reduced motion, show still images and apply changes immediately.
- Play a 1.6 s physical sequence once on hover, focus or activation. Keep the
  instructions readable at rest. In a signal diagram, start each stage 820 ms
  after the previous one. On a 460-unit grid, leave 7 units between each end of
  a horizontal arrow and the adjacent box.
- Keep the two arcs and a short blue mono label above major headings. Use simple
  line icons on a 24-unit grid, a 1.8-unit stroke, round caps and joins. Render
  icons at 20 px, outbound arrows at 14 px. Give icon-only buttons accessible names.
- Use a 600 × 450 grid for board callouts. Use a radius of 4.5 units for each
  dot, a stroke of 1.2 units and one anchor per component. Hide callouts while turning.
  Keep reflections out of textures so highlights move with the lighting.
- Make link previews at 1200 × 630 px. Place the product name left and one
  illustration right. Check readability at chat size.

## Platforms

### [Landing page](https://rskey.dev/brand/#landing)

Give one task the strongest emphasis. Pair a short headline with hardware on a
fading dot grid. Keep the BOOT side visible first. Use thin callouts with one dot
per physical component. Preserve the board's color, proportions and lighting.
Start display models on the boot logo. Match preview screens to the site theme.
A case tap can tilt the board. An interaction on the LCD belongs to the interface.

### [WebAuthn Playground](https://rskey.dev/brand/#demo)

Show registration before sign-in. Keep advanced parameters optional, explain terms
beside their fields and provide a documentation link. Put data in labeled sections
and give long encoded values a separate copy action.

### [Web Flasher](https://rskey.dev/brand/#flasher)

Keep the order firmware → board → flash, with equal-sized illustrations above
numbered steps. Use visible prerequisites and a recovery action. Keep warnings
next to the affected step or above the flow when they affect the whole screen.

### [Documentation](https://rskey.dev/brand/#docs)

Use the mdBook shell in `assets/theme/docs.css`. The two themes are `light`
and `ayu`. In this shell `--hover` means the control hover surface. The kit
calls that role `--control-hover`. Keep active navigation distinct with
`--active` (#EAF3FF / #253441) and an accent rule.

The desktop shell is up to 1440 px wide. Keep search and version selection in
the 72 px top bar. Place chapters left, the article in the center and the
outline right. At 1140 px drop the side outline. Below 960 px move chapters
into the menu. Use 16 px / 1.72 for prose, 18 px / 1.65 for the opening
paragraph, 29 px and 22 px for section titles. Use stable documentation URLs
at [docs.rskey.dev](https://docs.rskey.dev/).

### [Touchscreen](https://rskey.dev/brand/#display)

Use the existing roles in `crates/rsk-ui/src/{theme,font}.rs`. Draw at
240 × 320 pixels. The font set is IBM Plex Sans (Ready 30, Heading 19,
Strong 18, Body and BodyStrong 13) and IBM Plex Mono (12 and 11).
Keep the 30 px header and 36 px navigation band on list screens.

For sign-in prompts keep the site and account legible above the action row.
Deny occupies 72 × 56 px on the left. Hold to approve occupies 128 × 56 px
on the right. Leave 14 px at each side, 12 px between controls and 16 px
below. Keep touch rectangles aligned with the drawn controls.

### [Desktop emulator](https://rskey.dev/brand/#emulator)

The `rsk-emu` project defines egui roles in `src/app/ui/style.rs`. Its window uses
Geist at 24 pt for titles, 14 pt for body text and 13 pt for secondary text.
Use Geist Mono at 13 pt for logs and identifiers. Default gaps are 8 pt
with a 26 pt base interaction height and 10 × 5 pt button padding.
Keep the virtual device and host controls visually separate. The simulated
display uses the firmware renderer and has its own appearance setting.

### Native color roles

Pairs list light then dark. Screen values are source RGB before RGB565 conversion.
Resolve the current role before blending text and edges on the actual background.

| Role | Display | Desktop emulator |
| --- | --- | --- |
| Background | BG #F0F8FF / #181818 | BG #FAFCFE / #1B1C1C |
| Raised surface | SURFACE #FFFFFF / #202121 | RAISED #F7F9FC / #282929 |
| Main text | TEXT #0F2239 / #E7E8E5 | INK #172636 / #E7E8E5 |
| Primary | ACCENT #0561C5 / #8DB9DC | PRIMARY #1168C5 / #8EBADD |
| Primary text | ON_ACTION #FFFFFF / #101010 | ON_ACTION #FFFFFF / #13202B |
| Success | SUCCESS #0B704E / #8BC29E | GOOD #167153 / #86C9A7 |
| Warning | WARN #874D09 / #DFB46B | AMBER #88510E / #E8B56C |
| Error | DANGER #B62633 / #E29B99 | BAD #A33841 / #EB9A96 |

## Review

Check light and dark themes, keyboard focus, long text and reduced motion.
For the web, review 320, 390, 800 and 1440 px widths. For the display,
inspect the native pixel grid and touch targets. In the emulator, check
the host window and the embedded screen separately.

The kit includes the AGPL-3.0-only license and the two Geist font licenses.
The device's IBM Plex fonts stay in the firmware project.
