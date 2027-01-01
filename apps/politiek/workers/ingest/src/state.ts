// Pipeline state: read the current watermark/health, write success/error
// rows. Never advances the watermark unless the caller explicitly passes a
// newer ISO value AFTER a successful upsert.

import type { IngestDB } from "./db.js";
import type { PipelineState } from "./types.js";

export async function readState(db: IngestDB): Promise<PipelineState> {
  // Catch-up columns (migration 0003) are read with COALESCE defaults so a
  // Worker running against an un-migrated database still gets a sensible
  // PipelineState. Once 0003 is applied, COALESCE short-circuits on the
  // real column value.
  const row = await db
    .prepare(
      `SELECT watermark, last_success_at, last_error_at, last_error_msg,
              last_run_entries, runs_count,
              catchup_started_at, catchup_completed_at,
              catchup_last_progress_at,
              COALESCE(catchup_next_skip, 0) AS catchup_next_skip,
              COALESCE(catchup_pages_fetched, 0) AS catchup_pages_fetched,
              COALESCE(catchup_motions_written, 0) AS catchup_motions_written
       FROM pipeline_state WHERE id = 1`,
    )
    .first<PipelineState>()
    .catch(async () => {
      // 0004 not applied yet: drop the new column, keep the 0003 shape.
      return db
        .prepare(
          `SELECT watermark, last_success_at, last_error_at, last_error_msg,
                  last_run_entries, runs_count,
                  catchup_started_at, catchup_completed_at,
                  COALESCE(catchup_next_skip, 0) AS catchup_next_skip,
                  COALESCE(catchup_pages_fetched, 0) AS catchup_pages_fetched,
                  COALESCE(catchup_motions_written, 0) AS catchup_motions_written
           FROM pipeline_state WHERE id = 1`,
        )
        .first<PipelineState>()
        .catch(async () => {
          // 0003 also missing: fall back to phase-1 columns.
          return db
            .prepare(
              `SELECT watermark, last_success_at, last_error_at, last_error_msg,
                      last_run_entries, runs_count
               FROM pipeline_state WHERE id = 1`,
            )
            .first<PipelineState>();
        });
    });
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

// Catch-up state (DEC-006). Keeps delta-ingest's watermark untouched; the
// catch-up columns sit on the same singleton row and are updated independently.

export async function recordCatchupStart(
  db: IngestDB,
  args: { now?: string },
): Promise<void> {
  const nowIso = args.now ?? new Date().toISOString();
  await db
    .prepare(
      `UPDATE pipeline_state SET
         catchup_started_at = ?,
         catchup_completed_at = NULL
       WHERE id = 1 AND catchup_started_at IS NULL`,
    )
    .bind(nowIso)
    .run();
}

export async function recordCatchupProgress(
  db: IngestDB,
  args: { nextSkip: number; pagesDelta: number; motionsDelta: number; now?: string },
): Promise<void> {
  const nowIso = args.now ?? new Date().toISOString();
  // Stamp catchup_last_progress_at on every progress write so the
  // watchdog can measure time-since-progress. Falls back to the
  // 0003-era statement if 0004 has not been applied yet.
  try {
    await db
      .prepare(
        `UPDATE pipeline_state SET
           catchup_next_skip = ?,
           catchup_pages_fetched = catchup_pages_fetched + ?,
           catchup_motions_written = catchup_motions_written + ?,
           catchup_last_progress_at = ?
         WHERE id = 1`,
      )
      .bind(args.nextSkip, args.pagesDelta, args.motionsDelta, nowIso)
      .run();
  } catch {
    await db
      .prepare(
        `UPDATE pipeline_state SET
           catchup_next_skip = ?,
           catchup_pages_fetched = catchup_pages_fetched + ?,
           catchup_motions_written = catchup_motions_written + ?
         WHERE id = 1`,
      )
      .bind(args.nextSkip, args.pagesDelta, args.motionsDelta)
      .run();
  }
}

export async function recordCatchupCompleted(
  db: IngestDB,
  args: { now?: string },
): Promise<void> {
  const nowIso = args.now ?? new Date().toISOString();
  await db
    .prepare(
      `UPDATE pipeline_state SET catchup_completed_at = ? WHERE id = 1`,
    )
    .bind(nowIso)
    .run();
}
