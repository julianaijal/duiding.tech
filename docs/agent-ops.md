# Agent and work processes

Purpose: one place for the task list, work and automated checks, so I don’t have
to ask how much each time. This document is the work plan and work instruction;
what runs now is under “Done”. Items in brackets are inactive unless stated
otherwise here.

## Principles

- **One reason per commit.** Commit messages are in English and are atomic. A bot must
not put a fix, a feature and a dependency update in one commit.
- **No self-authorized actions.** Agents review, test and report. Merge, deploy,
DNS, payment/subscription actions and Google/GA4/GTM setup remain for now
human-in-the-loop, unless an explicit workflow with green checks and a
separate approval says otherwise.
- **No secrets in repo or chat.** Tokens live in GitHub Secrets/Cloudflare or in
an OAuth flow. Browser login only via `browser_vault` and only with
permission.
- **No invented data.** Mark research as desk-based/hypothesis. No invented user
quotes, market figures or interview results.
- **Security and privacy first.** GA4/GTM only with connection, IDs, consent and a
privacy review; no tracking on a public political site without that
consideration.
- **Cost and scale.** Free tier first; spend limits/alerts; never an automatic
scale step without limits.

## Roster: who does what

| Role capability | Trigger | What it does | What it does not do |
|---|---|---|---|
| `ci-review` | push/PR | Reads diff, CI log, build, data schema, UI/a11y/links and live smoke; comments blocking or minor points with a conclusion and evidence | Merge, deploy or change code |
| `data-refresh-check` | PR `data/latest` | Validates snapshot, counts, date, URLs, vote total; summarizes what changed; sees duplicates/empty/off-count values | Auto-merge or deploy |
| `weekly-qa` | weekly schedule, manual | Checks `/`, `/overzicht`, `/actueel`, detail pages, redirects, links, 250/250-marker, a11y/performance and outdated claims; opens an issue with a report | Auto-deploy or claim that everything is fine |
| `deploy-review` | after Cloudflare deployment (or manual) | Compares live with build: 250-marker, detail pages, redirects, headers, broken assets; notes the rollback step | Self-tasks or blind deploy |
| `perf-consent` | build/CI or periodic | Runs web-vitals smoke; discusses GA4/GTM/Plausible/consent and RUM alternatives; measures only what is allowed | Installing/enabling without IDs and consent |
| `triage` | issue/security/duplicate | Sorts, links to roadmap, sets a concrete next step; escalates privacy/security | Making attributable claims or taking hard decisions |

No swarm has been run; one agent is the default. See
`docs/claude-migration.md` for the agent/skill map.

The detailed version, research and triggers are in `docs/agent-swarm.md`. New
roles there: `docs-sync` (PR/weekly) and manual `brainstorm`.
`npm run check:docs` checks the invariants and writes
`docs/status.json`/`.md`; that is generated state, not human policy.

## Automated processes

The active workflows are `agent-review`, `docs-status`, `data-refresh`,
`odata-sync` and `site-qa`. The rest is proposed so far.

1. **PR gate with data and UI checks.**
   - Trigger: `pull_request` on `main`, plus `workflow_dispatch`.
   - Steps: `npm ci`, `npm run build`, `check:data`, `check:ui`, `check:links`,
   `check:a11y` where possible, `check:web-vitals` and `check:docs`.
     - Output: job status and a short review on the PR (blocking/non-blocking) with the
     generated status.
   - Guardrails: `permissions: contents: read`, timeout, concurrency, no secrets in
   logs; for a data PR an extra check on 250/67170/227/23 and 3859 faction
   rules plus the manifest checksum.
   - Goal: a reviewer does not have to redo everything, but must see the summary and
   the red/green checks.

