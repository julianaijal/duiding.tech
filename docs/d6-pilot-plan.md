# D6 pilot — near-real-time path parallel run and switch

> **Status:** plan. Pilot starts when the Worker is deployed and the two
> repo variables (`INGEST_WORKER_URL`, `INGEST_D1_DATABASE_ID`) are set.
> Owner: Julian. Supersedes `docs/phase2-cloudflare-ingest.md §6` with
> the concrete measurements and acceptance criteria.

## Goal

Prove the near-real-time path (Worker → D1 → export → preview deploy)
is at least as reliable as the daily snapshot before switching
`/actueel/` to read from it. End-to-end latency becomes a measured
number for the first time. After one clean pilot week, open the
switch PR — or extend the pilot if any criterion fails.

Scope: metadata only. Documents, PDFs and OCR are not part of this
pilot per the phase-2 plan.

## Prerequisite — Worker deploy (user action)

The pilot cannot start until the Worker is live. Four commands:

```sh
cd apps/politiek/workers/ingest
npm run d1:create                                   # prints database_id; copy it
# Paste database_id into BOTH occurrences in wrangler.toml
# (default binding + [env.production] block); commit via a separate PR.

npm run d1:migrations:prod                           # applies 0001_initial.sql
npm run deploy                                       # deploys the Worker, prints URL
```

Then wire the workflows:

```sh
gh variable set INGEST_WORKER_URL --body 'https://duiding-politiek-ingest.<subdomain>.workers.dev'
gh variable set INGEST_D1_DATABASE_ID --body '<id-from-d1-create>'

# Fine-grained PAT with Variables:Write on julianaijal/duiding.tech,
# added as repo secret so cf-ingest-build-deploy.yml can bump
# PIPELINE_WATERMARK.
gh secret set PIPELINE_VARIABLES_TOKEN
```

After the next 5-minute cron tick, `cf-ingest-build-deploy.yml` runs
a first full export + build + deploy to `ingest-preview`. The
`PIPELINE_WATERMARK` repo variable is seeded on the first successful
deploy.

## What runs during the pilot

- Worker `duiding-politiek-ingest` polls TK OData every 5 min and
  upserts into D1 (idempotent on `gewijzigd_op`).
- `cf-ingest-build-deploy.yml` every 5 min: polls `/status`, compares
  watermark, exports D1 to `recent-changes.json`, builds, deploys to
  Pages branch `ingest-preview`. Updates `PIPELINE_WATERMARK` on
  success.
- `cf-ingest-monitor.yml` every 15 min: polls `/status`, opens or
  closes a `pipeline-alert` issue on `stale=true` or unreachable.
- The daily `data-refresh` workflow continues to run at 04:17 UTC
  against the daily snapshot — that stays the fallback and the
  comparison baseline.

The custom domain `https://politiek.duiding.tech` is NOT touched
during the pilot. All near-real-time deploys land on the
`ingest-preview` branch; the Pages preview URL is of the form
`https://ingest-preview.politiek-duiding.pages.dev`.

## Daily comparison (1 per day for ~7 days)

Each pilot day, Julian:

1. Opens the `ingest-preview` URL and the custom-domain URL in two
   windows. Both load `/actueel/`.
2. Picks a sample motion newer than the last daily snapshot
   (`fetchedAt` in `apps/politiek/src/data/recent-moties.manifest.json`).
3. Compares: is the new motion visible on `ingest-preview` and
   missing from the production URL? That is the win condition —
   near-real-time showed something the daily snapshot has not yet.
4. Records in a scratch note: date, motion `nummer`, whether the
   preview had it, rough minutes between `gewijzigdOp` (from the
   motion JSON in the preview) and your observation time. This is
   the first empirical end-to-end latency number.

Not required: a formal spreadsheet. A one-line note per day suffices
for the single-dev pilot.

## Automated signals to watch (no daily action needed)

- No `pipeline-alert` issue opens from `cf-ingest-monitor` for > 1 hour
  at a time.
