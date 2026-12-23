// Pipeline state: read the current watermark/health, write success/error
// rows. Never advances the watermark unless the caller explicitly passes a
// newer ISO value AFTER a successful upsert.

import type { IngestDB } from "./db.js";
import type { PipelineState } from "./types.js";

export async function readState(db: IngestDB): Promise<PipelineState> {
  const row = await db
    .prepare(
      `SELECT watermark, last_success_at, last_error_at, last_error_msg,
              last_run_entries, runs_count
       FROM pipeline_state WHERE id = 1`,
    )
    .first<PipelineState>();
  if (row) return row;
  // Defensive: if the singleton row is missing (should not happen after
  // migration 0001), insert it and re-read.
  await db.prepare(`INSERT INTO pipeline_state (id, runs_count) VALUES (1, 0)`).run();
  return {
    watermark: null,
    last_success_at: null,
    last_error_at: null,
    last_error_msg: null,
    last_run_entries: null,
    runs_count: 0,
  };
}

export async function recordSuccess(
  db: IngestDB,
  args: { watermark: string | null; entries: number; now?: string },
): Promise<void> {
  const nowIso = args.now ?? new Date().toISOString();
  await db
    .prepare(
      `UPDATE pipeline_state SET
         watermark = COALESCE(?, watermark),
         last_success_at = ?,
         last_error_at = NULL,
         last_error_msg = NULL,
         last_run_entries = ?,
         runs_count = runs_count + 1
       WHERE id = 1`,
    )
    .bind(args.watermark, nowIso, args.entries)
    .run();
}

export async function recordError(
  db: IngestDB,
  args: { message: string; now?: string },
): Promise<void> {
  const nowIso = args.now ?? new Date().toISOString();
  await db
    .prepare(
      `UPDATE pipeline_state SET
         last_error_at = ?,
         last_error_msg = ?,
         runs_count = runs_count + 1
       WHERE id = 1`,
    )
    .bind(nowIso, args.message)
    .run();
}
