# Design system: duiding.tech politiek overzicht

Status: design research and design brief, based on desk-based swarm research and
a browser/accessibility review of the existing prototype. No real users were
interviewed, observed, surveyed or asked to pay. The prototype uses fictional
data. This is a design/usability artifact, not market validation and not proof
of real-world usability.

## 1. Purpose and surface

**Primary task:** find a specific dossier/item by number, title, submitter or
party; establish what happened and where it stands; identify the next action,
owner and date; reach the authoritative source.

**Secondary task:** see what changed since the last visit, without needing to
re-read every motion.

**Surface:** an explore/search-and-filter data overview, with a scanning
data-grid/list layer. It is not a marketing hero page, not a card grid and not a
chart dashboard. The detail is a real page or deep-linked view; a dialog can be
a quick view, but it must not be the only way to open content.

**Scope banner:** Tweede Kamer only; Eerste Kamer is not included. In the
prototype, every item is fictional. The banner must be visible without scrolling
and repeated near data/print.

## 2. Design principles

1. **Trust before decoration.** Show source, version, date, scope and limitations
   near the data. For fictional data, say so at the point of use.
2. **One dossier, not one document.** A motion, its amendments, related
   toezeggingen, votes, cabinet response and documents belong together. At
   minimum show explicit parent/related links and a timeline.
3. **Separate status, next step and evidence.** A status is a controlled
   vocabulary with a date/source. Next step is an action, owner and due date.
   Adoption does not mean execution. A toezegging has a deadline and status
   history, not just "open".
4. **No fake precision.** Use "nog niet gestemmd", "geen stemming",
   "n.v.t.", "niet bekend" instead of dashes or invented zeros. Show
   abstentions/absentees and the voting method; never mix person and faction rows.
5. **Accessible by default.** One main landmark, real labels, 44px touch targets,
   visible focus, no keyboard traps, dialog focus return, reflow at 320px/200%,
   and no colour-only status.
6. **Dense enough to scan, calm enough to read.** A data-grid/list with
   importance-ordered columns, sticky header on desktop, cards on mobile, and
   25–50 rows per page. Comfortable density first; compact optional.

## 3. Layout

- **Page:** one centered column, max-width 1120–1200px, 24–32px gutters. Prose
  measure 640–720px.
- **Header:** brand, prototype/fictive status, primary navigation only if needed.
  Sticky header with enough opaque background; `scroll-padding-top` so focus is
  not obscured.
- **Hero:** one promise, prototype/fictive label above the fold, last-checked/
  source/version line. No carousel, stock imagery or decorative hero graphic.
- **Search/filter bar:** real visible search label; separate Type and Status
  fieldsets; multi-select checkboxes; active-filter chips; clear-all; result
  count in a polite live region. Mobile: collapsible/bottom sheet with apply/clear.
- **Results:** heading "Voorbeelden" + count + last-checked/source line; list or
  data grid. Desktop: record title first, then date/type, status, vote, next
  step/action. Mobile: single-column cards with status/next action near the top.
- **Detail:** real permalink per item/dossier; breadcrumb; type/number/title;
  status with "Wat betekent dit?"; date; submitter/party; vote with method and
  totals; what happened; what happens next; timeline; documents; related items;
  sources and limitations. Dialog only as a shortcut.
- **Footer:** methodology, corrections/updates, accessibility, contact, owner.

## 3b. December 2026 handoff ("v4") — what actually shipped

The sections above remain the design brief (what we were aiming for). This
subsection is a plain summary of what was built on top of it in the December
2026 redesign (HANDOFF.md). When the two disagree about current production
behaviour, this subsection wins; the brief above stays for the reasoning.

**Pages.** `/` (home), `/overzicht/` (all motions with filters), `/actueel/`
(laatst gewijzigd grouped by day), `/moties/[nummer]/` (motion detail), and
`/privacy/`. All five use the same Header (`current=` picks the underlined
nav item), Footer, and tokens.

**Shared surface.** One main landmark with `tabindex="-1"` and `id="inhoud"`;
a skip link to it; one canonical column at `--page-max` (72.5rem) with 24px
side padding. A hero band sits in `var(--band)`; the rest of the page is
`var(--page)` (white). Branding is a 5-bar SVG mark plus the "duiding" +
"politiek" wordmark. The nav shows "Alle moties", "Laatst gewijzigd" and
"Over de data"; the current page keeps a 3px underline via `aria-current`.

