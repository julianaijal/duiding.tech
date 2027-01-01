-- Track the wall-clock of the most recent catch-up page write, so a
-- watchdog in the scheduled handler can detect a stalled queue chain
-- (a message dropped after max_retries, or an enqueue that was ack-ed
-- but never delivered) and re-enqueue from catchup_next_skip.
--
-- Column is nullable so pre-migration state (a catch-up started before
-- 0004 applied) degrades gracefully. The watchdog falls back to
-- catchup_started_at when this column is NULL.
--
-- Apply after 0003 on `wrangler d1 migrations apply politiek-ingest`.

ALTER TABLE pipeline_state ADD COLUMN catchup_last_progress_at TEXT;