2. **Data refresh PR validation.**
   - Existing `data-refresh` makes a PR `data/latest` daily.
   - Extra workflow on that PR: check data and UI; summarize `fetchedAt`, `top`,
   `count`, number of items, items with/without a vote, number of decisions
   and votes, and whether the 250/67170/227/23/3859 figures and the manifest
   checksum still hold.
   - On deviation: PR label `data-review`, comment with what changed and why it may
   be a broken live page; no merge.
   - Condition: you must have the repo setting “Allow GitHub Actions to create and
   approve pull requests” on, or a `DATA_REFRESH_TOKEN` secret with
   PR/contents write. Without it the workflow pushes `data/latest` but fails
   on PR creation. This is visible in the run, not silent.
   - This is where an agent makes the difference between “new data” and “broken
   presentation”.
   - Note: PRs that create the workflow with `GITHUB_TOKEN` do not trigger
   `agent-review` or `site-qa`. PR #8 only had Cloudflare Pages. Therefore run
   `check:data`, build, `check:ui`, `check:a11y`, `check:web-vitals`,
   `check:links` and `check:docs` manually on the branch, or use a PAT/App for
   full CI.
   - Set up: the repo setting “Allow GitHub Actions to create and approve pull
   requests” is on (`can_approve_pull_request_reviews: true`). For full CI on
   data PRs a PAT/App is needed.

3. **Weekly live QA.**
   - Trigger: cron (e.g. Monday morning) and `workflow_dispatch`.
   - Check HTTP 200/redirects, the 250/250-marker, the key claims, links, detail
   pages, a light a11y and performance check.
   - On a problem: an issue or PR with repro and evidence; no direct hotfix. On
   success: no noise, only a summary.
   - Note: external Tweede Kamer (TK) links can return 429/403; that is a warning,
   not automatically a breach. Use retries and log the distinction.

4. **Deploy review.**
   - Trigger: after a Cloudflare deployment or manually after a deploy.
   - Check whether live `/overzicht` has the 250/250-marker and the vote filter;
   whether `/actueel`, `/` and a few detail pages work; whether redirects and
   headers are in place.
   - Report a rollback plan to the previous deploy; roll back step by step only then.
   - Custom domain/DNS lives in Cloudflare; changes stay human-approved.

5. **Performance: web-vitals smoke is ready.**
   - `npm run check:web-vitals` starts `astro preview`, opens five pages in real
   Chrome and measures LCP/FCP/CLS/TTFB; INP is measured when there is an
   interaction. Thresholds: LCP 2500 ms, FCP 1800 ms, CLS 0.1, TTFB 800 ms,
   INP 500 ms. Chrome gives no LCP entry on some static pages; the check then
   uses FCP as a proxy and sets `lcpSource` to `fcp-fallback`.
   - CI: `site-qa` has a `perf` job; `agent-review` runs the smoke after the axe
   check.
   - GA4/GTM: first IDs, consent/privacy and purpose; otherwise a privacy-friendly
   analytics or no analytics. No tracking without that consideration.
   - Use RUM only with an accurate data path and a duplicate check.

6. **Triage.**
   - Labels: `bug`, `data`, `a11y`, `perf`, `ops`, `needs-user`, `desk-only`.
   - Every triage has one next action and an owner or an explicit reason for “no
   action now”. No silent dropping.

7. **Docs-status and docs-sync.**
   - `npm run check:docs` validates data/manifest, 254 build pages,
   indexability/canonicals, sitemap/robots, structured data on all 250 detail
   pages and a detail page with a vote. It writes `docs/status.json` and
   `docs/status.md`.
   - `agent-review` runs those checks on PR/push and comments deterministically; no
   LLM and no merge.
   - `docs-status` schedule/manual fails on drift. There is no auto-PR/auto-merge
   yet; a docs-sync agent proposes minimal diffs, a human merges.
   - Guardrails/workflows/`AGENTS.md` stay protected; no agent changes its own rules
   automatically.

## What must not be automated yet

- Future DNS changes, new domains and certificate changes stay human; the current
custom domain is active.
- Cloudflare Pages write access via MCP is 403; for now use a write-capable token
or the dashboard. CI must not deploy blindly with a half token.
- Google/GA4/GTM: no MCP/account connection without explicit permission and IDs;
consent and privacy first.
- Real interviews or user research: not yet; only desk-based validation until
people are available.
- Auto-merge/auto-deploy on a PR that is only “green” but without
data/privacy/security review.

