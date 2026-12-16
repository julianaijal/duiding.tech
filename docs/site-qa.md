# Site QA and periodic checks

Status: audit and operating plan for the repo and prototype. The prototype uses
fictional data. The Astro app now has a short root explanation page, plus two
real-data pages: `/actueel` and `/overzicht`, both rendering the same 250-item
recent-motions snapshot. The v3 design prototype remains in `prototype/`.
This is not market validation and not a claim that the site is
production-ready.

## 1. What the repo currently has

- `apps/politiek` is an Astro 7.5.2 app with `dev`, `build` and `preview`. Build
  passes; output is `dist/index.html`, `dist/actueel/index.html` and
  `dist/overzicht/index.html`. The root `index.html` is a short explanation
  page with links to the two available pages. The real-data pages `actueel.astro`
  and `overzicht.astro` render a 250-item TK snapshot from
  `src/data/recent-moties.json`.
- There is no root package.json, no lint/test/typecheck script, and no
  automated accessibility, link or content check beyond the local scripts.
- `prototype/overzicht.html` is a standalone design prototype with 10 fictional
  items. It is not part of the Astro build.
- `prototype/overzicht-v2.html` is the design pass from the swarm. It is static,
  uses 10 fictional items, has one `<main>`, split Type/Status filters, a real
  search label, 44px actions, stronger control borders, a dialog with focus
  return, and a no-JS message. It is not deployed; `/overzicht.html` redirects
  to `/overzicht/`.
- `apps/politiek/public/_headers` has a CSP report-only policy, HSTS, nosniff,
  frame denial and other headers. It is not tested against a deployed URL.
- `npm audit --omit=dev` is now 0 after upgrading Astro 5 to 7.5.2 and adding
  overrides for `css-what@8.1.0` and `esbuild@0.28.2`. The full audit still
  shows 9 high dev-only vulnerabilities in QA tooling (puppeteer-core/axe
  chains); those are not production dependencies. Build with Node 22 LTS
  (`.nvmrc` 22).

## 2. Audit of the existing prototype and checks

The swarm/browser review of `prototype/overzicht.html` found:

| Issue | Evidence | Consequence |
|---|---|---|
| JS-only content, no `<noscript>`/static fallback | JS off: 0 items, count still "10 voorbeelden", empty hidden | Unusable/crawlability and accessibility failure |
| Two nested `<main>` landmarks | HTML/AX tree: two mains | Invalid landmark structure; weaker navigation |
| 2.5.3 Label in Name mismatch | Visible "Details openen" vs accessible name "Details bekijken voor ..." | Voice-control/screen-reader mismatch |
| 23px action height | `.open-btn` 288x23 | Below WCAG 2.2 2.5.8 24px minimum and far below 44px touch guidance |
| 1.61:1 search border | `#d2c9ba` on `#fffdf8` | Fails 1.4.11 3:1 non-text contrast |
| Focus under sticky header | Item top 13 under topbar bottom 98 | 2.4.11 focus not obscured risk |
| 320px + 200% overflow | ~373 vs 320 | 1.4.10/1.4.4 reflow failure |
| Filter group mixes Type/Status and is single-select | "Moties" then "Open" removes Moties; 4 mixed items | IA/functional bug; no combinable filters |
| ID not searchable; generic source link for every item | `V-001` -> 0; all items link to the generic motions page | Search/trust/provenance weakness |
| Dialog focus return | Closing left focus inside the closed dialog | Keyboard/screen-reader failure |
| Missing metadata/JSON-LD? | Generic title, no description/OG/canonical/theme-color/favicon | SEO/social/sharing weakness |

The v2 prototype fixes many of these: static list/no-JS message, one main,
split filters with `data-filter`, real search label, 44px actions, stronger
borders, dialog max-height/scroll, focus return, status/next-step separation,
fictional-data provenance, and URL query state. `html-validate` 8.29.1 and
`pa11y` 9.1.1 `WCAG2AA` both pass v2; axe-core reports 0 violations and 0
incomplete on v2 and `/actueel`. Manual AT/keyboard/zoom/forced-colors/print
testing, real-data audits and usability tests remain.

## 3. Proposed check suite

Keep it proportionate: build/HTML/axe/Lighthouse/links first, then content/live
monitoring as the site grows.

| Layer | Tool | When | Gate |
|---|---|---|---|
| Build/types | `npm ci`, `astro build`, `astro check` after adding `@astrojs/check`/TypeScript | Pre-commit build; PR full | 0 errors; expected routes/assets; no empty pages |
| HTML | `html-validate` on `dist/**/*.html` and prototype | PR | 0 errors; duplicate IDs/landmarks/aria misuse fail |
| Accessibility | axe-core via Playwright on built pages and key states (initial, filtered, empty, dialog open/closed, no-JS) | PR + nightly/live | 0 WCAG A/AA violations; triage `incomplete`, do not ignore; pa11y optional second engine |
| Performance/SEO | Lighthouse CI, 3–5 runs, median; web-vitals RUM later | PR + nightly/live | Performance >=0.90, accessibility >=0.95, SEO >=0.95, best-practice >=0.95; LCP <=2.5s, INP <=200ms, CLS <=0.1; page/byte budgets |
| Links/assets | Lychee on `dist` and prototype | PR + weekly | 0 broken internal links; external 404/5xx reported; 403/429/timeouts warnings with retries |
| Content drift | Playwright text assertions, schema validation when real data exists, freshness, visual snapshots with reviewed diffs | PR + nightly | Required labels/counts/schema pass; fictional/real label still true; freshness within defined limit |
| Security/headers | Assert `dist/_headers`; live header check; `npm audit` weekly | PR for headers; weekly audit | Expected CSP/HSTS/nosniff/frame/referrer headers; no new high/critical without triage; CSP violations tracked before enforcement |
| Post-deploy/periodic | Synthetic monitor (5–15 min, multiple regions) + scheduled CI smoke; dead-man switch | On deploy and nightly/every 15 min | 200 + expected title/h1/key selector; no console/asset 404; headers correct; alert after two consecutive failures |
| Human/release | WCAG-EM-style manual, keyboard-only, NVDA/VoiceOver, 200/400% zoom, no-JS, print, forced colours, real devices/network, factual/source audit, legal/privacy/procurement | Every release | Human sign-off; automation cannot replace it |

