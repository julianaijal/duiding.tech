# Roadmap for duiding.tech

Goal: reliable public tools about political and societal issues, starting with Tweede Kamer motions.

Current phase: 1 — political MVP (in progress). The foundation is largely done; the MVP has a working data page but is not yet a product.

## Current status — 23 December 2026

What is live on the site (unchanged since 22 December):

- Cloudflare Pages project `politiek-duiding`; canonical URL
  `https://politiek.duiding.tech` (HTTP 200). `politiek-duiding.pages.dev`
  redirects 301 to the custom domain.
- `/` orients a visitor; `/overzicht/` has filters + vote dialog;
  `/actueel/` has two lists (most started, most recently changed);
  `/moties/[nummer]/` for the 250 most started; `/privacy/` explains
  no accounts/no tracking.
- Snapshot: 250 motions from 18 December 2026, 67 170 in the source.
  227 with one direct vote decision, 23 without, 3 859 faction rows.

Deterministic checks all green on this date: `npm run build`,
`check:data`, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`,
`check:docs`. Thresholds and markers unchanged from 22-12.

What landed on 23 December (platform, not site content):

- **Phase 2 ingest D4 and D5** merged. `cf-ingest-build-deploy.yml` polls
  the Worker's `/status` every 5 min, exports D1 and deploys to
  `ingest-preview` on change; `cf-ingest-monitor.yml` polls every 15 min
  and opens/closes a `pipeline-alert` issue on stale heartbeat. Both
  dormant until `INGEST_WORKER_URL` + `INGEST_D1_DATABASE_ID` repo
  variables are set (requires `wrangler d1 create` + `wrangler deploy`).
- **Post-deploy check workflow**: waits for the Cloudflare Pages status
  on each push to main, runs `check:deploy`, opens a `deploy-fail` issue
  on regression. Closes the gap between AGENTS.md mandating `check:deploy`
  and it depending on memory.
- **Data-refresh auto-merge**: data-only PRs that stay strictly within the
  twelve-path allowlist auto-merge after green CI. Scope-mix opens the PR
  for a human instead.
- **Branch protection on main**: required `review` + `static` + `a11y`;
  no admin bypass. First PR blocked by this was the GHSA domutils chain
  (fixed via `overrides` in `apps/politiek/package.json`).
- **CodeRabbit + Renovate** GitHub Apps installed. CodeRabbit posts an
  inline LLM-authored review on each PR; Renovate opens weekly grouped
  dependency PRs + out-of-schedule PRs on vulnerability alerts.
  Config in `.coderabbit.yaml` and `.github/renovate.json`.
- **README auto-sync**: `<!-- counts:start --> ... <!-- counts:end -->`
  block in both READMEs, rendered by `update-data-counts.mjs` and
  verified by `check:docs`.
- **check:ui CDP race fix**: the `#clear` button click runs synchronously
  via `page.evaluate` so new Chromium snapshots don't keep breaking
  Puppeteer tests.
