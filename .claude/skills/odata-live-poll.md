---
name: odata-live-poll
description: Applying the OData live-poll for Tweede Kamer motions — top 250 with watermark, idempotent writes, checkpoint only after successful write, lag vs heartbeat monitoring. Use when touching apps/politiek/scripts/odata-live-poll.mjs, writing phase-2 ingestion code, debugging poll output, or when the user asks about near-real-time ingestion.
---

# OData live-poll

Project-specific knowledge Claude cannot derive from reading the code alone.

## Source contract

- Endpoint: Tweede Kamer OData v4.
- Query: `$filter=Soort eq 'Motie'`, `$orderby=GewijzigdOp desc`, `$top=250`.
- Hard limit of 250 per request — older changes may miss a tick; reconcile with a date-delta pass before claiming "complete".
- Response ~30 seconds for a full fetch; no SLA from the source.
- Deleted entities appear as placeholders, not 404s. `Verwijderd=true` means soft-delete.

## Invariants the current prototype pins

- Idempotent on `(entity, GUID/version, tk:bijgewerkt)`.
- Checkpoint (watermark) advances ONLY after a successful write — never before.
- Older versions do not overwrite newer; version regression is caught.
- `withdrawn` motions with active votes are preserved (soft-delete flag, not row delete).
- Lag (`now - max(updated)`) and heartbeat (`now - last successful run`) are reported separately — a long lag in a quiet period is NOT a problem, a dead heartbeat IS.
- `stale: true` fires on dead heartbeat or version regression, never on lag alone.

## What the prototype does NOT have yet (route phase 2)

- No Cloudflare Worker, Queue, D1 or R2.
- No publication to the live site.
- No end-to-end latency measured.
- No locking (single-writer); production needs queue/worker serialization.
- No hard-delete placeholders (differs from reconciliation).

## Testing

- `npm --prefix apps/politiek run test:odata-bootstrap` and `test:odata-sync-check` are the current tests.
- `npm --prefix apps/politiek run test:odata-live` exists only on `feat/odata-live-poll` (PR #23) — don't invent it on `main`.
- Live-poll prototype: `scripts/odata-live-poll.mjs` (on PR #23 branch).

## Guards (hard stops)

- Never claim "realtime" or a measured latency to the site — phase 1 is local, no publication exists.
- Never advance the checkpoint before confirming a write succeeded.
- Never hard-delete a row; `Verwijderd` is a flag.
- Never bypass the 250 limit silently; if you page further, note it and add a date-delta fallback.

## Output when reporting

Status, what was fetched (counts/entities), what the watermark shifted to, which tests ran with results, what wasn't verified, risks, and the next concrete step.