Important: axe is automated and finds only a portion of issues; Lighthouse
accessibility 100 is not a full audit; pa11y with a WCAG2AA tag scope can miss
best-practice/semantic issues. Keep manual AT, content-fact and legal review.

## 4. Workflow design

Triggers:

- **Pre-commit (local, target <30s):** build + `astro check` (once available) +
  HTML validation on changed HTML. Avoid browser/Lighthouse here.
- **PR/push to main:** full suite: build, HTML, axe, Lighthouse CI, links, content
  assertions, asset/404 checks. Require before merge; use branch protection.
- **Periodic:** nightly or weekly scheduled workflow against preview/production;
  link rot, freshness, dependency audit, visual drift, heartbeat. Add
  `workflow_dispatch`.
- **Post-deploy:** smoke the live URL and key routes; alert on failure. If the
  host has deployment hooks, use them; otherwise scheduled smoke is the fallback.
- **Weekly:** dependency audit, external link review, manual content/accessibility
  spot check.

Implementation notes:

- CI now runs `static` (build, HTML/pa11y, production audit), `a11y`
  (Chrome + axe and UI checks on the built root, `/overzicht` and `/actueel`
  pages) and `live` smoke checks on `/`, `/overzicht` and `/actueel` when the
  `SITE_URL` repository variable is set. The live job checks that `/` contains
  the explanation section, `/overzicht` contains “250 van 250 moties”, and
  `/actueel` contains its recent-motions title. In CI the static job skips
  pa11y to avoid the Chromium sandbox issue; the `a11y` job covers data, UI
  and WCAG. Local `scripts/check-static.sh` still runs pa11y and `check:data`,
  and includes `dist/index.html` and `dist/overzicht/index.html`.
- `data-refresh.yml` runs daily at 04:17 UTC and on demand. It refreshes the
  snapshot, opens/updates a `data/latest` PR, and does not auto-merge or
  auto-deploy.
- `check:links` validates 4 internal and 251 external links; the static CI job
  runs it before the optional pa11y step. The root page and the overview page
  cross-link to `/overzicht/` and `/actueel/`; the 250 per-item TK links on
  `/overzicht` dedupe to the same 250 external URLs checked on `/actueel`
  plus the ODATA source link.
- Use Node 22 LTS in CI; pin tool versions and add `engines`/`.nvmrc`.
  Local Node 20.9 is too old for some current tools; use Node 22.24.0 for
  builds and `npm run check:a11y`.
- Build once, upload `dist` as an artifact, then run a11y/links/Lighthouse against
  it or a preview server. For realistic headers/CDN behavior, use a preview URL.
- Least-privilege `permissions: contents: read`; pin third-party actions; do not
  expose secrets to fork PRs; keep scheduled workflows on the default branch.
- Upload axe HTML/JSON, html-validate output, Lighthouse assertions, screenshots
  and link reports as artifacts; use GitHub annotations/summaries for failures.
- Do not make every noisy Lighthouse run a hard failure without retries/median.
- Scheduled jobs can be delayed/dropped and may be disabled after 60 days without
  repo activity; a never-created run produces no failure notification. Use an
  external synthetic monitor and a dead-man's switch heartbeat.

## 5. Periodic monitoring: what "the site checks itself" can and cannot do

A static site can run automated checks on every build/PR and periodically on the
live URL. It cannot decide whether content is factually correct, whether a source
is still authoritative, or whether the design is usable. It can detect:

- build/type/HTML/axe/Lighthouse regressions;
- broken internal links/assets;
- missing expected labels/strings/counts/schema (when real data exists);
- freshness dates and visible fictional/real-label regressions;
- HTTP 200, expected title/h1/key selector, console/asset 404s, headers on a live
  URL;
- dependency vulnerabilities and CDN/outage symptoms.

It cannot detect:

- factual errors in motions/amendments/votes/status/source attribution;
- whether a data feed is stale but still returns 200;
- screen-reader/keyboard/zoom/forced-colors/print/usability quality;
- legal/privacy/procurement applicability;
- whether a synthetic monitor is being fooled by a cached/error page;
- whether the prototype is still fictional and the label is true.

Use a two-layer model: CI/pre-merge for regressions; scheduled live checks for
availability/content drift; human release/content review for truth and meaning.
Alert loudly on broken page/CI failure; quietly on mild Lighthouse regression.
One issue per failing check, updated rather than spammed, closed on success.

## 6. What would validate this QA design

- Deploy to a preview URL and run the full suite there.
- Apply the v2 fixes and rerun html-validate/axe/pa11y/Lighthouse; compare before
  and after.
- Run the scheduled suite for 2–4 weeks to measure false positives/negatives and
  alert noise.
- Manual WCAG-EM-style pass: keyboard-only, NVDA/VoiceOver, 200/400% zoom,
  no-JS, print, forced colours, real-device/network.
- Real-data audit: 100+ items across statuses, including withdrawn/replaced/
  corrected/no-vote cases; compare status, parent/replacement links, vote totals
  vs 150 seats, method/threshold, abstentions, version dates and source links.
- Test an Astro major upgrade/dependency fix and the reachability of advisories.
- Usability/task tests with real users; this QA design is regression detection,
  not market validation.
