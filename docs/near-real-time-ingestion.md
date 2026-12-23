# New entries almost as fast as the API

Status: phase 1 — local OData-polling prototype, 22 December 2026. No production implementation, no Cloudflare deploy and no publication. The SyncFeed prototype from 17 December is historical; for 2026 OData is the incremental source we have tested.
Goal: new Tweede Kamer motions, votes and documents as quickly as possible after the official source, without pretending the API is realtime.

## What the source does and does not do

- SyncFeed 2.0 is an Atom/XML feed with changes over time:
  `https://gegevensmagazijn.tweedekamer.nl/SyncFeed/2.0/Feed`.
- A feed can be requested per entity type with `category=<entity type>`.
  There are also `skiptoken=<count>` and `content=internal|external`.
- Maximum 250 entities per feed page. Follow `<link rel="next">` to the
  next page. If a query with `skiptoken` returns empty,
  `<link rel="resume">` returns the current feed page.
- Each entry has an `<id>`, an `<updated>` (when the entity became visible in
  the Data Warehouse) and a `<category>`. The GUID of the entity
  differs per version. `tk:bijgewerkt` is the change in the source system;
  `Verwijderd` gives a placeholder for a deleted entity.
- A `<link rel="enclosure">` points to the file (for example a PDF).
  It must be downloaded separately.
- The feed does not refresh automatically. You must regularly re-query the
  `<link rel="next">` of the last processed entry.
- No SLA and no published number of requests per second. The disclaimer
  mentions possible limited session bandwidth. The data is CC0, but the Kamer
  disclaims approval and guarantees.
- Measure example 17-12-2026: the default feed gives 250 entries, but the
  first entry is from 2019-04-01 and the last is too; the next link is
  `skiptoken=32451`. With `skiptoken=1000000` the feed again gives 250 entries,
  now from 2019-06-29. So one feed call is not a "what exists now" snapshot;
  you must onboard/categorise the feed properly and verify the `skiptoken` semantics
  are right. Use this as a warning, not as a definitive conclusion.
- OData is for targeted queries, a snapshot and the incremental route that
  we can use for 2026: `$filter=Soort eq 'Motie'`,
  `$orderby=GewijzigdOp desc` and `$top=250`. SyncFeed is historically the
  incremental Atom feed, but it stops around 2021/2022; for 2026 it is
  not usable. The OData version can change (there was for instance a v4/2.0-
  and a new version); pin the version the TK lists as current at that time.

### Live check on 18-12-2026

- OData, `$filter=Soort eq 'Motie'&$orderby=GewijzigdOp desc&$top=3`: the
  newest motions are `2026Z27442` (09:37), `2026Z29016` (09:36) and
  `2026Z21827` (09:36). The source is therefore current for 2026.
- SyncFeed with `skiptoken=9,999,000` and `10,000,000` ends on `2021-03-04`
  (default); with `category=Zaak` up to `2022-02-16`. `skiptoken=100,000,000`
  is empty. The feed is not a recent-changes source for 2026.
- Bootstrap: `scripts/odata-bootstrap.mjs` creates 386 entities from the 250
  recent motions (250 Motions, 119 votes/decisions, 17 factions).
  `--commit` writes them with `GewijzigdOp` as version; a repeated run is
  0/0/N and a newer version in the database is not overwritten.
  `npm run test:odata-bootstrap` is green (5 tests). The `motions` conveniences
  table remains filled via `sync-feed-db`; the bootstrap writes the entity table.
- Ongoing: `npm run odata-sync` fetches the 250 most recently changed motions
  (`GewijzigdOp desc`) and merges them idempotently. Live check: 250 items -> 474
  entities, repeat 0/0/474. Withdrawn motions are soft-deleted;
  the associated votes/factions remain active. This is in
  `scripts/odata-sync.mjs` + `odata-bootstrap.mjs`.
- Monitoring: `npm run check:odata-sync` checks that the manifest is not too
  old, the counts are consistent, it has a checksum and the database contains at
  least as many entities. `.github/workflows/odata-sync.yml` runs daily,
  bootstraps/merges/syncs and uploads the manifest and the database as an
  artifact. A failed run is the notification.

## Phase 1 — OData live-poll prototype (22 December 2026)

Goal: prove that a poll of the 250 most recently changed Motions is idempotent
and safe, without touching the live site or production pipeline.

What is in place now:
- `scripts/odata-live-poll.mjs` fetches the 250 motions with `GewijzigdOp desc`,
  writes them via `odata-bootstrap.mjs` to a local SQLite database and
  writes a checkpoint afterwards. The checkpoint is only written after a
  successful write; a rerun is idempotent and an older version is not
  overwritten.
- `npm run test:odata-live` is green (6 tests): insert/rerun, newer
  version versus older version, checkpoint on a failed write, withdrawn
  with active votes, lag versus heartbeat, and an old heartbeat as stale.
