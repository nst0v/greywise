# Portal fonts

DejaVu Serif and DejaVu Sans, regular and bold, are self-hosted for consistent
Russian/Ukrainian coverage. See `LICENSE-DejaVu.txt`: Bitstream Vera license with
DejaVu changes in the public domain. These fonts are not SIL OFL fonts.

The committed WOFF2 files were subset from Debian's `fonts-dejavu-core` TTFs with
FontTools 4.69.1 and Brotli 1.2.1 in a temporary environment, without adding a
Python dependency to the application. Keep Latin, Latin Extended, combining
marks, Cyrillic, Cyrillic Supplement, common punctuation, currency signs, numero,
minus and the replacement character. Font family names remain DejaVu.

To regenerate with FontTools installed:

```sh
pyftsubset /usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf --unicodes='U+0020-024F,U+0300-036F,U+0400-052F,U+1E00-1EFF,U+2000-206F,U+20A0-20CF,U+2116,U+2212,U+FFFD' --flavor=woff2 --output-file=public/fonts/DejaVuSerif.woff2
```

Repeat for `DejaVuSerif-Bold`, `DejaVuSans` and `DejaVuSans-Bold`. Run
`pnpm exec vitest run tests/fonts.test.ts` to verify the actual committed font
character maps against the shared coverage string. Next local fonts preload the
assets and supply metric-adjusted fallback families.
