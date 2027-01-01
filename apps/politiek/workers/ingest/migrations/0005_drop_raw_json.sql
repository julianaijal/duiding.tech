-- Drop raw_json from motions and votes. The column stored the full
-- OData entity as a JSON blob for "just-in-case" reconstruction, but
-- nothing in the worker or the site reads it, and on 01-01-2027 it
-- pushed the D1 database past the 5 GB Free-tier storage cap at 41250
-- motions (upsertBatch started throwing
-- `D1_ERROR: Exceeded maximum DB size` on every queue message,
-- halting both catch-up and delta-ingest writes). The normalized
-- columns (motions.*, votes.*, factions_per_vote.*) are the source of
-- truth for every downstream reader; OData itself is the ultimate
-- fallback when a full raw record is ever needed again.
--
-- Operational note: SQLite's ALTER TABLE DROP COLUMN rebuilds the
-- table in-place, which temporarily needs free space. On a DB that
-- is already over cap this migration may itself fail. In that case
-- the recovery path is to destroy the D1 database and recreate it
-- empty, then re-run catch-up against the new schema; the source of
-- truth is TK OData, so no user-facing data is lost.
--
-- Apply after 0004 on `wrangler d1 migrations apply politiek-ingest`.

ALTER TABLE motions DROP COLUMN raw_json;
ALTER TABLE votes DROP COLUMN raw_json;