- Live check on 22-12-2026: 250 items -> 472 entities; first commit
  472 insert/0/0, second run 0/0/472. The watermark is
  `2026-12-22T10:10:07.207+01:00` (motion `2026Z24504`). Since the
  21 December refresh there are 2 changes. The full fetch takes about
  30 seconds; the API responses in the probe were 25–1000 ms.
- The checkpoint is not advanced on a failed fetch/bootstrap;
  the tests show that. Withdrawn motions are marked as soft-deleted; the
  votes/factions remain active.
- Monitoring: `pollAgeSeconds` is the heartbeat (last success),
  `lagSeconds` is the age of the newest source change. A long lag
  in a quiet period is not a problem; stale is heartbeat
  >= max(600s, 2x interval) or a watermark regression.
  `--max-lag-seconds` is an informational warning, not the primary
  alert.

What this is not yet:
- No Cloudflare Worker/queue, no D1/R2, no publication and no
  auto-deploy to production. The user has chosen Cloudflare Workers and
  allowed data-only deploy after checks; the implementation follows in phase 2.
- OData does not provide hard deletion placeholders; withdrawn is a flag.
  A full reconciliation or another source is needed for real
  deletions.
- The poll fetches the 250 most recently changed motions; a change to an older
  motion can only be picked up when it enters the top 250. For full
  coverage a date-based incremental query or a daily
  reconciliation is needed; the date filter must be tested as rigorously as the
  top 250.
- The full 250-item fetch is heavy (the daily refresh takes ~30s);
  for a 1–5-minute poll a lighter metadata query or a queue with
  deferred details is needed. That is a phase-2 optimisation, not proof that
  5 minutes end to end is achievable.
- This prototype has no lock. Do not run two loops against the same
  database/state at the same time; in production a queue/worker must
  serialise one consumer per checkpoint.

This is the first execution after the planning. It is still no claimed
end-to-end latency to the site.

## What "new" should mean

- Motion (Zaak with `Soort` = Motie), amendment, vote/decision, document or
  Kamerstuk, letter/promise, and corrections/deletions.
- Start with metadata of motions and decisions. Document content and OCR
  come later, because downloading and extracting take more time and cost.
- A motion can first exist without a document; a vote may appear later.
  Present therefore "motion known" and "document/vote available" as
  separate statuses, not one "complete".

## Recommended architecture

1. **Bootstrap with OData.** Fetch a snapshot of the entities you need (for
   example Zaak, Document, Besluit, Stemming) with
   `Verwijderd eq false`, `$select` as small as possible, `$top=250` and
   follow the `@odata.nextLink` pages. Keep a manifest: date, count,
   source, checksum and schema version.
2. **Start SyncFeed before the bootstrap.** Start the feed at a position before
   the snapshot, otherwise you miss changes between snapshot and feed start.
   After that, the checkpoint is the `<link rel="next">` of the last processed
   entry (or the `resume` URL if the feed is empty).
3. **Process idempotently.** Use entity type + GUID (version) plus
   `tk:bijgewerkt` as version key. A new GUID means a new
   version; the same GUID with a newer `updated` means an update.
   Store the raw XML before writing the staged record. Only advance the
   checkpoint when the write succeeded; a rerun may therefore be
   duplicated but must not miss changes.
4. **Handle deletions explicitly.** A `Verwijderd=true` placeholder
   does not mean "never existed". Mark the entity as deleted/soft
   deleted in your data and do not remove it immediately from all
   indexes. Report the count, otherwise you see hidden corruption.
5. **Files separately.** Download enclosures with your own retry/log,
   compute a checksum, store the file and extract the text (PDF; OCR only for
   scans without text). Publish metadata before indexed text and
   label that difference.
6. **Publication.** For a static site: build from the database per run.
   For a larger corpus: database + partial build or a dynamic search page.
   Cloudflare Pages is not a good place for heavy ingestion; use a
   worker/VM or a serverless queue with long-running tasks.
7. **Orchestration.** A small always-on worker process with a loop of
   1–5 minutes is the simplest model. Cloudflare Cron + Queues/D1/R2
   can also work, but watch CPU/timeout and the shared free tier. GitHub Actions
   is suitable for an hourly or daily refresh, not for 1–5 minutes
   without your own runner.
8. **Monitoring.** Measure heartbeats, last success, entries per run,
   errors, 429/403/5xx, download and OCR errors, and two lag measures: the
   pipeline heartbeat (`now - last success`) and the source lag (`now - max(updated)`).
   Alert on a dead heartbeat, regression or two consecutive
   failures. A long source lag in a quiet period is not a problem; log the
   difference between "API slow", "source quiet" and "your consumer is
   behind". The phase-1 prototype uses `pollAgeSeconds`, `lagSeconds`,
   `lagWarning` and `stale`.
