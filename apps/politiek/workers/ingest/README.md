# Ingest Worker

Cloudflare Worker that polls Tweede Kamer OData for the 250 most recently changed motions and writes idempotently to D1. Backs the near-real-time path for `/actueel/`; the daily snapshot (`apps/politiek/src/data/recent-moties.json`) stays as the fallback.

Design: `docs/near-real-time-ingestion.md`. Implementation plan and deliverable breakdown: `docs/phase2-cloudflare-ingest.md`.

**Status (2026-12-23):** deliverables 1 (schema) · 2 (scheduled ingest) · 3 (`/status` HTTP endpoint) are shipped on main. Deliverables 4 (change-detection + build + deploy workflow) and 5 (monitor + issue) are not yet implemented. The pilot (deliverable 6) runs on a preview URL only once 4-5 land.

## First-time setup

### 1. Install dependencies

```sh
npm --prefix apps/politiek/workers/ingest install
```

### 2. Create the D1 database

```sh
npm --prefix apps/politiek/workers/ingest run d1:create
```

Copy the printed `database_id` into **both** occurrences of `TBD-REPLACE-AFTER-wrangler-d1-create` in `wrangler.toml` (default binding **and** `[env.production]`). Commit the change.

### 3. Apply migrations

Locally (creates a SQLite file under `.wrangler/state`):

```sh
npm --prefix apps/politiek/workers/ingest run d1:migrations:local
```

Against the production D1:

```sh
npm --prefix apps/politiek/workers/ingest run d1:migrations:prod
```

The second command requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment (locally) or the `CLOUDFLARE_INGEST_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` GitHub Secrets (in CI).

## Local development

```sh
npm --prefix apps/politiek/workers/ingest run dev
```

Opens `http://localhost:8787`. The cron trigger fires every 5 minutes and calls `runIngest()` with the local D1. `--persist-to ./.wrangler/state` keeps D1 state between runs. Trigger the scheduled handler manually with:

```sh
curl 'http://localhost:8787/__scheduled?cron=*%2F5+*+*+*+*'
```

### HTTP surface

| Method | Path | Response |
|---|---|---|
| GET  | `/status` | `200` — pipeline health JSON: `watermark`, `lastSuccessAt`, `lastErrorAt`, `lastErrorMsg`, `lastRunEntries`, `runsCount`, `heartbeatSeconds`, `lagSeconds`, `stale`, `intervalSeconds`. `cache-control: no-store`. |
| HEAD | `/status` | `200`, same headers, empty body. |
| POST | `/status` | `405 Method Not Allowed`. |
| any | any other path | `404 Not Found`. |

Try it locally:

```sh
curl http://localhost:8787/status | jq
```

Consumers (deliverables 4 and 5) poll this endpoint; `stale: true` means heartbeat is dead (no successful run within `max(600s, 2 × intervalSeconds)`).

## Tests

```sh
npm --prefix apps/politiek/workers/ingest test
```

Vitest with an in-memory SQLite (via `better-sqlite3`) applying `migrations/0001_initial.sql`. Covers:

- `summarize.test.ts` — faction grouping (hand-stemming, persoonsstemming, splits, deleted votes).
- `upsert.test.ts` — insert, idempotent rerun, version regression (older skipped), soft-delete, no-vote motion, maxGewijzigdOp.
- `odata.test.ts` — URL shape, 429/Retry-After, 5xx retry, non-429 4xx no retry, AbortError.
- `ingest.test.ts` — happy path, fetch failure does NOT advance watermark, previous watermark preserved across failures, rerun no-op.
- `status.test.ts` — pure `computeStatus` + HTTP `/status`: unseen pipeline is stale, non-negative integer heartbeat/lag, clock-skew clamp, threshold boundaries at ±1s, long lag with fresh heartbeat is NOT stale, GET→200 JSON no-store, POST→405, HEAD→200, errors surfaced in body.

```sh
npm --prefix apps/politiek/workers/ingest run typecheck
```

## Deploy

```sh
npm --prefix apps/politiek/workers/ingest run deploy
```

Requires `CLOUDFLARE_INGEST_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` (as env vars `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` for Wrangler). In CI, the deploy runs from the workflow added in deliverable 4; for a manual deploy locally, export the secrets first and never paste them into shell history.

## Layout

```
apps/politiek/workers/ingest/
├── migrations/
│   └── 0001_initial.sql       # motions, votes, factions_per_vote, pipeline_state
├── src/
│   ├── index.ts                # Worker entry — scheduled + fetch handlers
│   ├── ingest.ts               # Orchestrator: fetch → transform → upsert → state
│   ├── odata.ts                # OData URL, retry/backoff, timeout, error typing
│   ├── transform.ts            # Pure ODataZaak[] → NormalizedBatch
│   ├── summarize.ts            # Faction grouping logic
│   ├── upsert.ts               # Idempotent D1 writes with version regression guard
│   ├── state.ts                # Read/write pipeline_state singleton
│   ├── status.ts               # /status endpoint logic (pure + HTTP handler)
│   ├── db.ts                   # IngestDB interface (subset of D1Database)
│   └── types.ts                # OData + normalized row + state types
├── tests/
│   ├── helpers/{db,fixtures}.ts
│   └── {summarize,upsert,odata,ingest}.test.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── wrangler.toml
└── README.md
```

## What is NOT in this Worker (by design)

- Serving the public site. Pages serves `/`, `/overzicht/`, `/actueel/`, `/moties/[nummer]/` built by Astro from the latest D1 export.
- Document bodies, PDFs, OCR. Metadata-only in phase 2.
- R2 raw-XML archive. Deferred until the documents/OCR phase.
- Alerting. The GitHub Actions monitor workflow (deliverable 5) polls `/status` and opens an issue; the Worker never sends email or webhooks.

## Guards

- `scheduled()` never advances the watermark before confirming the write; a crash mid-run must leave the previous watermark intact.
- `fetch()` endpoints (currently `GET /status`, added in deliverable 3) are read-only; no mutation path on the HTTP surface.
- Secrets live in Workers env (`wrangler secret put …`) or GitHub Secrets. Never commit `.dev.vars` or `.env` files.