- No `deploy-fail` issue from `post-deploy-check` on the custom domain
  (that workflow still runs on main pushes, unrelated to the preview).
- `PIPELINE_WATERMARK` repo variable moves forward at least once per
  Dutch Kamer work day (visible in Actions logs for the
  cf-ingest-build-deploy job).
- GitHub Actions free minutes: watch usage trend after day 3. The
  5-min cron is 288 runs/day; a full build on each hit would burn the
  budget (budget 2 000 min/month ≈ 67 min/day). Build+deploy only on
  change should keep it << 20 min/day.
- Cloudflare Workers Free (100 000 req/day) and D1 Free (5 M reads /
  100 k writes per day): sampling the Cloudflare dashboard once
  mid-pilot is enough.

## Acceptance criteria for the switch

All five must hold on the final pilot day:

1. **Freshness win observed.** At least three days during the pilot
   showed a motion live on `ingest-preview` that was not yet in the
   day's daily snapshot. "The preview is never ahead" means the
   near-real-time path is not adding value — the pilot fails.
2. **Reliability.** No `pipeline-alert` issue open > 1 hour at any
   point. If the monitor opened one, it also closed it within that
   window.
3. **Cost.** GitHub Actions minutes trajectory projects < 1 000
   min/month at the pilot's rate. D1 reads trajectory < 2 M/day.
   Workers Paid remains optional.
4. **No data regression.** Spot check on day 3 and day 7: the
   motions shown on the preview match the OData source for the three
   newest items (nummer + titel + gewijzigdOp). If any field shows
   up different between D1-exported JSON and the live OData, stop.
5. **Latency ceiling.** The observed end-to-end latency notes do not
   exceed 20 min for 95 % of the samples (10 min ingest cron × 2
   worst-case + 5 min build + 2 min Pages). 20 min is a product
   call: anything faster is a plus, anything slower makes the switch
   a regression against user expectations.

If any criterion fails, extend the pilot by another week and
document the fix in a follow-up PR instead of switching.

## The switch (PR, after criteria met)

1. Branch `feat/actueel-near-real-time-source`.
2. Change `apps/politiek/src/pages/actueel.astro` so the "most
   recently changed" tab reads from `recent-changes.json` as exported
   by `cf-ingest-build-deploy`, with the daily snapshot as fallback
   when the manifest is older than the configured max age (e.g. 30
   min, matching the `stale` threshold).
3. Add a small footer timestamp to `/actueel/` naming which source
   was used ("live 5-min poll" vs. "daily snapshot"), so a visitor
   can tell.
4. Switch `cf-ingest-build-deploy.yml` from `--branch=ingest-preview`
   to `--branch=main` (or remove the `--branch` arg to deploy to
   production). This is the only workflow edit in the switch PR.
5. Update the top-level README's "live" description and
   `docs/status.md` so the near-real-time path is described as live
   rather than in-opbouw.

Scope note: the switch PR will be `risk:high` — touches the public
domain. Expect a careful human read, not a glance merge.

## Rollback

- Immediate rollback is a Pages deployment rollback in the Cloudflare
  dashboard (same as any main push). Reverts to the previous main
  build without undoing the Worker ingest.
- If the Worker itself misbehaves (e.g. writes bad data to D1), stop
  the cron via `wrangler.toml` + `wrangler deploy`, or delete the
  Worker. D1 data stays; the daily snapshot path keeps working.
- If `cf-ingest-build-deploy` is in a bad loop, flipping
  `INGEST_WORKER_URL` to an empty string makes the workflow a no-op
  until fixed.
- Reverting the switch PR itself restores `/actueel/` to the daily
  snapshot source.

## What this pilot does not prove

- Documents, PDFs, OCR — not in scope.
- First Chamber — not in source.
- User value of real-time. That is a different measurement (R1
  interviews) and is tracked separately in the roadmap.
- The switch to a < 5 min latency product ceiling. Workers Paid + a
  faster cron would be needed; out of this pilot's scope.