9. **Recovery.** Lost the checkpoint? Start again from a known
   feed position or repeat the OData bootstrap. Because it is idempotent
   a rerun is safe. Keep raw data for reproducible builds and
   for the case the feed is organised differently later.

## Frequency and latency

- Poll 1–5 minutes. `tkconv` does a 60-second loop; for motions and
  decisions 1 minute is feasible, for documents and letters 5 minutes
  is often enough. Optionally use priorities per category.
- Expect minutes, not seconds: API -> feed -> parse -> database -> build.
  Document extraction and OCR can take hours or days. Publish metadata first
  and label "document available" versus "text indexed".
- Promise: "within X minutes after the API makes the entry visible", not
  "as fast as the API". Set X based on measured lag, not hope.

## Precedents

- **OpenTK/tkconv (Bert Hubert):** a one-person project that uses SyncFeed,
  fetches every attachment, extracts text and OCR and puts everything in one
  search index; search results are quoted at around 200–900 ms. It proves it
  can be done, but it is personal infrastructure: copy the pattern, not the
  organisation.
- **nl-parliament-warehouse:** SyncFeed plus a one-off OData bootstrap,
  a checkpoint, writing rows before the checkpoint, staging with one row per
  version and the source change time as version key. Exactly the
  "exactly-once in effect" pattern you want.
- **tweedekamer-monitor:** `dlt` with incremental `skiptoken`, DuckDB and XSD-
  validation in a medallion layout. Good for schema checking and local
  analysis.
- **tweedekamer_opendata:** Python client with `SyncFeedClient` and
  `skip_token`; useful as a library, not as a full product.

## Risks and guardrails

- **No SLA.** The API can be slow or offline. Retry with backoff, respect
  `resume`, log 429/403/5xx separately and do not stay in a busy loop.
- **Rate limiting.** No published number. Use 1–5 minutes,
  cache, batch and no parallel storm. Ask no more aggressively than necessary.
- **Licence and attribution.** CC0, but mention the source, the snapshot date
  and that it is independent processing. No implied approval by the
  Tweede Kamer.
- **Reproducibility.** Keep raw XML/PDF, checksums, fetch times and
  schema versions. For quotes use a frozen snapshot, not the
  live feed.
- **Data quality.** Check counts, duplicates, half-empty pages,
  GUID changes and corrections. Validate the feed against the XSD/schema if
  available. Warn on deviations in counts or types.
- **Privacy.** Only public officeholders and public documents. No
  profiling, contact collection or more personal data than needed.
- **Security.** The API is keyless, but your own infrastructure and logs can
  contain secrets/URLs. Add rate limiting and auth if you put a
  proxy in front.
- **Cost.** The API is free; storage, downloading, OCR and e-mail are the
  costs. A full mirror is large (hundreds of GB of documents) and OCR
  is expensive. Start with metadata and a small document subset.

## MVP order

1. SyncFeed client and checkpoint for `Zaak`, with logging of counts and
   errors, still without publication.
2. OData bootstrap of recent motions and idempotent merge, with checks
   for 250 items and the total in the source.
2b. OData live-poll prototype (phase 1, 22-12-2026): 250 items/472 entities,
   rerun 0/0/472, checkpoint after write, 6/6 tests. Still: Cloudflare
   Worker/queue, D1/R2, publication and monitoring.
3. Publication of "new motions" on `/actueel` with date, source and
   "last checked".
4. Documents/enclosures and text for a subset; index only afterwards.
5. Monitoring and alerts on lag and failures.
6. Then consider: votes, letters, full-text and user alerts.

## Testing

For the OData poll: `npm run test:odata-live` (6 tests) covers insert/rerun,
newer versus older versions, checkpoint on a failed write, withdrawn,
lag versus heartbeat and a stale heartbeat. Test the rest with a fake feed
on: new entry, update with a new GUID, deleted placeholder, duplicate,
page with exactly 250 and without `next`, `resume`,
429, timeout and malformed XML. Then measure: time from API publication to
your page (if you can reproduce it), entries per run, idempotent
repetition and behaviour on a stopped run.

## Checking the feed

```sh
npm run check:syncfeed
SKIPTOKEN=1000000 npm run check:syncfeed
```

This check prints the number of entries, the number of enclosures, the
first/last `updated`, the age and the feed links (`self`, `next`). Use it as
a measurement point, not as a production check: the feed may be
paginated and the `skiptoken` semantics still need to be verified.

## Prototype: checkpoint client

`scripts/fetch-syncfeed.mjs` is a dry-run client with a checkpoint. It reads
the feed, follows `next` within `max-pages`, counts entries/deleted/enclosures and
writes only metadata to `syncfeed/last-run.json`. With `--commit` it writes
`syncfeed/checkpoint.json`; with `--resume` it starts from that `next` URL.
By default no checkpoint is written.