## Concrete first steps (last reviewed 22-12-2026)

1. **Done: 250 motions and direct votes live and checked.** `build`, `check:data`
(250 items, 67170 in the source, 227 with one decision, 23 without, 3859
faction rules, manifest checksum), `check:ui` (search, filters, reset, vote
dialog, focus return, detail pages and the 17-row table per decision),
`check:web-vitals` (5 pages in real Chrome), `check:links` (256 internal, 251
external and 254 self-references on its own domain that are ignored; 429/5xx
is retried and stays a warning) and `check:a11y` (0 violations/incomplete on
`/`, `/actueel`, `/overzicht`, `/privacy` and two detail pages) pass. All
pages have `robots: index,follow`, a canonical URL, Open Graph/Twitter tags,
structured data (WebSite/Organization on home, BreadcrumbList/CreativeWork on
detail) and sitemap/robots.
   - Astro 7.5.2 requires at least Node 22.23.4. On this machine Node 26.12.1 works;
   use Node 22.24.0 or higher for local builds.
2. **Done: custom domain and redirect.** `politiek.duiding.tech` is active on
Cloudflare; `politiek-duiding.pages.dev` redirects with 301 to the custom
domain, including path and query string. The middleware is in
`apps/politiek/functions/_middleware.js`. Future DNS changes and certificate
changes stay human. This is not proof that a new domain or a new DNS setting
is live.
3. **Open: validate the `data-refresh` PR with a separate check and a short
summary.** The check must compare `fetchedAt`, `top`, `count`, number of
items, items with/without a vote, number of decisions and votes, and the
250/67170/227/23/3859 figures plus manifest checksum. On deviation: label
`data-review`, comment, no merge.
4. **Open: add weekly live QA**, with 429/403 as a warning and an issue on real
failures. Check `/`, `/overzicht`, `/actueel`, detail pages, redirects,
links, the 250/250-marker and headers. No direct hotfix.
5. **Done: `web-vitals` smoke.** `npm run check:web-vitals` starts `astro preview`,
measures LCP/FCP/CLS/TTFB and INP where available in real Chrome, with
thresholds LCP 2500 ms, FCP 1800 ms, CLS 0.1, TTFB 800 ms and INP 500 ms.
`site-qa` has a `perf` job; `agent-review` runs the smoke. GA4/GTM/consent
stays out without IDs, consent and a privacy assessment.
6. **Open: one usability test with 5–8 people** on `/`, `/overzicht`, `/actueel`
and a detail page. First a real task (find a motion, open details, go to the
Tweede Kamer (TK) source), then only build a new story or feature.
7. **Open: make the snapshot reproducible.** Fetch → validate → manifest with
counts/date/source/checksum → build. Daily refresh PR with a summary, without
auto-merge or auto-deploy.
8. **Done: agent documentation and deterministic checks.** `AGENTS.md`,
`docs/agent-swarm.md`, `npm run check:docs`, `docs/status.json`/`.md`,
`agent-review.yml` (read-only, deterministic) and `docs-status.yml`
(schedule/manual, fails on drift). No LLM and no auto-merge.
9. **Done: SyncFeed SQLite prototype.** `scripts/sync-feed-db.mjs` seeds 250
motions/2,346 faction rules, is idempotent (repeat 0/0/250) and stores
checkpoint/status. Resume from page 2 added 250 entities (500 total) without
extra motions. No publication/monitoring; first verify categories/filters and
version logic.

## Open decisions for you

- Do you want automated reviews on PRs (comment/issue) or manual first?
- Do you want an LLM review via API? Then first a secret/model choice, scope and a
first human approval.
- Do you want a bot to propose a data PR or docs PR but never merge it?
- Which analytics do you want: none, privacy-friendly, or GA4/GTM with consent?
- Who may trigger the Cloudflare deployment and who may do DNS?
- When should real user research start (and who recruits)?