**Tokens.** The old paper/ink palette is gone. The production tokens live in
`apps/politiek/src/styles/tokens.css`; they are the authoritative set and
section 4's table reflects them.

**Typography.** Schibsted Grotesk Variable, self-hosted as two woff2 subsets
(Latin, Latin-Extended) in `apps/politiek/public/fonts/`, preloaded on each
page. The old Source-Serif direction is deprecated; the design is now
sans-only. Headings use `clamp()` for fluid scale and `text-wrap: balance`;
body sits around 1.0625rem/1.5.

**Components.**
- `Header.astro` — brand, SVG mark, three nav links. Accepts
  `current?: 'home' | 'overzicht' | 'actueel' | 'over'`.
- `Footer.astro` — independence line and two links (duiding.tech, /privacy/).
- `VoteBar.astro` — two SVG variants. `small` is a 150x18 bar (two rects +
  2-unit white divider) used in every list row. `large` uses a
  `userSpaceOnUse` pattern per side so each faction is one `<rect>` filled
  with that pattern; height picks from four preset classes (h55 / h60 / h65 /
  h70). SVG is deliberate: it avoids `style=` attributes and so clears
  html-validate's `no-inline-style` rule even at 250 rows per page.

**Overview (`/overzicht/`).** All rows are rendered at build time as
`<li>` with data attributes (`data-uitslag`, `data-cabinet`, `data-debat`,
`data-voor`, `data-tegen`, `data-search`, `data-diff`, `data-order`).
JavaScript reads the URL (`q`, `uitslag`, `fractie`, `kant`, `kabinet`,
`debat`, `volgorde`), shows 12 rows by default, grows by 25 per "Toon meer"
click, and moves focus to the first newly visible row's link. "Wis alles"
clears every filter and focuses the count h2. Defaults are kept out of the
URL; back/forward restore state via `popstate`.

**Actueel (`/actueel/`).** A single list grouped by day of `gewijzigdOp`;
each day shows four rows by default with a "Toon alle N van D december"
button to reveal the rest. Rows outside the 250-row snapshot link out to
the TK document with a ", opent bij de Tweede Kamer" tail.

**Home (`/`).** Hero with a search form that GETs `/overzicht/?q=...`, the
closest-margin stemming with a large VoteBar, six most-recent motions with
small bars, three dark stat tiles linking to `/overzicht/?uitslag={a|v|g}`,
eight top debates linking to `/overzicht/?debat=<exact item.titel>`, and
"Wat deze site niet weet".

**Motion page (`/moties/[nummer]/`).** Breadcrumb + h1 (subject only, not the
whole "motie van ... over ..." string), outcome word, zetels-voor /
zetels-tegen counts, large VoteBar with aria-label, list of factions grouped
by side, kabinetsadvies — "Het kabinet had deze motie ontraden" only when
`kabinetsappreciatie === "Ontraden"` exactly. A `role=status` copy-citation
button writes the citation line into the clipboard and reports "Gekopieerd"
through a polite live region; the citation is also always visible on the
page so the feature degrades gracefully without JavaScript.

**Roll-call stemmingen.** `stemming.stemmingSoort === "Hoofdelijk"` switches
the per-faction side derivation from `fractie.stem` to `fractie.verdeling`:
all-voor → voor, all-tegen → tegen, both > 0 → "split". Split factions match
neither side in the overview's fractie filter, and the motion page renders a
muted "verdeeld lidmaatschap" line beneath the per-side list.

**What was removed on purpose.** The old `#detail` dialog on `/overzicht/`
and its `.open-btn` triggers; the `afgedaan` filter; the
with-vote / without-vote checkbox filter; the `/actueel/` dataset toggle
(Meest gestart vs Laatst gewijzigd — "Meest gestart" lives in `/overzicht/`
now); the per-page `landing.css`, `overzicht.css`, `detail.css`. Anything in
the brief above that references those is historical.

## 4. Design tokens

The production tokens live in `apps/politiek/src/styles/tokens.css`. Every
page inlines that file via `set:html={tokensCss}`.

| Token | Hex | Use |
|---|---|---|
| `--page` | #FFFFFF | page background |
| `--band` | #ECEDEE | hero / "Over de data" band |
| `--ink` | #0E1B2A | text, borders, primary button background |
| `--muted` | #44525F | metadata/secondary text |
| `--line` | #C5CFD9 | row and divider rules |
| `--voor` | #0E1B2A | voor (same hue as ink) |
| `--tegen` | #A66A00 | tegen (deep amber) |