```sh
npm run syncfeed:dry-run
npm run syncfeed:checkpoint
npm run syncfeed:resume
```

This client is not in the production pipeline yet: there is no database, no
publication and no automatic build. The feed pages it returns here
are still from 2019-04-01 on 17-12-2026; therefore first use `--category` and
`--content` or an explicit `skiptoken` to verify the right current position.
This is a prototype, not proof that the default feed now contains
all recent changes.

## Test status (18 December 2026)

`npm run test:syncfeed` is green (12 tests, Node 22+ because the client
uses `node:sqlite`). The tests cover:

- new entry; a rerun changes 0/0/N and creates no duplicates;
- deleted placeholder: the same entity is set to `deleted`, no new row;
- new GUID: new version row, old raw is kept;
- 250 limit with `next`: stops with `next`, resume completes without duplicates;
- exactly 250 without `next`: completes;
- resume without `next`: repeats from the start but creates no duplicates;
- failure halfway: no checkpoint and no rows;
- OData bootstrap: 250 motions -> 386 entities; repeated run 0/0/N; a
  newer DB version is not overwritten (5 tests, including withdrawn);
- ongoing OData sync: 250 most recently changed motions -> 474 entities,
  repeat 0/0/474; withdrawn motions are soft-deleted;
- OData sync check: 5 tests for freshness, counts, checksum and database;
- 429: transient is retried, persistent fails without checkpoint or rows;
- timeout: fails without checkpoint;
- malformed XML: fails instead of being treated as an empty/complete
  feed;
- `fetch-syncfeed`: writes a checkpoint only with `--commit` and resumes
  from it.

The client now supports `SYNC_DIR`, `SYNC_FEED_TIMEOUT_MS` and
`SYNC_FEED_RETRIES`; `sync-feed-db` has `--no-seed` for tests. This is not yet
publication or monitoring.

### Phase 1 — OData live poll (22 December 2026)

`npm run test:odata-live` is green (6 tests, Node 22+):
- insert/rerun idempotent (0/0/N);
- newer version is stored, older not;
- failed write/broken input leaves the checkpoint in place;
- withdrawn motions are soft-deleted and keep votes active;
- lag and heartbeat are separate: an old source without an error is not
  automatically stale, an old heartbeat is;
- an old heartbeat (11 min) sets stale.

Live: 250 items -> 472 entities; first run 472 insert/0/0; second run
0/0/472; watermark `2026-12-22T10:10:07.207+01:00`.

## Live check (18 December 2026)

`check:syncfeed` with `SKIPTOKEN=1000000` gives 250 entries, all
`2019-06-29`, with `next` at `skiptoken=1000368`. The category filter
`category=Zaak&content=external` gives 250 entries with the newest
`2020-05-26`; without `content=external` all 250 are deleted
placeholders. Further: `skiptoken=9,999,000` and `10,000,000` still give
`2021-03-04` (default), while `category=Zaak` runs to `2022-02-16`;
`skiptoken=100,000,000` is empty. The feed therefore appears to end around
2022, not 2026. So do not use it yet as the "newest feed": first work out
the ordering/scope and the right start position, and for the recent
bootstrap use OData with SyncFeed from a known position.

## Prototype: local SQLite

`scripts/sync-feed-db.mjs` is a first local mirror. It reads the feed
according to a checkpoint, seeds the current 250-motion snapshot, stores raw XML
and entities in `syncfeed/syncfeed.sqlite` and advances the checkpoint
only outside the transaction. It is idempotent: the same page may run
again.

```sh
npm run syncfeed:db:dry-run
npm run syncfeed:db:commit -- --max-pages=1 --max-entries=250
npm run syncfeed:db:resume -- --max-pages=1 --max-entries=250
```

On 17-12-2026: the first commit seeded 250 motions with 2,346 faction rows and
250 entities; a repeat changed 0/0/250 (no duplicate inserts).
Resume from `skiptoken=32451` added 250 entities (500 total) but
stayed at 250 motions/2,346 faction rows. This shows that a feed page
is not automatically "new motions": an entity overview can contain the same
motions as multi-row items. Therefore first verify categories/filters and
the checkpoint/version logic. This is not yet production sync: no
publication, no monitoring and no proof that the default feed delivers the
latest changes.

## Decisions

- Where does the worker run: Cloudflare Workers/Queues (chosen 22-12-2026) or
  a VPS? Database: SQLite now, Cloudflare D1/R2 in phase 2 (still open).
- Who monitors the lag and who gets the alerts? The user has allowed
  data-only deploy after checks; the alert route and owner are still open.
- Which event types first: only motions, or also votes and letters?
  Recommended: motions/decisions and metadata first; votes/letters later.
- Download and index documents (including OCR), or metadata and links only
  first? Recommended: metadata and links first.