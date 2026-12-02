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
Set `font.flavor = 'woff2'` before saving. Subsetting changes checksums; use the
committed files for byte-stable builds. This tooling is not a runtime dependency.

Every file contains the entire Russian and Ukrainian alphabets, including
`Іі Її Єє Ґґ`, Latin, punctuation and currency symbols. `pnpm exec vitest run
tests/fonts.test.ts` parses the actual shipped character maps using the same
fontkit package as the pinned Next local-font loader. Each file is under 80 KB.
Display and UI faces preload through `next/font/local`; script loads on demand.