In forced colours with a dark colour scheme, `--voor` becomes `#FFFFFF` and
`--tegen` becomes `#E0A030`; the small VoteBar's divider stays `--page` so
the two sides keep visible separation on high-contrast backgrounds. Every
coloured mark also has `forced-color-adjust: none` and
`print-color-adjust: exact`, so the stripes keep carrying meaning when the
browser overrides colour or the page prints.

Non-colour tokens: `--page-max: 72.5rem`, `--radius: 4px`,
`--control-min: 44px`. Spacing is on the 4px scale; rows are 20–24px tall;
the hero is 40–64px top / 44–72px bottom; dark stat band is 60/64px.

Rules: body text clears 7:1 on `--page`; muted text clears 4.5:1; `--ink`
borders and primary buttons clear 3:1 even at 2px; never colour alone.
Status words are always spelled out in plain Dutch ("Aangenomen",
"Verworpen", "Geen stemming"); the colour is a reinforcement, not the
signal.

Typography (v4): one family only — Schibsted Grotesk Variable, self-hosted
from `apps/politiek/public/fonts/` as two subsets (Latin, Latin-Extended)
with `unicode-range` so the Latin file loads first and the Extended one only
on diacritics-heavy strings. Each page `<link rel="preload">`s the Latin
file. Body is 1.0625rem / 1.5; metadata 0.9375rem; hero headings use
`clamp(min(2.25rem, 14vw), 5vw, 3.75rem)` so they shrink before they wrap;
section headings sit around 1.875rem / 800. Headings use
`text-wrap: balance`; long titles and URLs use `overflow-wrap: anywhere`.
Earlier directions toward a serif (Source Serif / Newsreader) are
historical.

Spacing: 4px base; 4/8/12/16/24/32/48/64. Rows 20–24px vertical padding;
dialog padding 24–32px; max-height with internal scroll; radius 8–10px. Motion
120–160ms for hover/focus; respect `prefers-reduced-motion`; no essential
animation.

## 5. Components

- **Buttons/actions:** 44px minimum height (24px WCAG 2.2 minimum, but 44px for
  touch); 8px radius; background/border shade on hover, not opacity-only; focus
  outline 2px with 2px offset. The "Details openen" button must have a 44px hit
  area and an accessible name containing its visible text, e.g.
  "Details openen: [title]".
- **Search:** visible persistent label + input 48px; placeholder/helper visible;
  clear button; include ID/type/title/submitter/party/status/next step; do not
  search the summary without labelling it; debounce 200–300ms; keep focus and
  announce count; zero results specific.
- **Filters:** separate Type and Status fieldsets with checkboxes and counts
  where practical; AND semantics; active chips individually removable; clear-all;
  URL-backed state; mobile bottom sheet with apply/clear and active count.
  Do not mix dimensions in one unlabelled group. A single-select group is only
  appropriate if that is the real model.
- **Status:** pill with text plus a dot/icon and an expandable definition.
  Controlled vocabulary: in behandeling, aangenomen, verworpen, ingetrokken,
  vervangen, afgedaan (with reason), onbekend; toezegging: openstaand, verstreken,
  voldaan, deels voldaan, gescheid, onbekend. Show "as of" date/source. Never
  use a generic "Open" for pending committee work, a rappel and implementation.
- **Next step:** separate block with action, owner, due date and consequence.
  If unknown, say "onbekend"; do not invent execution. For adopted motion, show
  execution separately; for rejected/closed, show "dossier afgerond; geen
  uitvoering" and possible next proposal only if documented.
- **Vote:** method, date, chamber, yes/no/abstain/absent, total/seats, faction or
  personal level. Use "nog niet gestemmd" or "geen stemming" when applicable.
  Never show a bare "—" or a total above the chamber size.
- **Dialog/page:** max-height with internal scroll, 44px close, focus return,
  descriptive title/source link, print/copy. A real page is preferable for
  important content.
- **States:** loading skeleton with stable layout and `aria-busy`; empty with
  query/filter and actions; error with retry and preserved state; partial with
  what is missing and last successful sync; stale/offline clearly labelled.
  Empty is not proof the item does not exist.
- **Trust layer:** demo/fictive badge near data; "wat dit is en niet is";
  status/vote definitions; methodology; source/retrieval/version; correction/
  update policy; named owner/editor; accessibility statement; contact. On
  fictional data, no official source URL is presented as the item's source.

