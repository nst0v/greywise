# Human text review

Status: **pending samples and independent review**. No artist/editor score is
claimed. Automated rules catch repeated patterns; the artist decides what sounds
like the team. Suggested alternatives in `text-audit-report.md` are never applied
automatically to published copy.

1. Is this about the actual action, song or situation?
2. Would the artist say the line aloud without changing it?
3. Is there a concrete detail that belongs on this screen?
4. Does a verb tell the reader what happened or what to do?
5. Can half the text go without losing meaning or necessary context?
6. Can we verify every claim with a number, name or example?
7. Does each language feel equally warm when read independently?
8. Is there a cliché that could belong to any artist or product?
9. Does the rhythm repeat a template, list of three or identical sentence length?
10. Would a fan screenshot this for the right reasons?

## Blind review protocol

Run `pnpm text:audit --suggest`. The separate `docs/text-blind-review.md` provides a reproducibly shuffled set
of 30 interface strings and 10 forum posts with seed 1704, without findings beside them.
Give the set to the artist or an independent bilingual editor before showing the
rules or alternatives. Review Russian and Ukrainian in their own reading order;
if only one language can be assessed, leave the other explicitly pending.

Score each item from 0 to 10 for “sounds like us”, then write one concrete reason
and an optional replacement. The acceptance target is an average of at least
8/10 across the 40 items, with no silent omission of low scores. Record the seed,
reviewer role, date, languages, 40 scores and mean below. A team member running
the audit is not an independent blind reviewer. The artist still approves any
change to published material. Do not turn a failed sample into a broad allowlist.

| Review field               | Evidence                      |
| -------------------------- | ----------------------------- |
| Report seed                | pending review                |
| Reviewer and date          | pending review                |
| Languages assessed         | pending review                |
| 30 UI scores               | pending review                |
| 10 post scores             | pending review                |
| Average and result         | pending review; target ≥ 8/10 |
| Changes approved by artist | pending review                |

## Screen read-through

Current warning triage uses these decisions while samples are missing:

- Keep genuine form and FAQ questions as working copy. A question detector cannot
  determine whether a visitor actually needs to answer it; review rhetorical
  headings using the proposed alternatives.
- Check triads, repeated sentence openings and dash density on the rendered
  screen. Catalog groups include alternate states that may never appear together.
- Keep a fan's subjective opinion separate from an artist's factual promise.
  Rankings should explain their measured order; do not approve unsupported claims.
- Check who «ти» and «ви» refer to: one reader or the whole club. Preserve an
  intentional group address until the team has reviewed the real context.
- Legal draft wording stays subject to counsel review. A passive-voice warning
  does not authorize changing its legal meaning or marking it lawyer-reviewed.

These are triage decisions, not artist approval. Exact findings and any remaining
punctuation fixes are in `text-audit-report.md`; unresolved voice choices stay
pending samples.

Choose ten actual routes, including authentication, a failed write, a course,
community, fan upload, account settings and a legal page. Open each route in
`/ru` and `/uk`, read it aloud, check the button’s next action and compare warmth
without translating line by line. Check truncation and the 390 px layout.
Log the route, locale, state and reviewer decision in the report. Do not claim
all ten screens were read by running a string-level test.

For the top 50 findings, review the two suggested lines beside the original.
These are neutral working alternatives while samples are missing. Keep a useful
warning as “intentional” with the exact rule, text and written reason; otherwise
edit the source manually and rerun. Legal style exemptions require a real
counsel-review reference. Spelling and leftover checks always remain active.

## Demo corpus and known limits

`demoCopyMetrics()` measures the independently authored Russian and Ukrainian
fixture passages, including the 400 forum replies, and reports vocabulary
ratios for all twelve fictional personas. It rejects a four-word sequence that
occurs more than three times and a shared four-word opening in forum posts.
The vocabulary floor is a conservative regression gate (30 words and a 0.35
type/token ratio per persona), not a measurement of whether a voice is human.
Persona assignments follow the demo seeder, including its initial 25 VIP accounts;
changing that fixture membership needs a matching review.

This source check counts each shared functional notice once. It does not claim
that every repeated field in a seeded database is unique: shipping restrictions,
fictional-data warnings, accessibility descriptions, profile bios and course
feature labels can intentionally recur. Exported CMS records must be audited
separately after a reset or editorial import. Product descriptions, video notes,
event notes and episode summaries are authored independently. No transcript is
invented for a video that has not been filmed. The repeated journal callout was
removed because the portal already shows a fictional-data notice.

Lowercase openings, uneven reply lengths and a few informal asides belong to the
fictional fans only. Two intentional typos (`потмо` and `двічи`) are confined to
exact forum fixture lines and require justified spelling exceptions. They do not
belong in the artist dictionary and do not license typos in interface copy.
Neither the team’s provisional voice nor the fictional fan voices are real
statements by greywiese or a real fan.
