# Design tokens extracted from greywiese.blog

The requested `reference/greywiese` path is absent. The existing read-only
`greywiese-reference/` snapshot is the source, rather than the prompt's approximate
palette. It was inspected without importing or modifying its code or assets.

Source CSS: `greywiese-reference/styles-23a5d5388d5744e93230.css`.
SHA-256: `21fb3e3a7121ef33a0635d443605703e17491a366f4a617af2eb3035e500220b`.
The machine-readable evidence is in `docs/design-tokens-extracted.json`.

## Exact values retained

| Portal token               | Extracted value                | Reference evidence                                                                     |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------- |
| `--color-paper`            | `#e9e4dc`                      | `--bg:#E9E4DC`                                                                         |
| `--color-paper-2`          | `#e1dcd4`                      | `.aboutm{background:#E1DCD4`                                                           |
| `--color-peach`            | `#e3d5c7`                      | `.card.sand{--cbg:#E3D5C7`                                                             |
| `--color-olive`            | `#4d4d24`                      | `--tone:#4d4d24`                                                                       |
| `--color-olive-2`          | `#63632d`                      | `--panel:#63632d`                                                                      |
| `--color-ink`              | `#1f1d18`                      | `--ink:#1F1D18`                                                                        |
| `--color-cream`            | `#ede7d8`                      | `--cream:#EDE7D8`                                                                      |
| `--color-accent`           | `#c4502e`                      | `background:#C4502E`                                                                   |
| `--color-reference-accent` | `#3a5617`                      | `--accent:#3a5617`                                                                     |
| `--color-film`             | `#f4f0e9`                      | `background:#F4F0E9`                                                                   |
| `--color-sprocket`         | `#dcd3c6`                      | `background:#DCD3C6`                                                                   |
| `--color-placeholder`      | `#dfd9ce`                      | `.card.light{--cbg:#DFD9CE`                                                            |
| `--color-line`             | `rgba(31, 29, 24, 0.12)`       | `rgba(31,29,24,.12)`                                                                   |
| `--color-ghost`            | `rgba(31, 29, 24, 0.1)`        | `rgba(31,29,24,.1)`                                                                    |
| `--color-header`           | `rgba(237, 233, 225, 0.92)`    | `rgba(237,233,225,.92)`                                                                |
| `--radius-card`            | `14px`                         | `.card{display:flex;flex-direction:column;height:100%;padding:12px;border-radius:14px` |
| `--radius-frame`           | `16px`                         | `.chat{grid-area:chat;margin-top:22px;height:420px;border-radius:16px`                 |
| `--radius-reel`            | `12px`                         | `.reel .media{height:calc(256*var(--u));border-radius:12px`                            |
| `--radius-pill`            | `999px`                        | `border-radius:999px`                                                                  |
| `--touch-target`           | `2.75rem`                      | `min-height:44px`                                                                      |
| `--duration-fast`          | `200ms`                        | `transition:filter .2s,background .2s`                                                 |
| `--duration-normal`        | `300ms`                        | `transition:opacity .3s`                                                               |
| `--duration-reveal`        | `500ms`                        | `transition:box-shadow .5s`                                                            |
| `--duration-slow`          | `2600ms`                       | `animation:draw 2.6s`                                                                  |
| `--duration-film`          | `70000ms`                      | `animation:vsy 70s linear infinite`                                                    |
| `--ease-out`               | `cubic-bezier(0.6, 0, 0.2, 1)` | `cubic-bezier(.6,0,.2,1)`                                                              |

The REC terracotta is `#C4502E`. The source's root `--accent` is green
`#3a5617`; it is preserved as `--color-reference-accent`, not silently substituted
for REC. The card/background colors differ from every approximation in the prompt.

## Typography and license inspection

Reference CSS declares **Kudryashev Display Sans**, **Biro Script**, and **Golos
Text**. Kudryashev's [foundry license page](https://www.paratype.com/fonts/pt/kudryashev-display)
requires a license for commercial use. Biro's [creator license](https://www.ingofonts.de/en/product-page/bir%C3%B3-script)
limits installations and redistribution; the freely downloadable test face is
incomplete. The artist has not supplied reuse confirmation, so neither file is
shipped. Reference photography and the studio's code are not copied either.

Use independently downloaded **Cormorant Light/Medium** for display and **Bad
Script** for annotations, with **Golos Text** for UI/body. Their original
[SIL OFL licenses](../public/fonts/README.md) are shipped beside the modified
WOFF2 subsets. The files are downloaded from the Google Fonts repository, not
from the reference. The actual shipped glyph maps pass the full Russian and
Ukrainian inventory, including `Іі Її Єє Ґґ`, in `tests/fonts.test.ts`.

The original uses 16 px/1.5 body, 11–12 px tracked uppercase UI, 52.8 px desktop
headings and up to 44 px mobile headings. Script captions are 18–24 px, with
30–38 px on the final slate. Ghost words use 64–259 px and 72–302 px ranges.
The portal deliberately applies the requested fluid 48–120 px display,
36–72 px h2, 24–32 px h3, 16 px/1.6 body, 13 px small, 11–12 px overline and
20–28 px script scales. Font families differ because rights are unconfirmed.

## Layout, spacing, shape and motion

Source mobile padding is 20 px, desktop padding 48 px at **1200 px**.
Additional breakpoints appear at **640**, **768** and **1440 px**. The first hero
is designed against 1440 px; a later wide-screen override caps section content
at **2240 px**. Source mobile section rhythm includes 64 and 100 px; desktop
commonly uses 96, 100, 120 and 140 px. The portal uses the requested 4 px base,
1280 px maximum container, 680 px reading column and fluid 64–160 px rhythm.
This preserves the brand while adapting the composition to a multi-page portal.

Radii are extracted, not rounded to the prompt's approximations: reels 12 px,
cards 14 px, chat/viewfinder frame 16 px, chat bubbles 18 px, pills 999 px.
Film thumbnails use 4 px and sprockets 2 px. Inputs use the requested 12 px,
as no general text-input radius token exists in the source.

Source buttons transition over 200 ms, chat elements 300 ms, cards/images 500 ms;
curve drawing takes 2600 ms with `cubic-bezier(.6,0,.2,1)`. Film scrolling takes
70 s, typing dots 1 s, REC blinking 1.2 s, and the mobile orbit 37.333 s.
The spring-like reel easing `cubic-bezier(.3,1.4,.4,1)` and flashing capture
are not used. Accessible scroll-snap replaces the perpetually orbiting mobile
composition. Reduced motion removes nonessential motion and shows drawn curves
and annotation text immediately. The source's floating shadow is retained as
the sole shadow token; normal cards use dividers.

## AA adaptations

`--color-text-1` is `#5F5951`; tertiary text is `#635D53`. The latter reaches
at least 4.53:1 across the light palette. Reference 55% ink captions would fail
small-text contrast, so they are not reused as text colors. Cream reaches
7.09:1 on olive, 5.08:1 on the lighter olive and 13.65:1 on ink. Small accent
text uses ink; terracotta remains a record marker or decoration. Pure white
is available if text is ever placed on terracotta (4.63:1). Borders for controls
are stronger than decorative hairlines; ghost words are decorative and hidden
from assistive technology.

Run `pnpm design:check` to compare implemented values against this extraction,
verify the snapshot hash and evidence when the reference is available, check
AA text pairs and detect hardcoded component colors, radii and font families.
A clean checkout without the private reference still checks the committed
extraction manifest; source verification resumes when the snapshot is present.