## 6. Accessibility and browser acceptance

Target WCAG 2.2 AA. The previous prototype review found these concrete
failures/risks; v2 must fix them and keep them fixed:

- No-JS: static list or explicit usable fallback; no empty list with a count.
  v2 renders the list in HTML and hides filter controls via `<noscript>`.
- One `<main>` landmark; list inside a labelled section with a heading.
- 2.5.3 Label in Name: action accessible name contains visible text.
- 1.4.11 non-text contrast: control borders >=3:1.
- 2.5.8 target size: >=24x24; 44px preferred.
- 1.4.10/1.4.4: no horizontal scroll at 320px and 200% text; `min-width:0`,
  `overflow-wrap`, flexible grids.
- 2.4.11 focus not obscured: `scroll-padding-top` / `scroll-margin-top`.
- Dialog: max-height/overflow, close reachable, Escape/backdrop/close work,
  focus returns to trigger.
- Filters: separate labelled groups, combinable, active chips, clear-all,
  announced count; search real label, no overlapping pseudo-label.
- No colour-only meaning; status text plus dot; forced colours/print tested.
- Keyboard-only and screen-reader tests: NVDA/Chrome, JAWS/Chrome, VoiceOver/
  Safari; test filter expansion, dialog focus, live counts, pagination/error.
- Performance budget: LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75; page weight
  <=200KB compressed, initial JS <=50KB gzipped for the prototype; no long tasks.
- Lab is not field data; use Lighthouse CI/performance budgets plus web-vitals
  RUM after deployment. Lab results: v2 should remain small (roughly 30–50KB)
  with zero external subresources.

## 7. Data/trust rules

- Every item: source of record, item number, version, retrieval time, coverage,
  and last checked. For fiction: "DEMO / geen echt bronrecord" and no official
  URL presented as the record.
- Distinguish publication date, event date, status date and data-visible date.
  Pin API v5; treat v4 as temporary with a migration date; do not hard-code a
  shutdown date.
- Separate document identity, lifecycle status, publication/version state and
  evidence quality. "Gewijzigd/nader/vervangend" is a document subtype, not a
  decision status. "Afgedaan" needs a reason or explicit unknown.
- Model amendments/withdrawals/replacements as events/timeline; keep tombstones.
  Do not let replacement overwrite history.
- Vote data: one row = one actor on one decision; person and faction rows are two
  views, not additive. Missing row = not registered, not against. Besluit is not
  automatically a vote.
- OCR/scan: show text-native vs scan, OCR/extract, accuracy caveat and original/
  accessible copy. Provisional/final report states: voor-/tussenpublicatie,
  ongecorrigeerd, gecorrigeerd, gerectificeerd. Corrected results show old/new,
  date and authority.
- Corrections: changelog, last corrected, visible correction, tombstone for
  removal. Do not silently mutate content.
- No endorsement/sponsorship claim. CC0 for TK data generally, but portraits are
  CC BY-NC 4.0 and logos have separate terms; check third-party elements.

## 8. QA and periodic checks

The repo currently has only `npm run build`; there is no CI and no automated
checks. Build passes. The prototype review found: JS-only content with no-JS
empty state, nested `<main>`, 2.5.3 name mismatch, 23px action height, 1.61:1
search border, focus under sticky header, 320px+200% overflow, filter
single-select bug, generic official source for fictional items, and missing
metadata. These are regression risks, not proof of production readiness.

Proposed periodic suite:

1. **Build/types:** `npm ci`, `astro build`, `astro check` after adding
   `@astrojs/check`/TypeScript; 0 errors; expected routes/assets.
2. **HTML:** `html-validate` on `dist/**/*.html` and the prototype; 0 errors;
   nested landmarks/aria misuse/duplicate IDs fail.
3. **Accessibility:** axe-core via `puppeteer-core` in
   `apps/politiek/scripts/check-a11y-axe.mjs` on built pages and key states
   (initial, filtered, empty, dialog open/closed, no-JS); 0 WCAG A/AA violations
   and triage `incomplete` items; pa11y optional second engine. Manual AT/zoom/
   forced-colors/print remains human.
4. **Performance/SEO:** Lighthouse CI 3–5 runs, median; performance >=0.90,
   accessibility >=0.95, SEO >=0.95, best-practice >=0.95; LCP/INP/CLS budgets;
   page/byte budgets. No hard failure on noisy one-run Lighthouse without median.
