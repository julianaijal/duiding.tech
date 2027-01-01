# Roadmap for duiding.tech

> *This document is thinking-in-progress, not a promise. The project's direction is worked out in public so that others can see how it evolves; a PR may contest or redirect any of it. Phases, priorities and scope here reflect the state of the thinking on the date of each section — they are not commitments to ship.*

**Mission** (full text in `docs/mission.md`):

> duiding.tech is a reliable news source for Dutch political decision-making, built by **collecting, comparing and enriching** public data that is not visible in any single underlying source.

Three verbs in order:
- **Verzamelen** — TK OData, EK Handelingen via KOOP SRU, Kiesraad uitslagen, Staatsblad, CBS, Open Raadsinformatie, Rechtspraak — all under one roof, each entry anchored to its source URL + timestamp.
- **Vergelijken** — every canonical page shows adjacent-source context on the same page, not as a "see also" link.
- **Verrijken** — the comparison itself produces information that doesn't exist in any single source (see Phase 3 for concrete examples).

Phase 1 ships the TK-motie layer. Phase 3 (below) adds the cross-source layer that fulfils the mission's "vergelijken + verrijken" promise.

Current phase: 1 — political MVP (in progress). The foundation is largely done; the MVP has a working data page but is not yet a product.

## Current status — 28 December 2026

What is live (3390 indexable pages):

- Cloudflare Pages project `politiek-duiding`; the canonical live URL is `https://politiekeduiding.nl` (HTTP 200). `politiek.duiding.tech` redirects with 301 to the new canonical (DEC-007). `politiek-duiding.pages.dev` redirects with 301 to the custom domain, including path and querystring.
- `/` explains which pages exist and surfaces top debates, outcome tiles and the "krapste uitslag" row.
- `/overzicht/` shows 3000 motions from the last six months, with search, filters on withdrawn/cabinet appreciation/vote, vote totals per vote decision, and a link to the TK document.
- `/overzicht/aangenomen/`, `/overzicht/verworpen/`, `/overzicht/zonder-stemming/` — three uitslag-landings (1599/1030/371 motions in the current snapshot), each a crawlable index of its outcome bucket.
- `/debat/<slug>/` — 177 debate landings, one per unique debate in the snapshot, grouping the motions submitted together.
- `/fractie/<slug>/` — 17 fractie archives, each with aggregate vote counts, a mandate-sidebar vs. the 2025 TK election, and the chronological list of every motion that fractie voted on.
- `/verkiezing/2025/` — the TK 2025 election canonical page: full zetelverdeling with afsplitsingen since election day, source attribution to Kiesraad.
- `/dossier/<slug>/` — 178 Kamerstukdossier canonical pages, each listing the motions in the snapshot that share the dossier and linking to the full kamerstuk timeline on `zoek.officielebekendmakingen.nl`.
- `/moties/<nummer>/` — 3000 motion detail pages, each with a tailored meta description, enriched CreativeWork JSON-LD, a per-motion OG SVG card (`/moties/<nummer>/og.svg`), a "Hoort bij Dossier X" context band linking to the dossier page, and a link to the debat landing.
- `/actueel/` has two lists of 250 most-recent motions (from a separate `recent-changes.json` fed by GewijzigdOp): the most started and the most recently changed, with `<time datetime>` wrappers.
- `/zoeken/` — Pagefind-powered full-text search over all 3390 pages (index built at build time, lazy-loaded on this page only, no server calls).
- `/privacy/` explains that the site uses no accounts, tracking or advertising; Cloudflare may have technical security logs/cookies.
- `/404.html` — real static error page served by Cloudflare Pages with HTTP 404, `noindex`, no canonical.
- Detail pages show, for each direct vote, which faction is for, against or did not participate; the result is at faction level, not individual level.
- Sitemap carries per-URL `lastmod` (210+ unique values): motion details use the motion's own `gewijzigdOp` capped to `fetchedAt`; debate/fractie landings use the newest motion that feeds them; index pages use `fetchedAt`.
- Source: Tweede Kamer ODATA. The source contains 67170 motions; this page shows the 3000 most recent (roughly the last six months). Handling, execution and full version history are not in this snapshot.
- `llms.txt` at the root advertises the site purpose, data source, refresh cadence and the machine-readable endpoints (sitemap, JSON manifest).

What was checked on this date:

- `npm run build` passes (Astro 7.5.2, Node 22.24.0).
- `check:data`: 3000 items, 2629 with one direct vote decision and 371 without; at least 13 factions per decision, 150 seats and consistent for/against/did-not-participate counts; 67170 motions in the source. The manifest `recent-moties.manifest.json` is checked against the snapshot by sha256.
- `check:ui`: search, filters, reset, vote filter and vote dialog work; focus returns to the button after closing.
- `check:links`: 3410 internal and 3159 external links; 3390 self-references on the own domain are ignored. 429/5xx is retried, persistent 429/403/5xx is a warning, and a real 4xx/5xx remains a failure.
- `check:a11y` (axe): 0 violations and 0 incomplete on `/`, `/actueel`, `/overzicht`, `/privacy` and two detail pages (with and without a vote). `/zoeken/`, `/debat/`, `/fractie/` and `/overzicht/<uitslag>/` not yet in the axe list; separate follow-up.
- `check:web-vitals`: 5 pages in real Chrome, with LCP/FCP/CLS/TTFB and INP where available; thresholds LCP 2500 ms, FCP 1800 ms, CLS 0.1, TTFB 800 ms and INP 500 ms.
- `check:docs`: 7/7 pass. Expected page and sitemap counts are now **derived from the snapshot** (static routes + unique debate slugs + unique fractie slugs + `data.items.length`) instead of hardcoded; adding a motion, a debate or a fractie does not require a code bump.
- Phase 1 OData live poll (local prototype): `npm run test:odata-live` is green (6 tests); last live run 2026-12-22, 250 items -> 472 entities, rerun 0/0/472, watermark `2026-12-22T10:10+01:00`. The scheduled poll now lives in the Cloudflare Worker (phase 2 below); the local script stays as a reference prototype.
- Phase 2 Cloudflare ingest — **pilot unblocked 25-12-2026**: `.github/workflows/cf-ingest-worker-deploy.yml` now runs `wrangler deploy --env production` on every push under `apps/politiek/workers/ingest/`. The missing Worker-deploy step was the hidden single point of failure since 23-12. With it in place, PR #72 (chunked D1 upsert at a cumulative bind-ceiling of 90 per batch) deployed and the first successful ingest wrote 455 entries. `watermark=2026-12-22T10:10:07.207+01:00`, `lastSuccessAt=2026-12-25T11:55Z`, `stale=false`. Issue #57 auto-closed by the monitor on recovery.

What is not done yet:

