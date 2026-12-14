# Design system

greywiese is an independent fan portal. The approved reference supplies its
visual language: warm paper, peach, olive and ink, thin display capitals,
handwriting, floating reels and film frames. It does not supply the portal’s
information architecture, home-page sequence or course-selling copy. Pages
serve music, videos, fan participation and the other portal sections from
`docs/ia.md`. Samples do not create orders, upload media, award badges or send
support messages.

## Sources and rights

`greywiese-reference/` is the available read-only snapshot; the requested
`reference/greywiese/` path is absent. Exact CSS values, source evidence, a hash,
license findings and deliberate accessibility adaptations are recorded in
[design-tokens-extracted.md](design-tokens-extracted.md) and its JSON manifest.
No code imports or asset references point into the snapshot. Its photography,
commercial Kudryashev face and Biro files are not shipped. The artist’s reuse
confirmation has not been supplied.

Cormorant Light/Medium, Bad Script and Golos Text are independently downloaded
OFL fonts, self-hosted through `next/font/local`. Display and body preload;
script loads as needed. [Font provenance and licenses](../public/fonts/README.md)
record source commits and checksums. Character-map tests check every shipped
font for full Russian and Ukrainian alphabets, including `Іі Її Єє Ґґ`.
The artist’s textual wordmark retains its lowercase spelling; no replacement
logo artwork is invented.

## Tokens and surfaces

`src/styles/tokens.css` is the source for palette, fonts, radii, spacing, type
scale, motion and the Tailwind 4 theme. New components use its custom properties
or generated utilities. Do not define new literal colors, font families or
radii inside a component stylesheet. Image pixels decoded from BlurHash are
image content, not interface colors.

Use `surface-paper`, `surface-paper-2`, `surface-peach`, `surface-olive` or
`surface-ink` on a section. Each sets its background and inherited text, muted,
border, link and focus aliases together. Nested cards select their own surface,
so a light chat window inside olive remains readable. Terracotta is for the
record marker and small decorative rules; ordinary links and focus outlines
use the surface’s readable foreground. Ghost words are decorative. No separate
night theme is offered in this version.

The base spacing unit is 4 px. The container is 1280 px and the reading column
680 px. Fluid display runs 48–120 px; h2 36–72 px; h3 24–32 px. Body is 16 px
with 1.6 line height; small text is 13 px. Use tokens for these roles rather
than inventing per-component font families. Extracted source radii take
precedence over the prompt’s estimates: card 14 px, frame 16 px, bubble 18 px,
reel/input 12 px and pill 999 px. Cards use borders; floating elements share
the single soft-shadow token.

## Component inventory and API

All copy is translated at the caller with next-intl and supplied through props.
The `design` namespace contains independent RU/UK sample copy. Use the typed
`NamespacedTranslator<'design'>` contract when passing its translator to sample
components; the catalog checker still checks literal keys individually.