5. **Links/assets:** Lychee on `dist` and prototype; 0 broken internal links;
   external 404/5xx reported, 403/429/timeouts warnings with retries.
6. **Content drift:** Playwright text assertions, schema validation when real
   data exists, freshness dates, fictional-label still present, visual snapshots
   only with reviewed diffs. Automated checks cannot decide whether content is
   factually correct.
7. **Security/headers:** assert `dist/_headers`; live header check; `npm audit`
   weekly. Astro was upgraded to 7.5.2; `npm audit --omit=dev` is 0. Dev-only
   QA tooling still has 9 high advisories, kept separate and not shipped.
8. **Post-deploy/periodic:** scheduled GitHub Actions nightly + workflow_dispatch;
   synthetic monitor on the live URL every 5–15 minutes asserting 200, expected
   title/h1 and key selector; alert after two consecutive failures; dead-man
   switch heartbeat. Scheduled jobs can be delayed/dropped; CI cannot detect DNS/
   CDN/outage. Use external monitoring for production.
9. **Human/release:** WCAG-EM-style manual accessibility, keyboard-only, screen
   readers, 200/400% zoom, no-JS, print, forced colours, real-device/network,
   factual/source audit, legal/privacy/procurement review, dependency triage.
   Automated axe is not conformance; it finds only a portion of issues.

Keep the pipeline proportionate: build/HTML/axe/Lighthouse/links first; add
content/live monitoring as the site grows. Use Node 22 LTS in CI if available;
pin tool versions and add `engines`/`.nvmrc`. Astro 7.5.2 requires Node
22.23.4+; set `engines` to `>=22.23.4`, keep `.nvmrc` at 22.24.0, and set
`NODE_VERSION=22.24.0` in Cloudflare Pages production and preview. Overrides
keep `css-what` and `esbuild` outside their advisory ranges.
Prototype is separate from the Astro build until it is intentionally deployed.

## 9. What would validate this design

- Moderated task-based usability tests with 8–12 real users across segments
  (policy/advocacy, journalists, civil servants/committee staff), including
  negative/non-adopter cases and low-confidence/AT users where relevant. Tasks:
  find by number; determine adopted/rejected and vote; find next action/owner/
  date; check whether an amendment changed a motion; verify status/source;
  recover from empty/error. Measure time, errors, clarifications, status
  comprehension, trust and intended action.
- A/B/preference tests of list vs data grid, comfortable vs compact density, and
  blue vs oxblood accent; measure task success/time/errors, not just style.
- Real-data audit: 100+ items across statuses, including withdrawn/replaced/
  corrected/no-vote cases; compare status, parent/replacement links, vote totals
  vs 150 seats, method/threshold, abstentions, version dates and source links.
- Accessibility audit: axe plus manual keyboard/screen-reader/200%/400% zoom/
  forced colours/no-JS/print; fix and retest.
- Fault injection: slow network, offline, failed search index, partial data,
  stale cache, 404/429/503/timeout, deep link/refresh/back/forward, 320px/200%.
- Post-launch RUM/analytics (directional): zero-result queries, filter usage,
  source clicks, time-to-status; not validation by itself.
- If real interviews remain impossible, keep all findings desk-based/design
  hypotheses and do not present them as validated demand or usability.

## 10. Historical verification log (v3, pre-handoff)

Everything below describes the v3 prototype and early real-data overview
from the December 16, 2026 cut. Section 3b summarises what the December
2026 handoff shipped on top of this log. When the two disagree, 3b wins.

### 10.0 Verification status (2026-12-16, v3 and real-data overview)

Created `prototype/overzicht-v3.html` with the design above: A, sober/editorial, with the calm of B. `overzicht-v2.html` remains the predecessor in the repo. The v3 uses:

- a larger serif title, list-first composition and more white space;
- filters without checkboxes, with small caps and more room;
- status as text plus a dot, without pill or card background;
- “next step” as lines with a left rule, and “Open details” as an underline;
- fewer shadows, one accent colour and a calmer paper/ton.

Checked in this pass:

- `html-validate` 8.29.1: 0 problems.
- `pa11y` 9.1.1 with `WCAG2AA`: no issues found.
- 10 static items, one `<main>`; Type + Status combination returns the expected
  2 items; search returns 2 for "archieven"; reset returns 10.
