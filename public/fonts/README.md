# Portal fonts

Self-hosted WOFF2 subsets, downloaded independently from the Google Fonts
repository on 2026-12-03. None of the files in `greywiese-reference/fonts/` are
bundled. `provenance.json` records upstream commit and SHA-256 checksums.

| Role        | Family     | Weights  | License                          |
| ----------- | ---------- | -------- | -------------------------------- |
| Display     | Cormorant  | 300, 500 | [SIL OFL 1.1](cormorant-OFL.txt) |
| UI and body | Golos Text | 400, 500 | [SIL OFL 1.1](golostext-OFL.txt) |
| Annotations | Bad Script | 400      | [SIL OFL 1.1](badscript-OFL.txt) |

Source directories and licenses:

- <https://github.com/google/fonts/tree/main/ofl/cormorant>
- <https://github.com/google/fonts/tree/main/ofl/golostext>
- <https://github.com/google/fonts/tree/main/ofl/badscript>

The original copyrights and licenses are retained. The source licenses declare
no Reserved Font Names. Cormorant and Golos Text variable fonts were instantiated
to the weights above with FontTools 4.69.1, then all fonts were subsetted and
encoded with Brotli 1.2.1 to WOFF2. These are modified subsets of the original
fonts, with no redrawn glyphs.

Reproduction: install `fonttools[woff]==4.69.1` in a temporary Python environment,
fetch the three `.ttf` source files from the pinned commit in `provenance.json`,
use `fontTools.varLib.instancer.instantiateVariableFont(font, {'wght': weight})`
for the variable fonts, then `fontTools.subset.Subsetter` with the inventory:
`U+0020-017F,U+0400-052F,U+2000-206F,U+20AC,U+20B4,U+20BD,U+2116,U+2190,U+2192,U+2212,U+2713`.
For Cormorant Light, retain lining and tabular figures for course prices by
adding `['lnum', 'tnum']` to `options.layout_features` before subsetting.
The 2026-12-14 rebuild uses the same pinned source and character inventory,
with `recalcTimestamp=False` on the source TTFont.
Set `font.flavor = 'woff2'` before saving. Subsetting changes checksums; use the
committed files for byte-stable builds. This tooling is not a runtime dependency.

Every file contains the entire Russian and Ukrainian alphabets, including
`Іі Її Єє Ґґ`, Latin, punctuation and currency symbols. `pnpm exec vitest run
tests/fonts.test.ts` parses the actual shipped character maps using the same
fontkit package as the pinned Next local-font loader. Each file is under 80 KB.
Display and UI faces preload through `next/font/local`; script loads on demand.

`GolosText-OG.ttf` is a static weight-400 instance of the pinned Golos Text source from the same commit in `provenance.json` (source SHA-256 `7beaf350d662e9304e61f0781d90ff340ed013c04b2e56607a160db444be2a4c`, derived SHA-256 `fbb95941ee13383e96d04d7fddbe4ec403868cc6cbc8d8dca818022cd7b54af4`). It was generated with `fonttools==4.69.1` and `instantiateVariableFont(font, {'wght': 400}, inplace=True)`. The server-only next/og renderer requires static TTF rather than WOFF2 or a variable font. Its OFL license is `golostext-OFL.txt`; browser typography continues to use the subset WOFF2 files. FontTools is an asset-build tool, not an application dependency.