- Live: the fixes for the 52 missing detail links on /actueel/ and the 18-December data are merged (commit b6455cf) and live. `npm run check:deploy` is green: 16 checks, 0 warnings, 0 problems, including 3000 unique detail links on `/overzicht/` and 250 on `/actueel/`. The deploy itself remains a human action; the next deploy goes through check:deploy again.
- Deploy review: `npm run check:deploy` after every deploy compares live with the build, checks detail links, sitemap, redirects and headers and notes the rollback path. The deploy itself remains human.
- Data refresh works up to PR creation: `data:fetch` -> `update:data-counts` -> `check:data` -> build -> `check:docs` -> PR. Merge remains human. The repo must allow Actions PR creation or have a `DATA_REFRESH_TOKEN`. Otherwise the branch `data/latest` stays visible but no PR is made.
- SyncFeed prototype: `fetch-syncfeed.mjs` is a dry run with checkpoint and resume; `sync-feed-db.mjs` is a local SQLite mirror with seed, idempotency and transactions. `npm run test:syncfeed` is green (12 tests) for new entries, rerun, deleted placeholders, new GUIDs, the 250 limit with and without `next`, resume without `next`, a failing half feed, 429 (transient and persistent), timeout and malformed XML. Live check: the feed ends around 2021/2022 (default 2021-03-04, `category=Zaak` 2022-02-16), not 2026. No publication/monitoring. OData is needed for the recent bootstrap and is the incremental route for 2026; after that, an idempotent merge first.
- Route phase 2 (Cloudflare Worker + D1 + publication + monitoring): D1 schema, scheduled Worker, `/status` endpoint, `cf-ingest-build-deploy` and `cf-ingest-monitor` are shipped on `main` and deployed to Cloudflare (23-12-2026). The two scoped tokens and three GitHub Secrets are in place; `INGEST_D1_DATABASE_ID` and `INGEST_WORKER_URL` are set as repo variables. ~~Pilot (D6) is running but blocked on the D1 batch-size bug (issue #57)~~ — **pilot unblocked 25-12-2026** via PR #72 (chunked D1 upsert) + PR #75 (Worker-deploy workflow); issue #57 closed 2026-12-24 after the first successful ingest wrote 455 entries. See `docs/near-real-time-ingestion.md` (architecture) and `docs/d6-pilot-plan.md` (pilot plan).
- No accounts or alerts; the privacy/cookie page exists but has not had a legal review yet. Pagefind full-text search is live at `/zoeken/`.
- No LLM review via API or auto-PR/auto-merge; only deterministic checks and read-only comments. The swarm documentation is in `docs/agent-swarm.md`.
- No user research. The market analysis is desk-based; that is not validation of demand or willingness to pay.

## Phase 0 — Foundation (largely done)

Done:

- Repo structure with `apps/`, `packages/` and `docs/`, plus ADRs and architecture docs.
- Astro app in `apps/politiek`, static build and Cloudflare Pages deployment.
- Build, data check, UI check, link check and axe in the workflow.
- Security headers in `public/_headers`; CSP is still in report-only mode.

Still to do:

- Custom domain and HTTPS for `politiek.duiding.tech` are active; the Pages URL is a 301 alias. The DNS is now at Cloudflare; Transip registration remains the registrar.

Success: the subdomain works on the own domain, a new build deploys via CI and a deploy review can compare the live version with the build.

## Phase 1 — Political MVP (in progress)

Core: a visitor must find a motion, see what is known and go to the official source. No accounts, alerts or full-text in this phase.

Now:

- 3000-item snapshot (last six months) with motion number, date, parliamentary year, document number, status, withdrawn flag, cabinet appreciation and any votes.
- List with search and filters; sober "not available" instead of assuming something did not happen.
- Dialog with the fields and vote totals; direct link to the TK document.
- Detail page for every motion at `/moties/[nummer]/`, with the full fields, the document and the faction result per vote; from `/actueel` and `/overzicht` those pages are reachable.
- Clear source and scope note: snapshot date, 3000 of 67170, what is not included.

### Party results

The fetcher now fetches the direct `Besluit`/`Stemming` records per motion, not the votes of the entire agenda item. That means there are 2629 motions with one direct vote decision and 371 without. Each decision has at least 13 faction rows and 150 seats; the for/against/did-not-participate counts are correct. That is 44693 faction rows in total. The exact counts are in `recent-moties.manifest.json` with a sha256 of the snapshot; a daily refresh may deviate from that, but then the manifest and the check must change with it.

Most of these votes are by show of hands, with the result known per faction but not per member. A small share are roll calls ("Hoofdelijk"), where each seat is bound to one member's vote and the per-faction split is recorded in `fractie.verdeling`. The UI says per decision which of the two it was and shows no logos or individual members.

Not yet: party logos. They are trademarks and have their own licensing/consent trail. Then start with text plus colour or a small, permitted logo set; first test whether faction results are worth more than the totals.

Still to do:

- Daily refresh PR: `data:fetch` -> `update:data-counts` -> `check:data` -> build -> `check:docs` -> PR. Merge remains human; data-only changes may deploy automatically after the deterministic checks (user, 22-12-2026). Code/feature changes remain human. No auto-merge of code.
- SyncFeed prototype: read-only `check:syncfeed` for categories/skiptokens; then checkpoint/client and idempotent merge. First decide the goal: metadata/votes within 5 minutes, documents/OCR within hours-days.
- OData live-poll — phase 1 local prototype, now phase 2 Cloudflare Worker: `scripts/odata-live-poll.mjs` + `npm run test:odata-live` (6 tests) remain the reference prototype. The scheduled poll now lives in the Worker at `apps/politiek/workers/ingest/`, deployed 23-12-2026 with D1 schema, `/status` endpoint, `cf-ingest-build-deploy` and `cf-ingest-monitor` on `main`. R2 is deferred. ~~Pilot (D6) is running on workers.dev but blocked by a D1 batch-size bug (issue #57); a first successful ingest is the next concrete milestone.~~ **Unblocked 25-12-2026**: first successful ingest wrote 455 entries, issue #57 closed 2026-12-24 via PR #72 + PR #75. Next concrete milestone: the D6 pilot's one-week measurement window ends ~2027-01-07 with an end-to-end latency figure. See `docs/near-real-time-ingestion.md` and `docs/d6-pilot-plan.md`.
- Agent documentation: `AGENTS.md`, `docs/agent-swarm.md`, `check:docs`, `docs/status.json`/`.md` and read-only workflows are in place; LLM review, auto-PR and continuous alerting remain open.
- Pagefind search index is live at `/zoeken/`. Still open: legal review of the privacy/cookie page, analytics and cookie context. Sitemap/robots, structured data and the web-vitals smoke are in place.
- Search improvements. Two tasks on top of the existing Pagefind index. One, collapse the two search entry points: the overzicht input (in-memory filter over the 3000 motions in the snapshot) and `/zoeken/` (Pagefind over all 3390 pages) return different result sets for similar labels and confuse visitors. Decide a single canonical entry and redirect or rewire the other. Two, make `/zoeken/` actually narrow and rank. Add `data-pagefind-filter` on uitslag, fractie, year and page type so visitors can facet. Set `data-pagefind-body`/`data-pagefind-meta` so motion titles outrank dossier and fractie bodies on the same term. Treat a pasted motion number (`2026Z…`) as an exact match that jumps to the detail page. Add `/zoeken/` to `check:a11y` and `check:ui` so the interaction is covered by the deterministic checks.
- User research and user-facing alerts are deferred to the backlog (see "Backlog" below) — both are gated on recruiting people this project does not currently reach.

Success: a visitor finds a motion, sees date, source and status, and can go to the official source. The data is dated and sourced and the limitations are visible.

Note: the TK-odata delivers metadata and files, no full-text search; 250 records per request; no First Chamber. The snapshot holds both show-of-hands votes (known per faction) and roll calls (known per member, with a per-faction split). A "no vote found" is not the same as "rejected".

### New entries almost as fast as the API

This is a separate, phased route under the MVP, not a realtime promise:

- OData is the incremental route for 2026: `$filter=Soort eq 'Motie'`, `$orderby=GewijzigdOp desc` and `$top=250`. SyncFeed 2.0 historically was the Atom feed with `<link rel="next">`/`<link rel="resume">`, but it stops around 2021/2022; for 2026 it is not usable.
- Start with an OData bootstrap; after that, OData polling with a watermark or top-250 diff is the incremental route. Only use SyncFeed when an actual feed position has been found, so that no gap arises between snapshot and feed.
- Process idempotently on entity + GUID/version + `tk:bijgewerkt`. Store raw XML before the write; only advance the checkpoint forward if the write succeeded. Deleted entities remain as placeholders and must be explicitly reported as deleted.
- Download `enclosure` files separately and extract the text afterwards. Publish metadata in advance; document extraction/OCR later and label that difference.
- Poll 1–5 minutes (tkconv does 60 seconds), but there is no SLA. Expect minutes end to end, not seconds. Use an always-on worker or queue; Cloudflare Pages is not a good place for heavy ingestion.
- Measure the pipeline heartbeat (`now - last success`) and the source lag (`now - max(updated)`), entries per run, 429/403/5xx, download/OCR errors and repeatability. Alert on dead heartbeat/regression or two consecutive failures; a long source lag in a quiet period is not a problem. The phase-1 poll uses `pollAgeSeconds`, `lagSeconds`, `lagWarning` and `stale`.
- Start with `Zaak`/motions and decisions. Documents and votes come later; first metadata, then links, then text.
- Read the full research in `docs/near-real-time-ingestion.md`, including precedents (OpenTK/tkconv, nl-parliament-warehouse, tweedekamer-monitor) and test cases.

Success for this sub-phase: the phase-1 poll processes a new motion idempotently, only advances the checkpoint after a successful write and loses nothing on a rerun or crash. End-to-end latency to the site is not measured yet and will only be promised after route phase 2 and a pilot; after that, a new motion appearing in the TK source should be visible within the agreed minutes without a manual step.

### Status, execution and cost (24 December 2026)

#### Route phase 1 — done (local prototype)

- `scripts/odata-live-poll.mjs` and `npm run test:odata-live` (6 tests) are in place. Live: 250 items -> 472 entities; first run 472 insert/0/0; second run 0/0/472; watermark `2026-12-22T10:10:07.207+01:00`.
- Proven: idempotent, checkpoint after successful write, older version not overwritten, withdrawn soft-delete with active votes, lag and heartbeat separated, stale heartbeat.
- What this prototype itself does not provide (now owned by phase 2): Cloudflare runtime, D1, publication, end-to-end latency to the site. Limitations of the script itself remain: no hard deletion placeholders, top-250 limit, full fetch ~30s, no lock.

#### Route phase 2 — in progress (Cloudflare pilot, unblocked 25-12-2026)

Shipped on `main` and deployed 23-12-2026:

- Cloudflare Worker `duiding-politiek-ingest` in `apps/politiek/workers/ingest/`, cron every 5 minutes, writing idempotently to D1 (bindings via the `INGEST_D1_DATABASE_ID` repo variable). `GET /status` returns the pipeline-health JSON (watermark, heartbeat, lag, stale).
- D1 database `politiek-ingest` with `migrations/0001_initial.sql` (motions, votes, factions_per_vote, pipeline_state).
- `.github/workflows/cf-ingest-build-deploy.yml` — every 5 min, polls `/status`, compares `watermark` with the committed `PIPELINE_WATERMARK` repo variable, and on change exports a D1 snapshot → rebuilds Astro → deploys. No build if the watermark did not move; concurrency-serialized.
- `.github/workflows/cf-ingest-monitor.yml` — every 15 min, polls `/status`, opens a deduped `pipeline-alert` issue on `stale=true` or on two consecutive errors, and auto-closes on recovery.

Unblocked 25-12-2026:

- Root cause was two problems in a row. (1) D1 enforces a cumulative bind-count ceiling across a `db.batch()` of 250 placeholders — not just 999 per statement — so the 250-row batch upsert always hit it. Fix landed in PR #72: chunk by cumulative binds (`D1_BATCH_BIND_LIMIT = 90`) with a `SizedStatement` type and `chunkByBinds()` helper; `tests/upsert.test.ts` extended with `maxBatchBindParams: 250` that exercises the full 250-row path. (2) There was no workflow that ran `wrangler deploy` for the Worker: `cf-ingest-build-deploy` only polled `/status` and triggered site rebuilds on watermark change. PR #75 added `cf-ingest-worker-deploy.yml` (push under `apps/politiek/workers/ingest/**` + `workflow_dispatch`, runs typecheck → tests → `wrangler deploy --env production`).
- With both in place, the first successful run wrote 455 entries and the pipeline is now healthy: `lastRunEntries=455` → settling into 0-entry quiet runs during the kerstreces (TK is in recess, no new motions since 2026-12-22).

Then D6 proper:

- Pilot the Worker on a preview URL for one week plus a measurement period (five acceptance criteria in `docs/d6-pilot-plan.md`). On success, flip `/actueel/` to the near-real-time path; the daily snapshot stays as fallback.
- Earliest the latency path can be measured end-to-end: ~7 January 2027, when TK resumes and OData starts producing fresh records again.
- Success: a new motion visible without a manual step within the agreed minutes, rerun/crash loses nothing, monitoring/rollback work and costs stay within the free limits.

#### Access — route A (done 23-12-2026)

- Two scoped Cloudflare API tokens created and stored as GitHub repository secrets: `CLOUDFLARE_INGEST_TOKEN` (`duiding-politiek-ingest`: Workers Scripts, D1: Edit; Account Settings: Read) and `CLOUDFLARE_DEPLOY_TOKEN` (`duiding-politiek-pages`: Pages: Edit), plus `CLOUDFLARE_ACCOUNT_ID`. Tokens expire 2027-03-23; values are not in chat, repo or docs.
- Repo variables wired: `INGEST_D1_DATABASE_ID`, `INGEST_WORKER_URL`, `SITE_URL` (plus `PIPELINE_WATERMARK` managed by `cf-ingest-build-deploy`).
- The existing Cloudflare MCP sees the account read-only; D1 writes still return 403, so write work goes through the GitHub workflow.
- If a token leaks: revoke it in Cloudflare and create a new one. No Global API Key.

#### Costs (prices checked 22-12-2026)

- In principle €0 on the free plan: Workers Free 100k requests/day and 10 ms CPU; D1 Free 5M rows read/100k rows written per day and 5 GB; Queues Free 10k operations/day; Pages Free 500 builds per month and free static traffic; GitHub Free private 2,000 Linux minutes per month (then $0.006/min). Domain/OData/tokens: no new costs.
- Only on overshoot: Workers Paid $5 per month (if 10 ms CPU is too little), D1 $1 per million rows written above 100k per day, Queues $0.40 per million operations above free, GitHub $0.006 per minute above 2,000. Therefore: build/deploy only on data changes, not every 5 minutes; monitor usage.
- The limits are shared with the existing account and any other private repos; check usage. Documents/OCR/e-mail come later and may cost; they are not in this pilot.

#### Decisions

- Source: OData incremental; SyncFeed historical/2021-2022.
- Cloudflare Workers/Queues + D1 (R2 optional); GitHub Actions for build/deploy.
- Data-only deploy after deterministic checks; code/feature changes remain human; no auto-merge.
- Metadata first; documents/OCR later.
- Route A with scoped tokens/secrets; no token values in chat.
- Monitoring: heartbeat versus source lag; stale on dead heartbeat/regression.

#### Risks

- 10 ms CPU free may fall short -> $5/month Workers Paid or design/split.
- D1 100k writes per day: only write changes.
- Pages 500 builds per month and GitHub 2,000 minutes: deploy on change; a busy Kamer day can hit the ceiling.
- Top-250 limit: older changes may be picked up later; add date-delta/reconciliation.
- No hard deletions; withdrawn is a flag; reconciliation/alternative source needed.
- No lock in the prototype; production via queue/worker serialization.
- Source has no SLA; retry/backoff, 429/timeout and monitoring.
- Secrets: scoped, 90 days, never in chat/repo; revoke on leak.

#### Next actions

1. ~~User: create two tokens, add three GitHub Secrets and say "tokens ready" (without values).~~ Done 23-12-2026.
2. ~~Route phase 2 Worker/queue/D1 schema and GitHub Actions workflow (ingest, change-detection, build/deploy only on change, monitoring) as a PR.~~ Shipped — D1..D5 are on `main` and deployed.
3. ~~Unblock the pilot: chunk the D1 upsert in `apps/politiek/workers/ingest/src/upsert.ts` so `/status` leaves `stale=true`, and close [issue #57](https://github.com/julianaijal/duiding.tech/issues/57).~~ Done 25-12-2026 via PR #72 (chunking) + PR #75 (Worker-deploy workflow). First successful ingest wrote 455 entries; issue #57 auto-closed.
4. Pilot (D6): preview-URL run per `docs/d6-pilot-plan.md`, measurement starts when TK resumes (~7 January 2027). Compare with the daily snapshot; then decide on the `/actueel/` switch.
5. Usability/validation: run the existing tests; publication only when that is the agreement.

## Phase 2 — Deeper layer (after the MVP)

- Timeline per motion where the data supports it: submitted, amendment, debate, vote, possibly follow-up order.
- Versions and amendments, plus what was approved/rejected, with source.
- Full-text search in documents and reports (OCR where needed), with snippets.
- Success: the user sees what happened, not just "submitted".

This phase depends on reliable version and decision data. Those are not always unambiguous in the API; first work out the data quality and the semantics of "withdrawn" and "mistake".

## Phase 3 — Cross-source context (new, December 2026)

Agent-swarm research (three parallel runs, see commit history for the PR) surfaced eight public Dutch data sources that join cleanly to TK moties and would surface insights that today only exist by hand-correlating multiple sites. This phase adds them *as context under a TK motion*, not as separate sections — the TK-motion page remains the unit of narrative; everything else is sidebars, bands and cross-links.

### Scope decision (26-12-2026, revised same day)

- **Broader surface** (user decision): Phase 3 expands the scope from "TK-moties" to "politieke besluitvorming in NL". This changes what the site is *about*, so the tagline and hero copy will need a follow-up PR in Phase 3.A.
- **Hybrid information architecture** (revised 26-12-2026 after a second pass): cross-source data gets **both** a canonical own page **and** a context-sidebar on the relevant TK-motie(s). One source of truth per data file; the sidebar is a view on the same data and links to the canonical URL. Rationale:
  - Canonical URLs let a reader land on `/verkiezing/2025/`, `/wet/stb-2026-123/` or `/gemeente/nijmegen/` directly — SEO wins, Pagefind picks it up, cross-linking has a target.
  - Sidebars on motion pages keep the TK-motie the primary narrative and add the cross-source context inline.
  - No duplicate maintenance: both views read the same JSON data file.
- **No separate app**: everything stays inside politiek.duiding.tech; a second subject per the old Phase 3 moves to Phase 4.
- **"We build because we can"** (user decision): this phase does NOT gate on user research. The Backlog gates for user research + alerts + email stay in place for *other* work; this phase runs on engineering-risk gates only.

### The eight sources

| # | Source | Access | Licence | Effort | Unique join with TK moties |
|---|---|---|---|---|---|
| 1 | KOOP SRU — Staatsblad + EK Handelingen | SRU/XML, public | CC0 | M | Motie → wetsvoorstel → publicatie → inwerkingtreding; EK-afwikkeling |
| 2 | CBS StatLine (OData, SDMX-migratie loopt) | OData v4 | CC-BY | S | Motie-thema → gemeten reality per regio |
| 3 | PDOK + CBS regio-polygons | WFS/static GeoJSON | public | S | Choropleth-ruggengraat (alleen zinvol met #2 of #7) |
| 4 | Kiesraad (TK/EK/EU/PS/GR uitslagen) | ZIP/EML XML, CC0 | public | M | Zetels bij verkiezing vs. motie-activiteit per fractie |
| 5 | Manifesto Project (MARPOR) | REST/bulk, account | onderzoek | L | Fractie-manifest-categorieën vs. ingediende moties |
| 6 | Open Raadsinformatie | REST/JSON | public | M | TK-motie thema ↔ gelijktijdige gemeenteraad-moties |
| 7 | RIVM data.rivm.nl + statline.rivm.nl | OData/ATOM/bulk | public | M | Gezondheids/milieu-indicator per regio bij een stem |
| 8 | Rechtspraak.nl + LiDO | REST/ATOM | public-domain | L | ECLI-tokens uit motie-fulltext → uitspraak |

### Three waves

Each wave item is spelled out as *canonical page + context-sidebar* per the hybrid IA. Status updated after 26-12-2026 revision.

**Wave 3.A — Ship nu (no gate, no new pipeline infra)**

Small additions on top of the existing TK snapshot. Each is a standalone PR, each works off data that is already open and CC0, no auth needed. None introduce a new background pipeline — the data is pulled at build time.

- A1. **Staatsblad lifecycle** (bron #1).
  - **Canonical**: `/wet/<stb-id>/` — one page per wet in Staatsblad, listing the moties that led up to it and the publicatiedatum/inwerkingtreding.
  - **Sidebar**: on each motie-detailpagina, a lifecycle band "Deze motie werd wet X, van kracht sinds Y" linking to `/wet/<stb-id>/`.
  - Status: **join unblocked 26-12-2026 (same-day correction); ship-decision deferred to ~2027-01-19 (post-recess measurement).** The earlier defer was based on testing the wrong SRU index (`w.dossiernummer`, which is the own-dossier field on Kamerstuk records). Deep-research across four independent agents + five open-source projects (openkamer, parl-monitor, parlhist, regelrecht, LexScope) converges on **`w.behandeldDossier`** as the correct join field on Staatsblad records, live-verified for dossiers 36067 (Wet toekomst pensioenen → `stb-2023-216`) and 35526 (Covid-19 maatregelen). Full findings in `docs/research/2026-12-26-dossier-wet-join-publieke-bronnen.md`; spike correction in §6 of `docs/research/2026-12-26-wet-join-density.md`. **However**, a 26-12-2026 coverage check on the live snapshot found only 1 of 17 unique dossiers has a Stb-Wet publication — that result is recess-biased because the "top-250 recently-changed" window during TK-reces (18-12 to ~12-1) is dominated by in-flight dossiers filed just before reces. Re-measure on ~2027-01-19 (one week after reces ends); decision rule is in `project_a1_recess_review.md` (≥5 dossiers → ship smalle A1).
- A2. **Mandate** (bron #4).
  - **Canonical**: `/verkiezing/2025/` — the full TK 2025 zetelverdeling with source attribution. **Shipped 26-12-2026 as PR #92.**
  - **Sidebar**: Mandaat-balk on each fractie-pagina. **Shipped 26-12-2026 as PR #90** — current zetels vs. 2025 election, with afsplitsingen narrative for PVV/Markuszower and BBB/Keijzer.
  - Status: **shipped.**
- A3. **ECLI-links uit motie-fulltext** (bron #8).
  - Status: **skipped in this wave.** A regex against the 245 extracted motion PDFs found zero ECLI tokens — motions reference jurisprudentie in prose, not codes. Revisit if an older/broader snapshot shows density.
- A4. **Kamerstukdossier context** (added mid-wave 26-12-2026, bron: TK OData expand — no new source).
  - **Canonical**: `/dossier/<slug>/` — 30 pages, one per Kamerstukdossier represented in the snapshot, each listing the motions that share it and linking to the full timeline on `zoek.officielebekendmakingen.nl/dossier/<nummer>`.
  - **Sidebar**: "Hoort bij Dossier X: <titel>" context band on every motion detail page, linking to the dossier canonical page.
  - **Shipped 26-12-2026 as PR #105.** Spike confirmed 100% motion coverage; on the current 3000-motion snapshot that is 141 unique dossier nummers across 178 dossier titels; top dossier (Justitie-begroting #37020) covers 41+ motions.
  - Rationale: this surfaces the legislative container every motion otherwise hides — a reader can see which other motions in the snapshot push on the same package. No new pipeline; the field comes from an existing OData `$expand`.

Trigger to start: none — ready now.

**Wave 3.A' — Snapshot-only enrichments (opportunistic, no new source)**

Small canonical pages or detail-page bands that derive entirely from the existing 3000-moties snapshot. No new fetcher, no new pipeline, no post-recess dependency. Each is independently shippable; they are listed here so the "what else can we do without the A1 wait?" question has a parking lot.

- **A5. Kabinet-vs-Kamer-landing** — `/kabinetsadvies/` canonical derived from `kabinetsappreciatie` × stemmings-uitkomst. Highlights "Ontraden maar aangenomen" (5 moties in current snapshot) and "Oordeel Kamer maar verworpen" (2). **Shipped 2026-12-26.**
- **A6. Krapste-uitslag canonical** — `/uitslag/krap/` ranking every direct stemming in the snapshot by absolute zetelmarge voor−tegen. Home's "krapste stemming"-regel links through to the full ranglijst. Pure derivation from the snapshot. **Shipped 2026-12-28.**
- **A7. Detail-page cross-refs** — on each `/moties/<nummer>/`, three small bands: "Andere moties bij dit debat", "Andere moties met dezelfde kabinetsappreciatie-uitkomst-combinatie", and optionally "Andere moties van dezelfde submitter". **Shipped 2026-12-30.** The debat-band existed since PR #79 (25-12-2026). The combo- and submitter-bands landed via PR #143.
- **A8. Open-data export** — `/data/moties-recent.json` + `.csv` download endpoints for the current snapshot, announced in `llms.txt` and from `/privacy/`. **Shipped 2026-12-30 as PR #152.**
- **A9. Kabinetsperiode as cross-cutting filter** — every list and aggregate view (`/overzicht/`, `/fractie/<slug>/`, any future comparison) gains a kabinetsperiode selector (Jetten I, Schoof I, Rutte IV, …). Infrastructure for A10/A11; needs a small static mapping table of cabinet start/end dates. Status: **deferred.** Research spike `docs/research/2026-12-31-a9-kabinetsperiode-filter.md` (31-12-2026) measured zero cabinet transitions in the current 3000-motion window: the full 17-06-2026 to 17-12-2026 span sits under kabinet-Jetten I (sworn in 23-02-2026). Build A9 the moment the snapshot widens past a cabinet-fall date, OR a reader asks for a cross-cabinet comparison the current window does not contain, OR kabinet-Jetten I falls during the window.
- **A10. Party-vs-party agreement matrix** — an N×N grid (17 fracties in the current snapshot) where each cell shows the share of direct votes where two parties voted the same, with drill-through to the motions where they split. Pure derivation from the existing vote data. Status: **potential, pending research into added value — does a snapshot of 2629 direct-vote decisions produce a stable enough matrix to be worth publishing, or is noise dominating signal at this sample size?**
- **A11. Coalition alignment per fractie** — per fractie, "voted with the coalition majority" percentage over the snapshot, with with/against counts drilling down to motion lists. Needs an explicit coalition definition per period (cabinet metadata from A9). Status: **potential, pending research into added value — the kabinetsadvies-combo cross-ref already shows this at motion level; a tabular aggregate may or may not add insight that readers can act on.**
- **A12. Controversy score per motion** — a 0-100 score derived from the existing vote data: closeness to 50/50 + coalition split + unexpected cross-bloc alliance. Ranks the snapshot, filterable by period, powers a potential home-page band. Status: **potential, pending research into added value — the component weights are a product decision; a weak formula produces a bland ranking. Needs a short investigation of what the top-20 looks like against two or three candidate formulas before committing.**
- **A13. Methodology page** — a canonical `/methodologie/` page documenting the counting rules (hoofdelijk vs fractie, which stuktypes count, what `kabinetsadvies-combo` means in practice, how Staatsblad-matching works). Pure docs, no data. Status: **potential, pending research into added value — the rules are currently implicit in scripts; writing them down is useful but low urgency compared to A9-A12. Candidate for "queue goes thin" triage.**

Trigger to start: capacity, with a research spike first per item above. Pick one between larger pieces if the queue goes thin.

**Wave 3.B — Daarna (needs D6 pilot green)**

Two larger features. Each introduces a real background ingest pipeline alongside the TK Worker, so monitoring and quota-ceilings need a second look.

- B1. **Lokale weerklank** (bron #6).
  - **Canonical**: `/gemeente/<slug>/` — one page per gemeente with Open Raadsinformatie coverage, listing that gemeente's recent moties/besluiten.
  - **Sidebar**: on each TK-motie, "Lokaal ook" band linking to ~5 relevant gemeenteraad-moties and the per-gemeente canonical page.
- B2. **Kaart + CBS-indicator** (bronnen #2 + #3).
  - **Canonical**: `/indicator/<slug>/` — one page per CBS indicator we use, with choropleth, time series and source note.
  - **Sidebar**: on each motie-detailpagina (where a topical match exists), a `<Choropleth>` band and a link to `/indicator/<slug>/`.

Trigger to start: the D6 pilot must have produced at least one measured end-to-end latency figure (gate currently at ~7 January 2027 when TK resumes). Reason: stacking two more pipelines on an unmeasured near-real-time path multiplies the monitoring surface. Not a user-research gate — a pipeline-stability gate.

**Wave 3.C — Later or never**

- C1. **Belofte-check** — Manifesto Project (bron #5).
  - **Canonical**: `/partij/<slug>/` extending the existing `/fractie/<slug>/` with a manifest-categorie breakdown.
  - **Sidebar**: on each motie-detailpagina a one-liner "Past bij programma D66 cat. 503 (sociale rechtvaardigheid)" linking to the partij-page.
  - Trigger: Wave 3.B is shipped and the Manifesto Project account is active.
- C2. **RIVM/KNMI topic-specific context** (bron #7). Narrow applicability; only ~15% of moties are in-domain. Trigger: 3.B is in use and a specific policy topic surfaces as a request.
- C3. **EK structured vote outcomes** (bron #1 beyond identifier). EK Handelingen have no `Stemming` entity; vote outcomes are prose. Parsing is bewerkelijk. Trigger: user asks for EK vote-level detail, not just "wet treated by EK on date X".

### Scaling implications

Current pipeline count: 1 (TK OData → Worker → D1 → site). After Wave 3.B that becomes 3. Beyond that: 5+. Above 3 pipelines the monitoring design starts to matter — a single `pipeline-alert` issue per source is fine, but the `cf-ingest-monitor` workflow's single `stale` check needs to become per-source. Add this to the Scaling thresholds table as a new row before shipping Wave 3.B.

### Explicitly out of scope for Phase 3

- A second subject (gezondheid? energie? education?) — moves to Phase 4.
- Alerts/email based on cross-source triggers — stays in Backlog with the existing user-research gate.
- Realtime cross-source correlation — all cross-source data is snapshot-at-build-time until a motie-pagina needs it.

## Phase 4 — A second subject (expansion, after Phase 3)

- A second subject with its own sources; reuse of design and, where sensible, data packages.
- Possibly own brand or domain if the public asks for it.
- Success: second app standalone, with its own sources and maintenance.

## Next steps (tentative order)

1. **SyncFeed pilot.** The client, checkpoint and logging exist; `npm run test:syncfeed` is green (12 tests). Live check shows a feed ending around 2021/2022, so no "new changes" for 2026; OData is on the other hand current (latest motion `2026Z27442`, 2026-12-18T09:37). Monitoring is implemented: a daily GitHub Actions run bootstraps/merges/syncs and `check:odata-sync` checks freshness, counts, checksum and database; the manifest and the database are uploaded as an artifact. Publication of "new motions" is implemented: `/actueel/` has a switch to the 250 most recently changed motions (date, source, last extraction), and the daily refresh fetches and checks both snapshots. Only usability tests remain; categories/filters on the SyncFeed feed have been checked and end around 2021/2022. Still test a feed with exactly 250 and without `next`, a `resume` without `next`, and a feed that fails halfway — those tests are now in place (12/12).
1b. **OData live-poll (phase 1 prototype → phase 2 Worker).** `scripts/odata-live-poll.mjs` + `npm run test:odata-live` (6 tests) remain as reference prototype (last live run 2026-12-22, 250/472, rerun 0/0/472). The scheduled poll now runs in the Cloudflare Worker, deployed 23-12-2026 with D1, `/status`, `cf-ingest-build-deploy` and `cf-ingest-monitor` on `main`. ~~Blocked: D1 batch-size bug (issue #57) — see §"Status, execution and cost" above.~~ **Unblocked 25-12-2026** via PR #72 + PR #75; issue #57 closed 2026-12-24. R2 remains deferred.
2. **Data.** The daily refresh PR works; keep `check:data` and `check:docs` green, read the summary and merge deliberately. Then optionally add a separate source-version check if the refresh often runs.
3. **Phase 3 Wave A — Cross-source context.** Hybrid approach (canonical pages + context sidebars):
   - A1. Staatsblad lifecycle — **join unblocked 26-12-2026 (same-day correction); ship-decision deferred to ~2027-01-19.** Join field `w.behandeldDossier` on Staatsblad records is live-verified. The 26-12-2026 coverage check on the current snapshot showed only 1 of 17 dossiers with a Stb-Wet publication, but that is recess-biased (top-250 window during 18-12 → 12-1 reces is dominated by in-flight dossiers). Re-measure on ~2027-01-19 on a post-recess snapshot and decide ship-or-defer then; see `project_a1_recess_review.md`, `docs/research/2026-12-26-dossier-wet-join-publieke-bronnen.md` and §7 of `docs/research/2026-12-26-wet-join-density.md`.
   - A2. Mandate — sidebar on fractie-pagina (PR #90) + `/verkiezing/2025/` canonical (PR #92). **Shipped 26-12-2026.**
   - A3. ECLI-links — skipped (regex found 0 hits in current fulltext).
   - A4. Dossier-context — `/dossier/<slug>/` canonical + "Hoort bij Dossier X" band (PR #105). **Shipped 26-12-2026.**
   - Wave 3.A status: 2 shipped (A2, A4), 1 skipped (A3), 1 awaiting post-recess measurement (A1).
4. **Scope-copy rewrite.** Tagline, hero copy, `/privacy/`, `llms.txt` and `/about`-equivalents need a pass once Wave 3.A canonical pages exist: the site is now "politieke besluitvorming in NL", not "TK-moties". Navigation also grows (`Verkiezingen`, `Wetten`, `Gemeenten` as new top-level items).
5. **Deeper layer.** Pagefind is live at `/zoeken/` and motion full-text is indexed. Legal review of `/privacy/` remains open. Sitemap/robots and structured data are in place. Detail pages can still be simplified where the data warrants it.
6. **Domain migration to politiekeduiding.nl** (phases 1-6 shipped 30-12-2026, phase 7 deferred — see DEC-007).
   - **Phase 1 — CF zone added** (done 30-12-2026). `politiekeduiding.nl` added as new Cloudflare zone on the existing account. CF scanned 6 TransIP-default DNS records (A/AAAA to parking IP, CNAME www, MX/SPF/DMARC placeholders) and imported them. Assigned nameservers: `alice.ns.cloudflare.com`, `konnor.ns.cloudflare.com`.
   - **Phase 2 — TransIP NS change submitted** (done 30-12-2026). TransIP-instellingen toggled off; both CF nameservers set as primary + secondary; empty extras cleared. TransIP confirms "~1 uur tot doorvoer bij het .NL register".
   - **Phase 3 — Add as CF Pages custom domain** (done 30-12-2026). `politiekeduiding.nl` and `www.politiekeduiding.nl` added as additional custom domains on `politiek-duiding`; both Active, SSL issued. `politiek.duiding.tech` kept as custom domain through the 301 transition.
   - **Phase 4 — Code PR for canonical switch** (done 30-12-2026, PR #138). `site:` in `astro.config.mjs`, 17 Astro pages, `sitemap.xml.ts`, `Footer.astro`, `og-template.mjs`, `moties/[nummer]/og.svg.ts`, `public/robots.txt`, `functions/_middleware.js` `CANONICAL_ORIGIN`, `scripts/check-links.mjs`, `scripts/check-deploy.mjs`, `scripts/check-docs-state.mjs`, `apps/politiek/README.md`, and `docs/mission.md`/`agent-ops.md`/`security.md`/`deploy.md` canonical references switched to `politiekeduiding.nl`. `check:deploy` against new URL returned 14 ok / 0 problems.
   - **Phase 5 — 301 `politiek.duiding.tech`** (done 30-12-2026, scope narrowed). CF Single Redirect Rule "Redirect politiek.duiding.tech to politiekeduiding.nl (301)" on zone `duiding.tech`, matches `http.host eq "politiek.duiding.tech"` → `concat("https://politiekeduiding.nl", http.request.uri.path)` with preserve-query-string, placed First. `duiding.tech` apex and `www.duiding.tech` are NOT redirected; the TLD stays as engineering identity. `politieke-duiding.nl` and `politiekeduiding.online` left untouched for the same reason.
   - **Phase 6 — Google Search Console** (done 30-12-2026). New domain property `politiekeduiding.nl` verified via Cloudflare DNS integration (one-time TXT authorization, no persistent Google DNS access). Sitemap `https://politiekeduiding.nl/sitemap.xml` submitted. Change-of-address from `sc-domain:politiek.duiding.tech` → `sc-domain:politiekeduiding.nl` validated (301 ✓, verification ✓) and confirmed. Old property retained for ≥6 months to monitor the 301 transition.
   - **Phase 7 — Rename GitHub repo + CF Pages project** (deferred). See Open decisions below.
7. **Phase 3 Wave B — Lokale weerklank + choropleth.** Open Raadsinformatie bridge + CBS/PDOK kaart. Blocked on the D6 pilot producing at least one measured end-to-end latency figure (~7 January 2027). Reason: stacking two more pipelines on an unmeasured near-real-time path multiplies the monitoring surface.
8. **Backlog items (deferred).** User research (usability test with 5–8 people, R1 interviews per `docs/validation-plan-r1-r2.md`) and user-facing alerts/email are in the Backlog section below. Picked up when there is a route to recruit people, not before.

## Dependency upgrades

Weekly Renovate PRs (grouped non-major on a Monday-morning schedule, majors as
their own PR) handle routine bumps. Security advisories bypass the schedule
and open a PR the moment the advisory lands. `site-qa / static` runs
`npm audit --omit=dev` on every PR, so a failed audit blocks merge via branch
protection. Direct fix path when a transitive advisory is stuck in a loop
(audit-fix cycles between vulnerabilities): pin via `overrides` in
`apps/politiek/package.json`, as done on 2026-12-23 for `domutils` to clear
the svgo chain.

Convention: do not run `npm audit fix --force` on main unless the change is
reviewed — it can downgrade a direct dep to resolve a transitive advisory
and introduce worse vulnerabilities (as happened when it pulled Astro back
to 5.15.9 and exposed 11 critical CVEs). Prefer `overrides` or wait for the
Renovate PR.

## Backlog (deferred — needs a trigger before it moves to Next steps)

Items in this section are not scheduled. They move to "Next steps" only when the trigger named with each item fires. Until then, no work is done on them; agents are told not to self-schedule them.

- **User research** — usability test with 5–8 people on `/`, `/overzicht/` and `/actueel/` per `docs/usability-test.md`, and the 2-person retest per `docs/usability-retest-2.md`. Protocol and results from the n=1 self-test are in `docs/usability-results-self.md`.
  - **Trigger**: a concrete recruitment path (five real people reachable for a 30-minute task) is in place.
  - **Why deferred**: this project currently has no channel to recruit end-users; running a swarm of feature PRs without their input is still more useful than guessing at what research would say.
- **R1/R2 validation interviews** — organization interviews per `docs/validation-plan-r1-r2.md`, mixed between organizations with 2–4 negative/non-adopter cases.
  - **Trigger**: a budget line and a recruiter (self or paid), with 5–8 named organizations lined up.
  - **Why deferred**: same reason as user research — no route to recruit yet.
- **User-facing alerts / email digest** — subscribe to curated topics or user search queries; digest daily or weekly over e-mail via a transactional provider; subscribe/unsubscribe via an edge function; subscribers in a small database.
  - **Trigger**: R1/R2 interviews surface a specific alert the research says 5+ people would actually use, AND a concierge pilot runs successfully with that group first.
  - **Why deferred**: alerts without validation are a firehose nobody wants. Also: once e-mail is involved, the legal/privacy baseline needs a review the current site doesn't have.
  - **Note**: internal pipeline alerts (the Worker's `/status` heartbeat, the monitor workflow, the deduped `pipeline-alert` issues) are a separate thing and stay live.
- ~~**A1 Staatsblad-lifecycle**~~ — **removed from Backlog same day (26-12-2026).** The three defer-gates were satisfied by the deep-research follow-up before any work started. Smalle A1 is back in Wave 3.A with status "join unblocked, ship-decision pending post-recess measurement ~2027-01-19"; see the §A1 entry under Wave 3.A above and `project_a1_recess_review.md` for the remeasure script and decision rule.
- **A1' broad Staatsblad-lifecycle** — the broader variant of A1: status-timeline per wetsvoorstel-motie (`ingediend → TK → EK → Staatsblad → inwerkingtreding`), separate `/wet/<nr>/` route alongside `/dossier/<slug>/`. Comparable public reference sites render this as a single vertical event stream per dossier (Koninklijke boodschap, Raad van State-advies, commissieverslag, plenair, stemmingen, moties/amendementen, Staatsblad), which reinforces that this view has publishing value — but the defer trigger below still holds because our snapshot does not yet show the status differentiation that makes a timeline informative.
  - **Trigger**: smalle A1 has shipped AND the current snapshot has ≥5 dossiers with *mixed* procedure-statuses (not all "in behandeling"), OR a user asks explicitly for procedure-status that the dossier-sidebar does not cover.
  - **Why deferred**: on today's snapshot, zero dossiers have a status other than "lopend", so there is no data to differentiate a status-timeline. Designing for absent data invents aesthetics instead of serving a reader. Also: overlap with `/dossier/<slug>/` only becomes a real IA problem once the status field actually differentiates — until then, A4 dossier-context covers the container question.
- **PR-process efficiency rethink** — on 30-12-2026 a single day hit 11 open PRs simultaneously (#137 worker-catchup + a sweep of small fixes/features), which exposed several frictions: every merge of a PR invalidates the live/perf/a11y CI on all other open PRs (they go UNSTABLE until rebased), each rebase triggers a full CI loop (~7 min before the speedup PR), the watch-and-merge classifier throttles back-to-back auto-merges so later PRs sit until a human clicks, and a drift between `check-deploy.mjs` and the deployed site cascaded a 5-minute live-check failure onto every PR for an afternoon. Scope of the rethink: bundling ≤5-line fixes into one daily chore PR instead of one each, a trunk-first tactic for pure doc-only changes (no PR, direct push to main when branch protection allows), batched rebase automation, or stricter PR scope rules so the no-auto-edit set (AGENTS.md, workflows) does not spawn its own PR class every time one line changes.
  - **Trigger**: next time a single-day PR count exceeds 5 again, OR a CI-cascade failure (like the `check-deploy.mjs` drift today) blocks ≥3 PRs simultaneously, revisit this and pick one concrete change to pilot for a week.
  - **Why deferred**: a wholesale process overhaul based on one busy day is overfitting. Real signal needs ≥3 observations of the same friction before the fix is worth the thinking.
- **Per-page OG image generator** — build a generator that renders a unique open-graph image per public page (motie, dossier, fractie, verkiezing) with the page title and the site logo (`public/favicon.svg`) baked in. Current state: every page inherits the single static `og-default.svg`, so social-share previews are undifferentiated and the preview card reveals nothing about the specific page. Likely shape: a build-time step that walks the route list, renders SVG with title + logo, rasterizes to PNG under `public/og/<slug>.png`, and references it via a per-page `<meta property="og:image">`; or a CF Pages Function that renders on demand and caches. Scope includes a fallback for pages without a short title (truncate / wrap rules).
  - **Trigger**: a public page gets shared on social (someone complains about the bland preview, OR server logs / Pagefind analytics show meaningful social-referrer traffic), OR a bot or LLM crawler that uses OG images as thumbnail evidence in results starts hitting the site.
  - **Why deferred**: zero evidence today that anyone shares individual motie/dossier URLs; a generator plus per-page meta wiring is real work, not a drop-in. A static default covers the baseline until there is proof of a sharing audience.

## Decisions log

Record of strategic choices made on the project. Each entry has an ID, date, the choice in one sentence, alternatives considered, the reason, the trigger that would reopen it, and a pointer to full reasoning. Newest first. Status marker is one of **COMMITTED** (chosen and in effect), **SUPERSEDED** (replaced by a later DEC) or **DEPRECATED** (abandoned without replacement). This log is retrospective only up to its first entry; earlier choices live in the Phase sections and in git history.

### DEC-008 (01-01-2027): Drop raw_json from D1 schema to stay on Free tier

- **Status**: COMMITTED
- **Decision**: Drop `raw_json` from `motions` and `votes`. Store only the normalized columns the worker and the site actually read.
- **Alternatives considered**: (a) Upgrade to Workers Paid (`$5/mo`), which lifts D1's per-database storage cap. Rejected for now because the "in principe €0" cost target in DEC-006 is still load-bearing, and the raw blob has no reader to justify the recurring spend. (b) Keep `raw_json` but compress it or strip low-value fields. Rejected as a workaround: the blob has zero readers, so any effort spent shaping it is effort on dead weight.
- **Why**: on 01-01-2027 at 41250 motions the D1 database hit `D1_ERROR: Exceeded maximum DB size`, breaking every queue-driven upsertBatch call and stalling both catch-up and delta-ingest writes. The `raw_json` column stored the full OData entity per row as a "just in case" blob but nothing in the worker, the site, or the ingest tests actually reads it. Normalized columns are the real source of truth, and TK OData is the ultimate fallback if a raw record is ever needed.
- **Trigger to reopen**: a concrete reader for the raw OData blob lands (for example, a debugging workflow that needs byte-for-byte replay), OR the D1 Free-tier storage cap changes in a way that makes the space reclamation moot.
- **Reference**: migration `apps/politiek/workers/ingest/migrations/0005_drop_raw_json.sql`, code change in `src/upsert.ts`, `src/transform.ts`, `src/types.ts`. If 0005 itself fails on the over-cap production DB, the operator path is to destroy and recreate the D1 database and re-run catch-up on the new schema.

### DEC-007 (30-12-2026): Canonical domain switch to politiekeduiding.nl

- **Status**: COMMITTED (phases 1-6 shipped 30-12-2026)
- **Decision**: `politiekeduiding.nl` becomes the canonical consumer-facing URL. `duiding.tech` stays as the engineering identity (repo, Cloudflare account, CI, TLD itself). Only `politiek.duiding.tech` 301s to the new canonical. `duiding.tech` apex, `www.duiding.tech`, `politieke-duiding.nl` and `politiekeduiding.online` are deliberately NOT funneled, so the TLD and alternative domains stay free for other engineering or standalone uses.
- **Alternatives considered**: (a) keep the umbrella model on `politiek.duiding.tech`; (b) move to `politieke-duiding.nl` (hyphenated); (c) move to `politiekeduiding.online`.
- **Why**: the site is Dutch political reference content aimed at naslag use, where organic search and link-citation matter most. Exact-match `.nl` is a measurably stronger signal than a `.tech` subdomain for both Google ranking on Dutch queries and for citeerbaarheid in journalism/education. The umbrella brand has no equity to spread across verticals and only one vertical exists. Migration is asymmetrically cheap now (no significant external backlinks yet) and expensive later once naslag-traffic builds. Hyphen and `.online` are weaker type-in and recall than the no-hyphen `.nl`.
- **Trigger to reopen**: a second vertical ships that benefits from a shared umbrella brand, OR real user data shows `.nl` adds no measurable ranking or CTR lift against `.tech` after six months (unlikely but measurable via Search Console).
- **Reference**: migration tracked as phases 1-6 above (zone, NS, Pages custom domain, code PR, 301 flip, Search Console), all shipped 30-12-2026. Phase 7 (repo + CF project rename) deferred. GA4 explicitly deferred pending separate brainstorm on measurement goals vs. existing Cloudflare Web Analytics.

### DEC-006 (29-12-2026, mechanism revised 31-12-2026, self-heal added 01-01-2027, daily-cap phased added 01-01-2027): Worker historical catch-up for D1 bulk-load

- **Status**: COMMITTED. Mechanism revised 31-12-2026 after the reopen trigger fired on the live run. Self-heal watchdog added 01-01-2027 after a second live incident. Phased across days added 01-01-2027 after D1's 100k-row-write-per-day Free-tier cap was hit mid-backfill and blocked both schema migrations and further writes.
- **Decision**: Extend the Worker (`apps/politiek/workers/ingest/`) with a backfill mode that paginates the full TK motion history from OData into D1 one page per invocation, driven by a Cloudflare Queue. `POST /catchup` enqueues the first page message, the queue consumer processes one page and enqueues the next until the source is exhausted. A scheduled watchdog on the existing 5-minute cron re-enqueues from `catchup_next_skip` if no page has been written within the stall threshold (default 10 min), so a dropped queue message cannot silently halt the chain. On a D1 capacity error (storage cap or daily write cap), the consumer acks without retry or enqueue, parking the chain. The watchdog resumes it on the next cron after the cap clears, which for the daily write cap is at midnight UTC. Completion of the full 67k backfill on Free tier thus spans roughly five UTC days at ~14k motions per day. After backfill, the existing 5-minute delta-ingest keeps D1 current without changes.
- **Alternatives considered**: One-off backfill via a local script + `wrangler d1 execute` reading the current snapshot JSON (route A in the finding below). Inline multi-page catchup within a single Worker invocation (initial 29-12-2026 design, retired 31-12-2026). For the stall detection: a Cloudflare Queue dead-letter-queue (rejected as an observability-only tool that still needs an outside nudge to restart the chain).
- **Why**: route A ties D1's contents to the current 3000-motion window. The moment the snapshot grows or Route C's end state asks for all 67 170 motions to have permanent URLs, that backfill has to be re-run and kept in sync. Queue-driven pagination makes D1 the true source of truth, reuses the Worker's existing OData client and upsert code, and gives each page its own subrequest budget so the ceiling that killed the inline version does not reappear. The scheduled watchdog closes the gap the queue cannot: any failure that drops a message between ack and next-enqueue is noticed within the stall threshold and healed without operator action.
- **Trigger to reopen (original)**: Worker runtime limits make 67k pagination infeasible within a single invocation (unlikely at 250/page = ~269 requests, well within Workers' 30s subrequest window if paced). OR: D1 pricing on write-volume makes a full backfill cost-prohibitive, in which case A becomes attractive. **This trigger fired on 31-12-2026**: an inline catchup hit the Workers subrequest ceiling after 2 pages, because each page runs ~44 D1 batches (motions, votes, factions_per_vote under `D1_BATCH_BIND_LIMIT=90`) and 2 pages sum to roughly 88 subrequests, past the free-tier 50-per-invocation cap. **A follow-up trigger fired on 01-01-2027**: the queue-driven run drained to 36500/67170 rows and then sat silent for 12 hours, because the consumer's ack-before-enqueue ordering could drop the chain on any single failed send. Ack order was swapped (next-then-ack, retry on throw) and a scheduled watchdog was added as backstop. **A third trigger fired later the same day**: D1's 100k-row-write-per-day Free-tier cap was exhausted at 41250 of 67170 rows, blocking both further catch-up writes and the pending 0004/0005 schema migrations (`ALTER TABLE` counts against the same daily budget). Queue handler now classifies D1 capacity errors and acks without retry or enqueue, parking the chain until the watchdog's next post-reset cron re-nudges it.
- **Reference findings**: on 29-12-2026 a `wrangler d1 execute` query showed D1 held motions=250, votes=205, faction_rows=3485 against a snapshot of 3000 / 2629 / 44693. On 31-12-2026 the first live catchup dispatch returned HTTP 500 "Too many API requests by single Worker invocation" after writing 500 motions across 2 pages. On 01-01-2027 the second live dispatch silently stalled at `catchup_next_skip=36500` for 12 hours with no error in `/status` and no retry from the queue. Both blocks Route C step 2 (verify D1) and together reshape §"What C still needs".
- **Outstanding operator actions (as of 01-01-2027 evening)**:
  1. **Wait for D1's daily write cap to reset at 00:00 UTC 02-01-2027.** Until then every write against the production D1 database returns "exceeded daily row write limit", including schema migrations.
  2. **Destroy and recreate the production D1 database.** `wrangler d1 delete politiek-ingest --env production` then `wrangler d1 create politiek-ingest`. Reason: the pending 0005 migration rebuilds the `motions` and `votes` tables, which at 41250 rows would blow the next day's quota before any catch-up writes happen. An empty database makes 0005's rebuild a 0-row operation, so all five migrations apply for essentially zero rows out of the daily budget.
  3. **Update references to the new database id.** If Cloudflare returns a new UUID, edit `database_id` in both the default and `[env.production]` blocks of `apps/politiek/workers/ingest/wrangler.toml`, and set the repository variable `INGEST_D1_DATABASE_ID` to the same value.
  4. **Apply all migrations on the empty database.** `wrangler d1 migrations apply politiek-ingest --env production --remote`. This should run 0001 through 0005 in one go.
  5. **Dispatch the catch-up workflow.** `gh workflow run cf-ingest-catchup.yml`. The worker posts a message onto the queue, the consumer starts processing at `skip=0`, and the chain self-paces: roughly ~14k motions per UTC day until the cap pauses it, watchdog resumes on the next post-reset cron. Full 67170-motion backfill lands in ~5 UTC days.

### DEC-005 (29-12-2026): Route C for /moties/<nummer>/ scaling

- **Status**: COMMITTED
- **Decision**: /moties/<nummer>/ becomes D1-backed edge-render in Phase 2+. Snapshot stays as source for /overzicht/, /actueel/, Pagefind and a hot top-N of detail pages (LCP).
- **Alternatives considered**: A (rolling-window prerender, snapshot-in-repo) and B (snapshot as CI artifact, same prerender model).
- **Why**: A loses old permalinks (breaks SEO and the mission as reliable record). B does not lift Cloudflare's 20000-file ceiling, it moves the pain by one step without solving it.
- **Trigger to reopen**: Cloudflare Pages Functions pricing or quota change materially, OR measured SSR latency on real motions exceeds the D6 acceptance target.
- **Full reasoning**: §"Scaling /moties/<nummer>/".
- **Reference PR**: #133.

### DEC-004 (28-12-2026): Snapshot widened to 3000 motions

- **Status**: COMMITTED
- **Decision**: `top=3000` covering roughly the last six months, up from `top=250` (10-day window).
- **Alternatives considered**: (a) targeted fetch per feature (rejected, creates one-off scripts without a shared basis), (c) defer wider window until Phase 2 live (rejected, Phase 2 pilot was green already).
- **Why**: a 10-day window surfaces incidents; patterns like coalition breaks and voting-bloc shifts need months of history.
- **Trigger to reopen**: snapshot grows beyond what Cloudflare Pages can deploy (see Scaling thresholds table). Partially revisited 29-12-2026 in DEC-005 which layered on top rather than superseding.
- **Reference PR**: #128.

### DEC-003 (26-12-2026): A1 join field correction

- **Status**: COMMITTED
- **Decision**: Use `w.behandeldDossier` as the Staatsblad join field, not `w.dossiernummer`.
- **Alternatives considered**: `w.dossiernummer` (the own-dossier field on Kamerstuk records, which is what A1 originally tested against).
- **Why**: deep research across four independent agents and five open-source projects converged on `w.behandeldDossier`, live-verified for dossiers 36067 (Wet toekomst pensioenen → stb-2023-216) and 35526 (Covid-19 maatregelen).
- **Status note**: same-day correction, replaces the earlier "A1 deferred" conclusion that was based on the wrong field. Ship-decision for smalle A1 still pending the post-recess coverage measurement ~2027-01-19.
- **Full reasoning**: `docs/research/2026-12-26-dossier-wet-join-publieke-bronnen.md`, §6 of `docs/research/2026-12-26-wet-join-density.md`.

### DEC-002 (26-12-2026): Phase 3 Wave A hybrid approach

- **Status**: COMMITTED
- **Decision**: Phase 3 adds canonical pages (`/dossier/`, `/verkiezing/`, `/wet/`) + context sidebars on existing motion content, not a full data-model replacement.
- **Alternatives considered**: full replacement (bring every source into D1 and rebuild all pages from the merged model).
- **Why**: hybrid preserves existing pages and ships value per source separately. Full replacement is a multi-month rewrite with no intermediate ship point.
- **Trigger to reopen**: if three or more sources end up duplicating the same core data in sidebars, merge them into a single `/context/<nummer>/` page.

### DEC-001 (23-12-2026): Phase 2 route via Cloudflare Worker + D1

- **Status**: COMMITTED
- **Decision**: Run the near-real-time ingest as a Cloudflare Worker with D1 as persistence, fed by scheduled cron. Build-on-change via a GitHub Actions workflow that polls `/status`.
- **Alternatives considered**: Cloudflare Queues (deferred as unnecessary at current scale), own VPS (rejected, operational overhead), GitHub Actions-only without Worker (rejected, polling interval too long).
- **Why**: Workers + D1 keep the pipeline on Cloudflare's free or low tier and reuse the Pages hosting already in place. Deferring Queues avoids a second control plane until pull-based back-pressure shows it is needed.
- **Trigger to reopen**: ingest cost projection crosses the Workers free-tier ceiling, OR D1 read latency from SSR routes exceeds the D6 acceptance target (this is also the DEC-005 reopen trigger).
- **Full reasoning**: `docs/near-real-time-ingestion.md`.

## Open decisions

- **Repo + Cloudflare Pages project rename to `politiekeduiding`** (planned 30-12-2026). Agreed to run as Phase 7 of the domain migration, AFTER DEC-007 phases 1-6 land and are verified live. Sequence: GitHub repo rename `julianaijal/duiding.tech` → `julianaijal/politiekeduiding` (GitHub redirect handles old URLs temporarily); Cloudflare Pages project rename `politiek-duiding` → `politiekeduiding`, which also moves the pages.dev subdomain. Post-rename follow-ups: `git remote set-url` on local clones, update `LEGACY_HOST` in `apps/politiek/functions/_middleware.js`, update `llms.txt` GitHub repo URL, sweep any workflow/doc references. Supersedes the "`duiding.tech` stays as engineering identity" clause in DEC-007 once executed; a separate DEC will record it when the work starts.
- **Analytics: which tool, if any?** Current state is Cloudflare Web Analytics only (cookieloos, no consent banner needed, per `privacy.astro`). Candidates considered 30-12-2026, decision deferred until after the domain migration lands: (a) stay on CF Web Analytics; (b) **Plausible** (EU-hosted, cookieloos, €9/mo <10k views, no consent banner under NL interpretation); (c) **Umami** / Simple Analytics (same category as Plausible, self-hostable); (d) **PostHog** (EU-cloud available, richer product-analytics / session replay / funnels, free tier ~1M events, but cookie-based so needs consent banner in NL and session replay carries privacy-posture risk on a political-content site); (e) **GA4** with Consent Mode v2 (worst fit — US data processor, NL AP interprets as unlawful without opt-in, weakens privacy promise in `privacy.astro`). To pick: first answer "what do I want to know that CF Web Analytics isn't telling me?", then match tool to that, not the other way around.
- The GitHub workflow runs the Cloudflare deploy; the user adds the scoped tokens as Secrets. Transip DNS only if needed; who runs that?
- Who keeps cost/usage and ops alerts in view, and who decides on overshoot or a failed run?
- Cloudflare Workers/Queues has been chosen (22-12-2026); database D1 (R2 optional), the ops-alert route/owner, the preview hostname and the deploy strategy are still open. Route A with scoped tokens/secrets has been agreed.
- Ingest Worker URL: the `/status` endpoint is on `*.workers.dev` for the pilot (23-12-2026). Move it to a custom route on `ingest.duiding.tech` after the pilot once the switch is justified — own-brand subdomain, decouples from the Cloudflare account subdomain, lets us put the Worker behind Cloudflare Access later if the endpoint grows beyond read-only telemetry. Not blocking; a one-PR change when ready.
- First Chamber, full-text or lifecycle later or now? Recommended: first MVP maturity, then these questions.
- **Snapshot-width strategy for wet-join features — resolved 28-12-2026**: the site snapshot was widened from 250 moties (10-day window) to 3000 moties (six-month window) in PR #128. Option (b) above was chosen over (a) targeted fetch or (c) defer. Rationale: a 10-day window surfaced only incidents, patterns required a wider window. A1 coverage can now be re-measured on the live 3000-wide snapshot; the earlier "7 of 94 dossiers at 2000-wide" number is the closest reference point for what to expect.

## Shipped milestones

Chronological record of PRs and commits that moved the project state, not the full git log. Entries land here when a change is strategically relevant (a feature ships, a block clears, a direction moves). Routine data refreshes and dependency bumps stay in git. Newest first.

### 2026-12-31

- **PR #157 (roadmap sync)**: Wave 3.A' A7 and A8 flipped from "potential" to Shipped. Earlier status was out of sync with the deployed site.
- **PR #158 (A9 defer)**: research spike `docs/research/2026-12-31-a9-kabinetsperiode-filter.md` measured zero cabinet transitions in the current 3000-motion snapshot (kabinet-Jetten I covers 17-06 through 17-12), so a kabinetsperiode selector would be a one-option filter today. A9 formally deferred until the snapshot widens past a cabinet-fall date or a reader asks.
- **PR #159 (catchup workflow)**: `cf-ingest-catchup.yml` added so the Worker's catchup endpoint can be dispatched from the Actions tab.
- **DEC-006 mechanism revised**: the 29-12 inline-catchup design hit the Workers subrequest ceiling on first live dispatch (2 pages, 500 motions in D1, HTTP 500). DEC-006 now runs queue-driven: POST /catchup enqueues one page message, the consumer processes one page per invocation and enqueues the next. Each page gets a fresh subrequest budget, so the ceiling never bites.

### 2026-12-30

- **PR #152 (A8 Open-data export)**: `/data/moties-recent.json` + `.csv` bulk endpoints on the snapshot, announced in `llms.txt` and from `/privacy/`. Wave 3.A' A8 complete.
- **PR #143 (A7 Detail-page cross-refs)**: combo- and submitter-bands landed on every motion detail page, completing Wave 3.A' A7 together with the pre-existing debat-band (PR #79).
- **DEC-007 committed and executed**: canonical domain switch to `politiekeduiding.nl`. Phases 1-6 shipped same day. See Decisions log and Next steps item 6.
- **Domain migration phase 3**: `politiekeduiding.nl` + `www.politiekeduiding.nl` live as CF Pages custom domains on `politiek-duiding`, SSL issued.
- **Domain migration phase 4** (PR #138): canonical URL switched in site, scripts and docs. `check:deploy` against new URL: 14 ok, 0 problems.
- **Domain migration phase 5**: CF Single Redirect rule on zone `duiding.tech` 301s `politiek.duiding.tech` to `https://politiekeduiding.nl${path}${query}`. Scope narrowed to only this subdomain; `duiding.tech` apex, `www.duiding.tech`, `politieke-duiding.nl` and `politiekeduiding.online` are not redirected.
- **Domain migration phase 6**: new GSC domain property `politiekeduiding.nl` verified via CF DNS integration; sitemap submitted; change-of-address from `politiek.duiding.tech` to `politiekeduiding.nl` validated and confirmed.
- **Analytics decision deferred**: GA4 request raised and parked. Brainstorm surfaced that GA4 conflicts with current privacy posture (`privacy.astro` promises cookieloos) and with NL AP interpretation. PostHog added as alternative to analyze later alongside GA4; Plausible/Umami/CF-only also on the shortlist. See Open decisions.
- **Analytics decision deferred**: GA4 request raised and parked. Brainstorm surfaced that GA4 conflicts with current privacy posture (`privacy.astro` promises cookieloos) and with NL AP interpretation. PostHog added as alternative to analyze later alongside GA4; Plausible/Umami/CF-only also on the shortlist. See Open decisions.

### 2026-12-29

- **Finding (D1 undersized for Route C)**: `wrangler d1 execute` against production D1 returned motions=250, votes=205, faction_rows=3485 against a snapshot of 3000 / 2629 / 44693. The Worker ingest window is `GewijzigdOp desc $top=250` so D1 never grew beyond that over 1797 cron runs. Blocks Route C step 2 (verify) and triggers DEC-006 (Worker historical catch-up).
- **Issue #45 closed**: `check:deploy` drift live since 23-12 is resolved. Local build matches live: 16 ok / 0 warning / 0 problem, /overzicht/ carries 3000 unique detail links, sitemap 3390 URLs. The drift cleared because the PR #128 → #133 → #134 chain each triggered a Cloudflare Pages deploy, and the last one brought live and build in sync.
- **PR #134**: Roadmap cleanup. Stale "blocked on issue #57" references marked as resolved. Decisions log and Shipped milestones sections added.
- **PR #133**: Snapshot floor at 3000 items + scaling decision for /moties/<nummer>/. Pins daily refresh at `--top=3000`, adds `check:data` floor, records route C (see DEC-005).
- **PR #132**: Delete head branch after bot auto-merge. Closes a quirk where repo-level `delete_branch_on_merge` fails on bot-enabled auto-merge.
- **PR #131**: Search improvements queued as a Phase 1 still-to-do item in the roadmap.
- **PR #130**: Daily data refresh (silently reverted PR #128's 3000-widening, caught and fixed same day by PR #133 which committed route C).
- **PR #129**: Roadmap text updated to reflect the 3000-motion baseline.

### 2026-12-28

- **PR #128** (commit `0fcca66`): Snapshot widened from 250 to 3000 motions. See DEC-004.
- **Commit `520dd3e`**: `fetch-recent-moties.mjs` paginates for `top>250` via OData `$skip`.
- **Commit `093d45b`**: `check:data` and `check:docs` drop the hardcoded 250-item assumption. Counts now derive from the manifest and snapshot.

### 2026-12-26

- **PR #105**: Dossier-context shipped. `/dossier/<slug>/` canonical page + "Hoort bij Dossier X" band on motion detail pages. Wave 3.A A4 complete.
- **PR #92**: `/verkiezing/2025/` canonical reference page. Wave 3.A A2 (part 2 of 2).
- **PR #90**: Fractie sidebar with Kiesraad mandate data. Wave 3.A A2 (part 1 of 2).
- A1 Staatsblad join field correction landed via research. See DEC-003.
- A3 ECLI-link cross-source skipped (regex found 0 hits across current fulltext).

### 2026-12-25

- **PR #75**: `cf-ingest-worker-deploy.yml` workflow added. The missing Worker-deploy step, the hidden single point of failure since 23-12, is live.
- **PR #72**: Chunked D1 upsert at `D1_BATCH_BIND_LIMIT = 90` binds per batch. Unblocks the Phase 2 pilot. First successful ingest wrote 455 entries.
- Issue #57 closed on recovery.

### 2026-12-23

- Phase 2 shipped on `main`: D1 schema (`0001_initial.sql` with motions, votes, factions_per_vote, pipeline_state), scheduled Worker (`duiding-politiek-ingest`), `GET /status` endpoint, `cf-ingest-build-deploy` workflow, `cf-ingest-monitor` workflow. See DEC-001.

Earlier milestones live in the Current status and Phase sections above; no attempt to backfill them here. Future milestones of strategic weight land in this list.

## Scaling thresholds

The snapshot cap (currently 3000 motions, raised from 250 in PR #128) is a tunable knob in `scripts/fetch-recent-moties.mjs` (`--top=3000`), not a baked-in assumption. The script paginates in batches of 250 (OData's per-request limit) via `$skip`. If the product decision changes the window again, this section is where to look before turning that knob.

### What scales linearly without code changes

- **Dynamic page/sitemap counts.** `scripts/check-docs-state.mjs` derives the expected indexable page count from the snapshot: 8 static routes (`/`, `/actueel/`, `/overzicht/`, `/privacy/`, `/zoeken/`, plus 3 uitslag-landings) + `unique(debateSlug)` + `unique(factionSlug)` + `data.items.length`. Growing the snapshot bumps the expected count automatically.
- **Routes keyed off data.** `src/pages/moties/[nummer].astro`, `moties/[nummer]/og.svg.ts`, `debat/[slug].astro`, `fractie/[slug].astro` and `overzicht/[uitslag].astro` each use `getStaticPaths()` driven by the snapshot. No page list is hardcoded.
- **Sitemap.** `src/pages/sitemap.xml.ts` builds from `data.items`, with per-URL `lastmod` derived from the item's own `gewijzigdOp` capped to `fetchedAt`. 50 000 URLs per sitemap is the sitemaps.org cap; one file is fine up to several thousand motions.
- **Motion counts in UI copy.** `/overzicht/`, `/actueel/`, `/privacy/` and the home page all read `items.length` or `data.count`; no "3000 moties" string is hardcoded.
- **Deploy check.** `scripts/check-deploy.mjs` now reads `snapshot.items.length` for the expected "N moties" assertion.
- **Pagefind index.** Grows roughly linearly with word count. Current 305 pages = 3379 indexed words = 2.4 MB index. 10× = ~24 MB, still fine for the lazy-loaded `/zoeken/` page.

### Thresholds that need a design decision before crossing

| Lever | Comfortable at | Needs rework beyond | What to change |
|---|---|---|---|
| Motion detail pages | 3 000 | ~5 000 | Astro build time starts to bite; move to on-demand SSR on Cloudflare or split builds. |
| Debate landings | 30 | ~500 | `topDebates` on the home page (currently 10) becomes meaningless; add pagination or a `/debat/` index. |
| Fractie archives | 17 | 17+ (party realignments only) | Not expected to grow; split by period when a fractie changes seat count significantly. |
| Pagefind index | 2.4 MB | ~20 MB download | Split by section (motions / debates / fracties), each a separate Pagefind site. |
| OG SVG cards | 3 000 | ~5 000 | Switch from per-page SVG endpoints to a shared Worker that renders on demand. |
| D1 ingest batch | 250-row batches | 999 cumulative binds per `db.batch()` | Already chunked at 90 binds per batch; stays safe at any snapshot size. |
| OData poll window | top-250 | top-N, with reconciliation | The Worker polls `$top=250` and advances on `gewijzigdOp`. A quiet period is fine; a busy day that generates >250 changes in 5 minutes would miss some. Add a date-delta reconciliation pass before relying on live latency. |
| Cloudflare Pages build | 500 builds / month (free) | >16 / day sustained | The current pipeline builds only on watermark change, so a quiet Kamer day costs 0 builds and a busy day costs ~15. |
| External data pipelines (Phase 3) | 1 (TK OData only) | 3+ background pipelines running simultaneously | The current `cf-ingest-monitor` tracks one source's `stale` status. Phase 3 Wave B adds Open Raadsinformatie + CBS + PDOK. Before the second pipeline ships, make the monitor per-source so a stale ORI doesn't shout about TK and vice versa. |

### Scaling `/moties/<nummer>/`: options weighed, 29 December 2026

Thinking-in-public. The snapshot grew from 250 to 3000 in PR #128 (0fcca66) and the roadmap now talks about a six-month window. That is a tactical knob, not a direction. The direction decision below, taken 29-12-2026, is what the knob is temporary for.

**Problem.** The TK OData source carries ~67 170 motions. The current site prerenders `/moties/<nummer>/` per item from a JSON snapshot that lives in the repo. Three limits bind as the snapshot grows:

- Cloudflare Pages rejects deploys above 20 000 files. Each motion generates a detail page plus an OG SVG, plus derived debate/dossier/fractie pages. The ceiling is reached around 6 500 motions.
- A JSON of 250 motions is 1.5 MB (48 000 lines). 3000 motions is ~18 MB (~586 000 lines). 10 000 motions is ~65 MB. At that size the daily refresh commit is unreviewable and clone time rises.
- Astro build time grows linearly with route count. Noticeable at 3 000, painful beyond ~5 000.

**Three routes considered.**

| Route | What it is | Pros | Cons |
|---|---|---|---|
| **A. Rolling window, snapshot-in-repo** | Keep the last N months, let older motions fall off the site | Simplest. Current state. | Older `/moties/<nummer>/` disappears, breaking inbound links and SEO stability. Undermines the mission of being a reliable record. |
| **B. Snapshot as CI artifact, not in git** | Same prerender model, data lives in R2 or a build artifact | Keeps the repo small. Allows a slightly larger window. | Does not lift the Cloudflare 20 000-file ceiling. Trades repo pain for extra plumbing, keeps the same structural cap. |
| **C. D1-backed edge-render for `/moties/<nummer>/`** | Detail pages stop being prerendered. They are rendered on request by a Cloudflare Pages Function that queries D1. Static prerender stays for `/overzicht/`, `/actueel/`, `/fractie/`, `/verkiezing/` and a hot top-N of detail pages | Scales to the full 67 170 and beyond. Every motion keeps a permanent URL. SEO stays stable. Reuses the Phase 2 Worker + D1 infrastructure that is already deployed on `main`. | Adds an edge-query latency (~100-300 ms) on cold motion visits. Requires Phase 2 to be finished (issue #57 D1 batch-size and the `/moties/[nummer]/` SSR switch). |

**Chosen direction: C.** Reason: a reliable news source whose archive quietly shrinks is not an archive. A undermines the mission. B is a half-step that does not lift the real ceiling, only delays hitting it. C aligns with the Phase 2 infrastructure (D1 schema, Worker, `/status`, `cf-ingest-build-deploy`, `cf-ingest-monitor`) that is already live but dormant for publication. The unit of work left for C is bounded: resolve issue #57, add a Pages Function at `/moties/[nummer]/` that queries D1, keep the top-N recent motions prerendered for LCP, update the sitemap generator to read from D1 instead of the snapshot.

**Permanent-URL commitment.** Every `/moties/<nummer>/` that has been live stays reachable. If a motion falls out of the snapshot before D1-backed rendering is live, the fallback is a 301 to `/overzicht/?filter=…`, never a 404. This is a product guarantee, not a nice-to-have.

**Interim measures (this PR).** Until C is implemented, the snapshot stays at the six-month window:

- `.github/workflows/data-refresh.yml` passes `--top=3000` so the nightly refresh does not silently shrink back to the script's 250 default.
- `apps/politiek/scripts/check-data.mjs` enforces a 3000-item floor. If the snapshot ever drops below 3000, CI fails with a message pointing back to this section. Lowering the floor is a conscious act that requires editing both the check and this roadmap entry.

**What C still needs (not in this PR).** Rough sequence, each is its own change. History notes are in place so earlier framings stay visible after corrections.

1. ~~Fix issue #57 (D1 batch-size bug blocking ingest).~~ **Already resolved 24-12-2026** via PR #72 (chunked D1 upsert) + PR #75 (Worker-deploy workflow). The section as originally merged wrongly claimed this was still open, see docs cleanup 29-12-2026.
2. ~~Verify D1 holds the current snapshot's 2629 decisions + 44 693 fractie rows after a clean ingest.~~ **Verify failed 29-12-2026**: D1 held only motions=250, votes=205, faction_rows=3485 against the snapshot's 3000 / 2629 / 44693. Root cause: the Worker ingest window is `$orderby=GewijzigdOp desc&$top=250`, which never grows beyond the top-250 most-recently-changed. Verify step now follows step 2b.
3. **Worker historical catch-up (new, DEC-006)**: extend the Worker with a `workflow_dispatch`-triggered backfill mode that paginates the full TK motion history from OData into D1. Then verify row counts.
4. Convert `apps/politiek/src/pages/moties/[nummer].astro` to hybrid: `getStaticPaths` limited to the top-N most recently changed motions, `export const prerender = false` for the rest, with a Pages Function that queries D1 on cache miss.
5. Rebuild the sitemap from D1 instead of the snapshot, so it reflects all motions, not just the 3000 most recent.
6. Add `check:detail-d1` that smoke-tests one SSR motion detail page against D1 at build time.
7. Document the rollout on the live domain (feature flag, canary, rollback plan).

After step 3, the snapshot's role shifts: it keeps `/overzicht/` fast and lets Pagefind index the recent window, but it is no longer the source of truth for individual motions.

**When to revisit this choice.** If Cloudflare Pages Functions pricing or quotas change materially, or if on-demand render latency measured on real motions exceeds the acceptance target in `docs/d6-pilot-plan.md`, the decision reopens. Until then, treat C as the committed direction.

### Hidden single points of failure already removed

- **Worker deploy** was invisible until 25-12 (merged PRs reached `main` but not the running Worker). Fixed by PR #75; every change under `apps/politiek/workers/ingest/**` now auto-deploys.
- **Hardcoded page counts** in `check:docs` were a per-PR trip wire. Removed 25-12 — counts derive from the snapshot.
- **Snapshot-size coupling in UI copy** was per-PR too. Removed — `${items.length}` everywhere.

## What this roadmap does not prove

This is a build and validation plan, not market validation. No users have been interviewed, there is no paid pilot and there are no retention or conversion figures. The 3000 motions (last six months) are a snapshot, not a complete case-file system. The SyncFeed pilot is a design and test plan; the OData phase-1 poll is a local prototype without measured end-to-end latency to the site. Route phase 2 is deployed and the ingest path is now green end-to-end (Worker → D1 → export → site rebuild), but the latency promise is still unmeasured: TK is in recess so no fresh motions have moved through the pipeline since recovery. End-to-end latency measurement starts when TK resumes (~7 January 2027). The cost estimate is based on published prices on 22-12-2026; actual usage and invoicing may differ.