- Dialog opens, closes, and focus returns to the trigger button.
- With JavaScript disabled: 10 items are still present and the no-JS message is
  visible.
- At a 320px viewport with 200% root font, no element extends beyond 320px; the
  31px difference between `scrollWidth` and `clientWidth` is the vertical
  scrollbar, not a horizontal overflow.
- `npm run check:a11y` (axe-core 4.14.1 via `puppeteer-core`) reports 0
  violations and 0 incomplete on the v3 prototype, `/actueel/index.html` and
  the real-data `/overzicht/index.html`; 26 and 21 passes respectively.
- `/actueel` search works live: `2026Z28783` shows 1 of 250, a nonsense query
  shows 0 of 250, clearing returns 250 of 250.
- Fixed a filter-state bug: with no query parameters, the page no longer
  unchecks all Type/Status checkboxes while still showing all items. Deep
  links now apply only the filters present in the URL.
- `npm run check:data` passes: 250 items, 67.130 total Moties, all URLs and
  document IDs consistent, and every stemming summary has matching vote counts.
  `npm run check:ui` passes: `/actueel` search (1/250, 0/250, 250/250) and
  `/overzicht` filters/reset/search (250 → 1 → 0 → 1 → 1 → 250), including the
  stemming filter (162 with / 88 without) and a vote dialog.
- `check:links` passes: 4 internal and 251 external links (250 item links
  plus the ODATA source link).
- v3 prototype: `check:ui` passes; axe reports 0 violations and 0 incomplete;
  no horizontal overflow at 320, 390, 768 or 1440px, including 320px with
  200% root font; the search input is 288px at 320px/200%; dialog opens at
  352px on a 390px viewport and Escape returns focus to the trigger button.

### 10.1 Real-data overview (250 items, 2026-12-16)

`src/pages/overzicht.astro` now renders the 250 most recent real motions from
`src/data/recent-moties.json` in the A layout. The old fictional `/overzicht`
copy was replaced; `/overzicht.html` redirects to `/overzicht/`. The page uses
only fields present in the snapshot: number, document number, title/subject,
date, parliamentary year, document status, cabinet appreciation, withdrawn
flag, aggregated stemming summaries and the TK link. It explicitly says that
treatment and next steps are not in this snapshot; it does not invent them.
The page filters and counts 250 Moties, distinguishes 162 items with at least
one aggregated stemming decision from 88 without, and opens a dialog with one
row per decision/agenda point. A vote belongs to that decision/agenda point,
not automatically to one motion; the copy says this.

Checked:

- `check:data`: 250 items, 67.130 total Moties; `status`,
  `kabinetsappreciatie`, `afgedaan`, `vergaderjaar` and every stemming summary
  are present and internally consistent (3,515 decisions, 59,755 votes).
- `check:ui`: 250/250 initially; withdrawn “Yes” gives 164/250; the with-vote
  filter gives 162/250 and the without-vote filter 88/250; the dialog opens
  for a motion with votes, renders 10 decision rows for `2026Z28567`, shows
  “For/Against/Abstained” totals, and Escape returns focus. Search
  `2026Z28783` gives 1/250, `zzzz` gives 0/250, clear gives 250/250 and an
  empty URL. Default filters no longer write the default query parameters.
- `check:a11y` (axe): 0 violations, 0 incomplete on `/actueel` and
  `/overzicht`.
- `pa11y` WCAG2AA: no issues on `/overzicht`.
- `check:links`: 4 internal, 251 external; the 250 item links dedupe with the
  `/actueel` URLs plus the ODATA source link.
- `check-static.sh` includes the new page in html-validate and pa11y.
- Live: `/`, `/overzicht` and `/overzicht/` serve the real-data page
  (200; earlier deployments used 302/308 redirects), with
  “250 of 250 motions”; `/overzicht.html` redirects there.
  At 320px with 200% root font there is no overflow; the dialog is 352px on a
  390px viewport and focus returns after Escape.
- Data reality: all 250 are Moties, all have document status “Published”,
  one is withdrawn, cabinet appreciation is mostly “Not yet known”, 164 are
  marked withdrawn (`afgedaan`), and 162 have aggregated stemming decisions.
  The page states this scope; it is not a full dossier, a vote-by-vote dataset
  or a complete history.

Not done: manual screen-reader/keyboard/forced-colors/print audit, 200/400% zoom
and landscape matrices, real-data audits, or usability testing. Those remain the
next acceptance steps.
