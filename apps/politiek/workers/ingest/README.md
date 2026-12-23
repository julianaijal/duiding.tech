# Ingest Worker

Cloudflare Worker that polls Tweede Kamer OData for the 250 most recently changed motions and writes idempotently to D1. Backs the near-real-time path for `/actueel/`; the daily snapshot (`apps/politiek/src/data/recent-moties.json`) stays as the fallback.

Design: `docs/near-real-time-ingestion.md`. Implementation plan and deliverable breakdown: `docs/phase2-cloudflare-ingest.md`.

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

Opens `http://localhost:8787`. In deliverable 1 this returns a plain-text scaffolding message. The cron trigger fires every 5 minutes with a no-op handler. `--persist-to ./.wrangler/state` keeps the local D1 state between runs.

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
│   └── index.ts                # entry point; scheduled + fetch
├── package.json
├── tsconfig.json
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
- `fetch()` endpoints that will land in deliverable 3 are read-only; no mutation path on the HTTP surface.
- Secrets live in Workers env (`wrangler secret put …`) or GitHub Secrets. Never commit `.dev.vars` or `.env` files.