- **PR template + risk labels** landed (PR #48): every PR carries a
  risk-tier (`risk:low/med/high`) + `agent-authored` label and puts the
  single reviewer action above the fold.

What is not done yet:

- **D6 pilot**: the Worker itself has not been deployed yet
  (`wrangler.toml` still carries `TBD-REPLACE-AFTER-wrangler-d1-create`).
  Pilot starts once `wrangler d1 create` + `wrangler deploy` run and
  the two repo variables are set.
- **Near-real-time → custom domain**: the ingest cycle deploys to
  `ingest-preview` only. Switch to the custom domain is a human decision
  after a week of measurement on preview.
- **Pagefind search index** and legal review of `/privacy/`.
- **User research**. The market analysis is still desk-based; no
  interviews, no paid pilot, no retention or conversion data.
- **Phase 2 — Deeper layer** (timeline per motion, versions, full-text).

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

- 250-item snapshot with motion number, date, parliamentary year, document number, status, withdrawn flag, cabinet appreciation and any votes.
- List with search and filters; sober "not available" instead of assuming something did not happen.
- Dialog with the fields and vote totals; direct link to the TK document.
- Detail page for every motion at `/moties/[nummer]/`, with the full fields, the document and the faction result per vote; from `/actueel` and `/overzicht` those pages are reachable.
- Clear source and scope note: snapshot date, 250 of 67170, what is not included.

### Party results

The fetcher now fetches the direct `Besluit`/`Stemming` records per motion, not the votes of the entire agenda item. That means there are 227 motions with one direct vote decision and 23 without. Each decision has 17 faction rows and 150 seats; the for/against/did-not-participate counts are correct. That is 3859 faction rows in total. The exact counts are in `recent-moties.manifest.json` with a sha256 of the snapshot; a daily refresh may deviate from that, but then the manifest and the check must change with it.

All these votes are show of hands. Therefore the result is known per faction but not per member. Per-member data exists only for roll-call votes; those belong to bills and amendments, not these motions. The UI says this explicitly and shows no logos or individual members.

Not yet: party logos. They are trademarks and have their own licensing/consent trail. Then start with text plus colour or a small, permitted logo set; first test whether faction results are worth more than the totals.

Still to do:

- Daily refresh PR: `data:fetch` -> `update:data-counts` -> `check:data` -> build -> `check:docs` -> PR. Merge remains human; data-only changes may deploy automatically after the deterministic checks (user, 22-12-2026). Code/feature changes remain human. No auto-merge of code.
- SyncFeed prototype: read-only `check:syncfeed` for categories/skiptokens; then checkpoint/client and idempotent merge. First decide the goal: metadata/votes within 5 minutes, documents/OCR within hours-days.
- OData live-poll prototype (phase 1): `scripts/odata-live-poll.mjs` + `npm run test:odata-live` (6 tests) are in place; live 250 items/472 entities, rerun 0/0/472. Cloudflare Workers has been chosen; data-only deploy after checks is allowed. Route A: the user makes two scoped tokens and puts them in GitHub Secrets; I write the workflow and test. Still: worker/queue, D1/R2, publication and monitoring. See `docs/near-real-time-ingestion.md`.
- Agent documentation: `AGENTS.md`, `docs/agent-swarm.md`, `check:docs`, `docs/status.json`/`.md` and read-only workflows are in place; LLM review, auto-PR and continuous alerting remain open.
- Pagefind search index; then legal review of the privacy/cookie page, analytics and cookie context. Sitemap/robots, structured data and the web-vitals smoke are in place.
- Usability test with 5–8 people on `/`, `/overzicht` and `/actueel` before new features are built.
- Then, if the tests justify it: alerts as concierge/digest, not as a direct product decision.

Success: a visitor finds a motion, sees date, source and status, and can go to the official source. The data is dated and sourced and the limitations are visible.

Note: the TK-odata delivers metadata and files, no full-text search; 250 records per request; no First Chamber. For this snapshot all votes are show of hands: known per faction, not per member. Per-member data exists only for roll-call votes, not these motions. A "no vote found" is not the same as "rejected".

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

### Status, execution and cost (22 December 2026)

#### Route phase 1 — done (local prototype)

- `scripts/odata-live-poll.mjs` and `npm run test:odata-live` (6 tests) are in place. Live: 250 items -> 472 entities; first run 472 insert/0/0; second run 0/0/472; watermark `2026-12-22T10:10:07.207+01:00`.
- Proven: idempotent, checkpoint after successful write, older version not overwritten, withdrawn soft-delete with active votes, lag and heartbeat separated, stale heartbeat.
- Not yet: no Cloudflare/worker/queue/D1, no publication, no end-to-end latency to the site. Limitations: no hard deletion placeholders, top-250 limit, full fetch ~30s, no lock.

#### Route phase 2 — planned (Cloudflare/pilot)

- Cloudflare Workers/Queues + D1 (R2 optional for raw data); GitHub Actions for build/deploy.
- Flow: Cron/worker every 1–5 min -> OData top 250 -> idempotent to D1 -> checksum/watermark comparison. Only on change: build and data-only deploy to Pages; no build if nothing changes. Then `check:deploy` and the rollback path.
- Monitoring: heartbeat, lag, entries per run, 429/403/5xx, failed runs. Alerts on dead heartbeat/regression or two errors. Who gets alerts is still open.
- Pilot first on a preview or parallel name, 1 week plus measurement period; then switch `/actueel/` to near-real-time metadata. The daily snapshot remains fallback.
- Planning: route phase 2 1–2 weeks, pilot 1 week plus measurement period, public switch after; about 3–4 weeks from start, if access and decisions are ready. That is a plan, not a guarantee. Scope: metadata first; documents/OCR later.
- Success: a new motion visible without a manual step within the agreed minutes, rerun/crash loses nothing, monitoring/rollback work and costs stay within the free limits.

#### Access — route A (22-12-2026)

- The user makes two scoped Cloudflare API tokens: `duiding-politiek-ingest` (Workers Scripts, Queues, D1 and optionally R2: Edit; Account Settings: Read) and `duiding-politiek-pages` (Pages: Edit), 90 days, account `5aef37b3d97ead7e2b2449f53faa7afc`.
- Adds them as GitHub repository secrets: `CLOUDFLARE_INGEST_TOKEN`, `CLOUDFLARE_DEPLOY_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Token values are not in chat, repo or docs; the workflow uses the secrets.
- The existing Cloudflare MCP sees the account, but Queues/D1 give 403; write work goes through the GitHub workflow. The MCP may remain readable.
- If a token leaks: remove it directly in Cloudflare and create a new one. No Global API Key.
- The user runs this step now; afterwards I write the workflow/Worker code and do a small test.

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

1. User: create two tokens, add three GitHub Secrets and say "tokens ready" (without values).
2. I: route phase 2 Worker/queue/D1 schema and GitHub Actions workflow (ingest, change-detection, build/deploy only on change, monitoring) as a PR.
3. Test: small run, permissions/403, cost/usage; preview/parallel deploy; `check:deploy`; rollback.
4. Pilot: 1 week plus measurement period; compare with the daily snapshot; then decide on live switching.
5. Usability/validation: run the existing tests; publication only when that is the agreement.

## Phase 2 — Deeper layer (after the MVP)

- Timeline per motion where the data supports it: submitted, amendment, debate, vote, possibly follow-up order.
- Versions and amendments, plus what was approved/rejected, with source.
- Full-text search in documents and reports (OCR where needed), with snippets.
- Success: the user sees what happened, not just "submitted".

This phase depends on reliable version and decision data. Those are not always unambiguous in the API; first work out the data quality and the semantics of "withdrawn" and "mistake".

## Phase 3 — Alerts (after validation)

- Subscribe to curated topics or user search queries; digest daily or weekly.
- E-mail via a transactional provider; subscribe and unsubscribe via an edge function; subscribers in a small database.
- Privacy: consent, purpose, retention period and simple unsubscribe; no more data than needed.
- Success: users get updates without an account; unsubscribe works immediately.
- Start only after R1/R2 and a small concierge pilot. Measure activation, retention, false alarms and unsubscribe; a firehose of all motions is not usable.

## Phase 4 — Expansion

- A second subject with its own sources; reuse of design and, where sensible, data packages.
- Possibly own brand or domain if the public asks for it.
- Success: second app standalone, with its own sources and maintenance.

## Next steps (tentative order)

1. **SyncFeed pilot.** The client, checkpoint and logging exist; `npm run test:syncfeed` is green (12 tests). Live check shows a feed ending around 2021/2022, so no "new changes" for 2026; OData is on the other hand current (latest motion `2026Z27442`, 2026-12-18T09:37). Monitoring is implemented: a daily GitHub Actions run bootstraps/merges/syncs and `check:odata-sync` checks freshness, counts, checksum and database; the manifest and the database are uploaded as an artifact. Publication of "new motions" is implemented: `/actueel/` has a switch to the 250 most recently changed motions (date, source, last extraction), and the daily refresh fetches and checks both snapshots. Only usability tests remain; categories/filters on the SyncFeed feed have been checked and end around 2021/2022. Still test a feed with exactly 250 and without `next`, a `resume` without `next`, and a feed that fails halfway — those tests are now in place (12/12).
1b. **OData live-poll prototype (phase 1).** `scripts/odata-live-poll.mjs` and `npm run test:odata-live` (6 tests) are in place; live 250/472, rerun 0/0/472, watermark 2026-12-22T10:10+01:00. Still: Cloudflare Worker/queue, D1/R2, publication and monitoring. The user has chosen Cloudflare Workers and allowed data-only deploy after checks.
2. **User testing.** The self-test/pilot (n=1, not representative) has been done and four copy/UX fixes have been fixed. Those fixes are merged and live (commit b6455cf); `check:deploy` is green. Now the 2-person retest per `docs/usability-retest-2.md`, then 5–8 people test `/`, `/overzicht` and `/actueel` with a real task: find a motion, open details, go to the TK source. The protocol is in `docs/usability-test.md`, the results in `docs/usability-results-self.md`.

Check whether they understand the limitations. No new features upfront.

3. **Data.** The daily refresh PR works; keep `check:data` and `check:docs` green, read the summary and merge deliberately. Then optionally add a separate source-version check if the refresh often runs.
4. **Deeper layer.** Pagefind and the legal/privacy pages; sitemap/robots and structured data are in place. The detail pages now exist; test them with users and possibly simplify the modal. Only after the usability test, unless the test shows a concrete problem.
5. **Domain and monitoring.** The custom domain `politiek.duiding.tech` is active and `politiek-duiding.pages.dev` redirects 301 to it. Run `npm run check:deploy` after every deploy and check the rollback path. This remains human-approved.
6. **Validation.** Start R1 interviews per `docs/validation-plan-r1-r2.md` as soon as people can be recruited. Mix organizations and include 2–4 negative/non-adopter cases; not only your own followers.
7. **Alerts.** First a concierge pilot or digest for a small group, with agreed go/stop criteria. Then a product decision.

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

## Open decisions

- Who recruits interviewees and pays for them? (you, I or a budget)
- Analytics: none, privacy-friendly, or GA4/GTM with consent?
- The GitHub workflow runs the Cloudflare deploy; the user adds the scoped tokens as Secrets. Transip DNS only if needed; who runs that?
- Who keeps cost/usage and alerts in view, and who decides on overshoot or a failed run?
- When do you start real interviews, and with which 5–8 organizations?
- Cloudflare Workers/Queues has been chosen (22-12-2026); database D1 (R2 optional), the alert route/owner, the preview hostname and the deploy strategy are still open. Route A with scoped tokens/secrets has been agreed.
- First Chamber, full-text or lifecycle later or now? Recommended: first MVP and validation, then these questions.

## What this roadmap does not prove

This is a build and validation plan, not market validation. No users have been interviewed, there is no paid pilot and there are no retention or conversion figures. The 250 motions are a snapshot, not a complete case-file system. The SyncFeed pilot is a design and test plan; the OData phase-1 poll is a local prototype without measured end-to-end latency to the site. Route phase 2 is still a plan: the Cloudflare worker/queue/D1, publication and monitoring are not implemented. The cost estimate is based on published prices on 22-12-2026; actual usage and invoicing may differ.