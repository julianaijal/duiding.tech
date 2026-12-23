---
name: cloudflare-deploy-route-a
description: Cloudflare route A for duiding.tech — Workers/Queues + D1 ingestion, Pages deploy, scoped GitHub Secrets, cost/limit awareness, rollback path. Use when writing/changing a Cloudflare Worker, Queue, D1 schema, Pages deploy workflow, when debugging a 403 from the Cloudflare MCP, or when the user asks about the deploy pipeline.
---

# Cloudflare route A

Account `5aef37b3d97ead7e2b2449f53faa7afc`. Pages project `politiek-duiding`, canonical URL `https://politiek.duiding.tech`, pages root `apps/politiek`, build `npm run build`, output `dist`, `NODE_VERSION=22.24.0`.

## Secrets (GitHub repo secrets, never in chat/repo/docs)

- `CLOUDFLARE_INGEST_TOKEN` — Workers Scripts Edit + Queues Edit + D1 Edit + Workers R2 Storage Edit + Account Settings Read (90 days).
- `CLOUDFLARE_DEPLOY_TOKEN` — Pages Edit (90 days).
- `CLOUDFLARE_ACCOUNT_ID` — the account id above.

If a workflow needs a token value, it reads the secret. Never log the value; never print it in run output.

## MCP behaviour

The Cloudflare MCP can READ the account but returns 403 for Queues/D1 writes. Write work goes through the GitHub Actions workflow with the scoped tokens. Don't try to work around the 403 — that's the design.

## Flow (route phase 2, planned)

1. Cron/worker every 1–5 min → OData top 250 → idempotent upsert to D1.
2. Compare checksum/watermark; only on change, trigger build + data-only deploy to Pages.
3. `check:deploy` after every deploy; on FAIL, restore the previous Pages deployment.
4. Monitoring: heartbeat, lag, entries per run, 429/403/5xx, failed runs. Alert on dead heartbeat/regression or two consecutive errors.

## Guards

- Data-only deploy after deterministic checks is allowed (agreed 22-12-2026). Code/feature changes stay human-approved — no auto-merge.
- Deploys that affect code/features: human runs them, after `check:deploy`.
- DNS/certificate changes stay human.
- No Global API Key. If a token leaks, revoke in Cloudflare immediately, create a new one.
- Build/deploy on data change only, NOT every 5 minutes — keeps Pages (500 builds/month) and GitHub Actions (2k min/month) free limits safe.

## Cost ceilings (free plan, checked 22-12-2026)

- Workers Free: 100k req/day, 10 ms CPU. 10 ms may be tight → $5/month Workers Paid fallback.
- D1 Free: 5M rows read/100k rows written per day, 5 GB. Only write changes.
- Queues Free: 10k ops/day.
- Pages Free: 500 builds/month, free static traffic.
- GitHub Free private: 2,000 Linux minutes/month, then $0.006/min.

Cost monitoring is an open item — nobody owns it yet.

## Rollback

`check:deploy` FAIL → restore the previous Pages deployment in the dashboard (or `wrangler pages deployment rollback`), rerun `check:deploy`. Document the rollback in the PR/issue.

## Output when reporting

Status, what was deployed (commit/deployment id), which checks ran with results, rollback path, risks, cost impact if any, and the next concrete step.
