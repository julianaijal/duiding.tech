-- Extend pipeline_state with catch-up progress fields, so a one-off
-- historical pagination run (DEC-006) can advance and resume without
-- disturbing the 5-minute delta-ingest's watermark.
--
-- `catchup_next_skip` is the `$skip` offset the NEXT page should start at.
-- `catchup_started_at` is set the first time a run begins; cleared on
-- successful completion.
-- `catchup_completed_at` is set once a page returns zero items (end of
-- source reached). Subsequent runs become no-ops until an operator
-- clears both fields manually.
-- `catchup_pages_fetched` / `catchup_motions_written` are cumulative
-- counters since `catchup_started_at` so `/status` can show progress.
--
-- Apply after 0002 on `wrangler d1 migrations apply politiek-ingest`.

ALTER TABLE pipeline_state ADD COLUMN catchup_started_at TEXT;
ALTER TABLE pipeline_state ADD COLUMN catchup_completed_at TEXT;
ALTER TABLE pipeline_state ADD COLUMN catchup_next_skip INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pipeline_state ADD COLUMN catchup_pages_fetched INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pipeline_state ADD COLUMN catchup_motions_written INTEGER NOT NULL DEFAULT 0;
