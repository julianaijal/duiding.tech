# Phase 2 — Cloudflare ingest implementation plan

> **Date:** 2026-12-23. Owner: Julian. Supersedes relevant parts of `docs/near-real-time-ingestion.md` from the implementation side; that doc stays as architecture/design reference.
> **Status:** plan approved; deliverable 1 not yet started.
> **Spec:** `docs/near-real-time-ingestion.md` + `docs/roadmap.md` §"Route phase 2".

## Goal

Move the OData poll (currently a local Node prototype on PR #23) to a production Cloudflare Worker that ingests into D1, exposes a status endpoint, and triggers a data-only Pages deploy only when the data actually changes — with monitoring that pages a human when the heartbeat dies.

End-to-end latency to the live site, within the agreed minutes, becomes a measurable number for the first time.

## Settled decisions (2026-12-23)

1. **Base:** branch `feat/cf-ingest-phase2` off `main`. The Worker is a fresh port of phase-1 logic, not a reuse of `scripts/odata-live-poll.mjs` (different runtime — CF edge vs. Node). Phase-1 scripts stay on PR #23 as the reference prototype.
2. **Preview:** Cloudflare Pages preview deployments (built-in per PR). No extra project or subdomain.
3. **Alerts:** GitHub issue auto-created on dead heartbeat or two consecutive errors. In-repo, no SMTP/Slack dependencies. Owner watches the repo.
4. **D1 migrations:** `wrangler d1 migrations` with versioned SQL files in `apps/politiek/workers/ingest/migrations/`.
5. **R2:** deferred. Metadata-only in phase 2; raw XML / documents / OCR follow when the roadmap's document phase lands.

## Architecture

```
┌──────────────────┐   OData top-250     ┌─────────────────────┐
│ TK Open Data API │ ──────────────────► │ CF Worker (ingest)  │
└──────────────────┘   every 1–5 min     │  - fetch            │
                                         │  - upsert D1        │
                                         │  - advance watermark│
                                         └──────────┬──────────┘
                                                    │
                                   change detected  │
                                                    ▼
                                         ┌─────────────────────┐
                                         │ D1 (production)     │
                                         │  - motions          │
                                         │  - votes            │
                                         │  - factions         │
                                         │  - watermark/heart  │
                                         └──────────┬──────────┘
                                                    │
                                   GH Actions polls │ /status (every 5 min)
                                                    ▼
                                         ┌─────────────────────┐
                                         │ GH Actions workflow │
                                         │  - if changed:      │
                                         │    export snapshot  │
                                         │    rebuild Astro    │
                                         │    wrangler pages   │
                                         │    deploy           │
                                         │  - if heartbeat     │
                                         │    dead: open issue │
                                         └─────────────────────┘
```

Worker owns ingest and the status/snapshot read API. GitHub Actions owns the build/deploy decision and the monitoring check. Pages serves static output. D1 is the single source of truth between ingest and build.

## Deliverables

Ship in order; each one is independently reviewable and deployable.

### 1. D1 schema + wrangler setup (foundation)

**Files to create under `apps/politiek/workers/ingest/`:**
- `wrangler.toml` — worker config, D1 binding, cron trigger (every 5 min).
- `migrations/0001_initial.sql` — schema: `motions`, `votes`, `factions_per_vote`, `pipeline_state` (watermark + lastSuccessAt + lastErrorAt + lastErrorMsg).
- `README.md` — local dev (`wrangler dev --local`, `wrangler d1 migrations apply ingest --local`), deploy (`wrangler deploy --env production`), naming conventions.

**Done when:**
- `wrangler d1 migrations apply ingest --local` succeeds on a fresh checkout.
- Schema review covers the phase-1 lessons: `GewijzigdOp` as version, `Verwijderd` as soft-delete flag, idempotent on `(entity, guid, tk_bijgewerkt)`.

**Not in this deliverable:** no Worker code yet, no fetch logic. Pure schema + config.

### 2. Worker ingest: OData → D1 (the port)

**Files under `apps/politiek/workers/ingest/`:**
- `src/odata.ts` — `fetchRecentMotions(top=250)` with timeout, 429/5xx retry/backoff, `$filter=Soort eq 'Motie'`, `$orderby=GewijzigdOp desc`.
- `src/upsert.ts` — idempotent upsert into D1; version regression protection; `Verwijderd` soft-delete.
- `src/index.ts` — `scheduled()` handler (cron entrypoint): fetch → upsert → advance watermark only after successful commit.
- `tests/odata.test.ts`, `tests/upsert.test.ts` — Vitest, with mocked fetch + in-memory SQLite via `better-sqlite3` for upsert tests (parallel to how phase-1 tests are structured).

**Interfaces produced:**
- `pipeline_state` row written after each successful run: `{watermark_iso, last_success_at, entries_this_run}`.
- Error row (same table, different column) on failure: `{last_error_at, last_error_msg}`.

**Done when:**
- `wrangler dev --local` runs `scheduled()` on demand (via `curl http://localhost:8787/__scheduled`), upserts 250 motions into local D1, rerun is 0/0/N.
- Tests green: insert/rerun, version regression, soft-delete, timeout, 429 persistent → no watermark advance.

### 3. Worker HTTP `/status` endpoint

**Files:**
- `src/status.ts` — `GET /status` → `{watermark, lastSuccessAt, lastErrorAt, lastErrorMsg, heartbeatSeconds, lagSeconds, stale}`. Mirrors phase-1 field names exactly.
- `src/index.ts` — add `fetch()` handler routing to `status.ts`.
- `tests/status.test.ts` — asserts shape, `stale` logic (heartbeat ≥ max(600s, 2×interval) OR watermark regression).

**Interface produced:** stable JSON contract for the monitoring workflow to poll.

**Done when:** the endpoint returns the right shape locally, tests green, deployed to Workers.

### 4. GitHub Actions: change-detection + build + deploy

**Files under `.github/workflows/`:**
- `cf-ingest-build-deploy.yml` — cron every 5 min: poll Worker `/status`, compare `watermark` with `apps/politiek/src/data/pipeline-watermark.json`, if changed → export latest D1 snapshot → `npm --prefix apps/politiek run build` → `wrangler pages deploy dist` with `CLOUDFLARE_DEPLOY_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`. Commits the watermark bump as the audit trail.
- `scripts/export-d1-snapshot.mjs` under `apps/politiek/` — reads from D1 HTTP API, writes to `src/data/recent-moties.json`, updates the manifest (sha256), bumps the watermark file.

**Done when:**
- First run on preview URL ingests, builds, deploys. `check:deploy` green.
- Second run with no source change: workflow exits without build/deploy (idempotent).
- Workflow uses `concurrency: cf-ingest-deploy` to serialize runs.

### 5. Monitoring: heartbeat + error issue

**Files under `.github/workflows/`:**
- `cf-ingest-monitor.yml` — cron every 15 min: poll `/status`; if `stale=true` OR two consecutive error runs, open a GH issue with heartbeat/lag details, labeled `pipeline-alert`. Dedup by searching open issues with that label.

**Done when:**
- Dry-run with injected failure opens one issue (not a flood).
- Recovery closes the issue automatically (next successful poll resolves label + comment).

### 6. Pilot: parallel run + switch

- Deploy ingest + build/deploy to a preview URL (`preview-<sha>.pages.dev` or a dedicated preview branch).
- Run for 1 week; compare `watermark` + motion count daily against the existing daily `check:odata-sync` artifact.
- Measure end-to-end latency (API publication time → live page `last-updated`) from the logs.
- After 1 week clean run + measurement, open PR to switch `/actueel/` data source from the daily snapshot to the live D1 export.

**Done when:** `/actueel/` reads from the near-real-time path, daily snapshot stays as the fallback, documented in the roadmap.

## Review focus

Likely to bite a user if tests don't exercise them:

1. **Checkpoint-before-write regression.** A Worker crash between upsert and watermark update must leave watermark intact. Test: inject error after upsert commit but before watermark write; next run must redo the upserts idempotently and not skip ahead.
2. **Clock skew between CF edge and GitHub Actions.** `stale` uses "now - lastSuccess"; both sides must trust the Worker's own clock. Test: `/status` returns an absolute ISO timestamp, not "age"; the monitor computes age.
3. **D1 running out of free-tier writes.** Write-only-on-change in the upsert path. Test: inserting the same 250 motions twice must produce zero writes beyond the version-check SELECTs.
4. **Build loop.** If `check:deploy` fails and the workflow retries, we must not re-deploy old data. Test: the deploy step is gated on a fresh watermark file that is only committed after a successful `check:deploy`.
5. **Rate-limit backoff respects `Retry-After`.** OData can 429. Test: persistent 429 → no watermark advance, error row set, monitor fires.

Each review-focus item adds its test to the deliverable that owns the code.

## Cost ceilings (free plan, 2026-12-23)

- Workers Free: 100k req/day. 288 cron invocations/day for ingest + ~288 for monitor = 576/day. Fine.
- D1 Free: 5M rows read/day, 100k writes/day, 5 GB. 250 motions × every-5-min = 72k reads/day for the upsert version check (but with change-detection most become no-ops at the SELECT level). Writes: only on actual change. Monitor usage after pilot.
- Queues Free: 10k ops/day. Not used in phase 2 (single Worker per cron, no fan-out).
- Pages Free: 500 builds/month. Build-on-change only; a busy Kamer day with 20 changes = 20 builds. Fine.
- GitHub Free private: 2,000 Linux min/month. 15 min/day × 30 ≈ 450 min for monitor; ingest-triggered builds ≈ 20 min/day = 600/month total. Fine.

Revisit after 1 week of pilot data.

## Deferred / explicitly not in phase 2

- Documents, PDFs, OCR, full-text.
- R2 raw-XML archive.
- Votes/letters beyond what the current motion snapshot carries.
- Email/Slack alerting.
- First Chamber data.
- Auto-close of pipeline-alert issue (phase 2 opens; recovery-comment is nice-to-have).

## Open questions (do not block phase 2)

- Can the Worker keep the 10 ms CPU limit? If not, upgrade to Workers Paid ($5/mo) — decide after pilot measurement.
- Should the preview URL be the default link on the pilot PR, or a comment? UX-only; doesn't affect code.
- Keep Pages preview deployments on every PR or only on this branch? Cost-neutral; leave default.