| Module                                                   | Components                                                              | Main inputs and behavior                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/primitives.tsx`                                      | `PillButton`, `PlayCircleButton`                                        | Pill variants `ink`, `olive`, `outline`, `cream`; icons `play`, `plus`, `arrow`, `calendar`. `href` selects navigation; native button props select an action. An unavailable destination renders a disabled button. `PlayCircleButton` takes a visible translated `label`.                                    |
| `ui/primitives.tsx`                                      | `Stat`, `Avatar`, `BadgeChip`                                           | Stat takes `value` and `label`, and belongs inside a `dl`. Avatar takes `name` and optional permitted `src`. Badge tones are `default`, `olive`, `ink`.                                                                                                                                                       |
| `ui/primitives.tsx`                                      | `Skeleton`, `EmptyState`, `ErrorState`                                  | Skeleton takes a status `label` and `text`, `card` or `avatar` variant. Feedback states take `title`, `description` and optional action. Errors announce with an alert.                                                                                                                                       |
| `ui/overlays.tsx`                                        | `Tooltip`, `Toast`, `Dialog`, `Sheet`                                   | Tooltip wraps one focusable child. Overlays take a trigger element and translated titles, descriptions and close labels. Radix provides focus trapping, Escape handling, focus return and keyboard behavior. Sheet uses a bottom presentation.                                                                |
| `ui/overlays.tsx`                                        | `Tabs`, `Select`                                                        | Tabs take labeled items with stable values and content. Select takes a label, placeholder and items; controlled value/change props and disabled states follow Radix.                                                                                                                                          |
| `ui/overlays.tsx`                                        | `Input`, `Textarea`, `Switch`, `Checkbox`                               | All take visible labels and native or Radix control props. Fields accept hints/errors and retain caller `aria-describedby`; generated IDs connect descriptions. Checked and disabled states remain explicit.                                                                                                  |
| `ui/media.tsx`                                           | `ArtistImage`, `Player`                                                 | Image accepts a permitted `src`, alt, labeled placeholder, aspect, focal point, BlurHash or blur data URL, sizes and priority. Aspects are `9:16`, `4:5`, `1:1`, `16:9`. Player accepts audio or video source; video source requires caption metadata. Without a source it displays the supplied empty state. |
| `brand/compositions.tsx`                                 | `SectionShell`, `GhostTitle`, `Annotation`, `HairlineCurve`, `StatsRow` | Sections take a surface, title, optional ghost/overline/intro and children. Annotation chooses start/end positioning and optional hairline. Ghost and curve remain hidden from assistive technology. Stats take labeled values.                                                                               |
| `brand/reels.tsx`                                        | `FloatingReelCard`, `ReelsField`, `FilmStrip`                           | Reels take title, platform, optional metrics, destination and licensed image. Missing images show a labeled placeholder. ReelsField arranges children; FilmStrip takes captioned items and horizontal/vertical orientation.                                                                                   |
| `brand/cards.tsx`                                        | `PlanCard`, `EpisodeCard`, `ColumnList`                                 | Plans take included/excluded feature rows with optional tooltips, prices, installment text, actions, availability and paper/peach/olive variant. Episodes take title, summary, display date, optional machine date, image and destination. Columns take titled lists with audience labels and thumbnails.     |
| `brand/cards.tsx`                                        | `PostCard`, `CourseCard`, `ProductCard`, `EventCard`, `UploadCard`      | Shared editorial cards take title, optional description, image, metadata and destination/action. Products add a price, events a date and uploads a status. No card performs its domain write.                                                                                                                 |
| `brand/cards.tsx`                                        | `ThreadRow`, `VipLock`                                                  | Thread rows take title, author, activity, reply label and optional lock. VIP lock exposes an access explanation and destination, never protected content.                                                                                                                                                     |
| `brand/interactions.tsx`                                 | `EpisodeCarousel`, `AudienceChecklist`, `ReactionBar`                   | Carousel has translated arrows/progress and scroll-snap. Checklist selection and reaction toggles in samples are local UI state; no persisted interests or atomic counters are implied.                                                                                                                       |
| `brand/chat-faq.tsx`                                     | `ChatFAQ`                                                               | An olive section with a greeting, selectable questions and an in-page message history. Each paragraph from the CMS becomes a separate reply. A link to the public question form appears when the section is enabled.                                                                                          |
| `brand/interactions.tsx`                                 | `ViewfinderCTA`                                                         | Viewfinder asks for camera access only after a click, previews locally, stops every track on close/unmount and displays a permission error.                                                                                                                                                                   |
| `ui/site-header.tsx`, `ui/site-footer.tsx`               | Site header and footer                                                  | Reuse route/feature policy, localized announcement/account links, the wordmark, language control and circled play opener. Footer keeps legal links, language and cookie settings.                                                                                                                             |
| `features/MobileMenu.tsx`, `features/LocaleSwitcher.tsx` | Bottom tabs, menu sheet, locale pill                                    | Navigation comes from the route registry. The menu closes on Escape or navigation. RU/UA switching uses established persistence and sibling-slug rules.                                                                                                                                                       |
| `features/MiniPlayer.tsx`                                | Persistent mini-player                                                  | A context keeps its open state across site navigation. Paper and restrained blur match the header; the empty state does not invent an audio source.                                                                                                                                                           |
| `features/SurfacePreview.tsx`                            | `SurfacePreview`                                                        | Labeled native radio controls select paper, peach, olive or ink for the component inventory. Use `SectionShell` with `surface="inherit"` inside this preview; cards with a deliberate fixed variant retain it.                                                                                                |

Use `ArtistImage` only with media whose rights are cleared. Next Image creates
responsive source candidates; `next.config.ts` enables AVIF and WebP negotiation.
The supplied focal point is clamped to image bounds. Invalid BlurHash falls back
to the ordinary placeholder. The generated low-resolution SVG contains only
decoded pixels; accepting SVG uploads remains forbidden.

Do not put money arithmetic into cards. The owning pricing module accepts
integer minor units and ISO currencies and supplies formatted display strings.
The alternative currency is another entered price, never an inferred exchange
rate. Availability labels require real data outside explicitly marked samples.

## Page composition

The home page is a portal entrance with separate music, video, journal,
community and event destinations. Its public empty states wait for actual
published records. It does not repeat the course’s sales sequence or present
course plans as the portal’s purpose. The home preview and public home use
`src/components/templates/portal-home.tsx`.

`src/components/templates/portal-blueprints.tsx` composes the independent Music,
Watch, Events, Shop and Profile previews. `portal-samples.tsx` supplies the
course, editorial post and fan hub. Only the course sample retains the requested
course-landing sequence: hero/reels, manifesto, olive checklist,
program/stats/film, episodes, three-column extras, plans, olive FAQ and ink
viewfinder. This sequence is appropriate to that content type and is not the
portal-wide layout.

The post has a 680 px reading column, contents, summary, pull quote, gallery,
inline course card, reactions and related materials. The fan hub has stats,
video/gallery/contest/rating/map destinations, a member-of-the-month empty
state, camera and badge/community entrances. `docs/ia.md` remains the page-order
and content-ownership contract for every section. Brand components are reusable
details, not a requirement to repeat every pattern on every page.

The styleguide labels previews and unknown counters rather than inventing
published material, people, concerts or prices. Missing support/purchase
integrations render unavailable states. Connecting a real support thread,
payment, upload or interest profile belongs to its authorized, validated and
rate-limited domain module. Passing a link is navigation, not a successful write.
The viewfinder currently previews camera video; it does not record or upload.

## Responsive layout and motion

Design at 390 px and verify 360, 390, 768 and 1280 px. At phone widths the title
comes first, reels and film frames scroll horizontally with snap points,
annotations disappear, plan cards stack and the FAQ conversation sits above the
question buttons.
Desktop permits asymmetric floating compositions and handwritten side notes.
The bottom bar reserves safe-area space and cannot cover the footer.

Motion uses the extracted timing/easing tokens. Where CSS scroll timelines are
supported, curves draw, annotations reveal and reels drift with the viewport.
The fallback is a complete static composition. Carousels expose buttons as well
as scrolling. Reduced-motion mode removes nonessential transforms and reveals
content immediately. The REC timer advances only while local preview is active;
there is no flashing capture effect. FAQ answers start with typing dots and reveal
text by grapheme in a fixed-height message pane. The accessible log receives
each complete answer once. Choosing another question finishes the previous
answer immediately. Choosing a question again scrolls back to its reply.
The reset control clears the local conversation. The FAQ stores no drafts
and sends no messages.
Header and player surfaces are the only translucent blurred elements.

## Accessibility and state rules

Keep controls at least 44 px, show keyboard focus and preserve semantic headings.
Use visible labels instead of placeholder-only inputs. Errors must explain the
next action without discarding entered text. Dialogs require translated names
and close labels; do not make gestures the only way to dismiss or navigate.
Respect reduced motion and reserve media dimensions to prevent layout shift.

`pnpm design:check` compares implementation tokens with the extraction manifest,
checks reference hash/evidence when the private snapshot is present, scans
components/styles for literal palette/font/radius values and verifies AA color
pairs. Palette checks complement browser axe and Lighthouse checks: they do not
prove every rendered state by themselves. Check hover, focus, selected, disabled,
empty, loading and error presentations on light and dark surfaces. Decorative
ghost text is intentionally outside text-contrast requirements.

## Verification

Use Node 22.23.5+ within Node 22 and pnpm 10.34.9. Install dependencies and the
Playwright browser once, then run the ordinary project setup from `README.md`.
For a styleguide-only preview the design config can launch Next development
without the database preflight; routes that load real site settings still need
the configured services.

```sh
pnpm install
pnpm exec playwright install chromium
pnpm i18n:generate
pnpm design:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:design
pnpm build
```

Open <http://127.0.0.1:3000/styleguide> and
<http://127.0.0.1:3000/styleguide?locale=uk>. The compatibility routes
<http://127.0.0.1:3000/ru/styleguide> and
<http://127.0.0.1:3000/uk/styleguide> redirect to the single styleguide with the requested language. These
routes return 404 outside development and are excluded from indexing/sitemaps.
Sample anchors are `#sample-home`, `#sample-course`, `#sample-post`,
`#sample-fans`, `#sample-music`, `#sample-watch`, `#sample-events`,
`#sample-shop` and `#sample-profile`. The public portal starts at `/ru` or `/uk`.

```sh
pnpm exec next dev --hostname 127.0.0.1 --port 3000
pnpm test:design --update-snapshots
pnpm test:design
```

Only update screenshot baselines after reviewing the independent portal and
the read-only reference at the same viewport for shared visual language.
Compare palette, type, line weight, pill shapes and handmade details; do not
require identical page composition or copied content. Review phone and desktop
samples side by side; photography placeholders and licensed replacement fonts
are deliberate rights-related differences. Commit reviewed baselines. Playwright’s design
report lives under `playwright-report/design`; failed traces are retained.
Measured accessibility and screenshot results are recorded in [verification.md](verification.md).
