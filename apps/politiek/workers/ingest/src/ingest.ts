// The ingest pipeline as a pure, testable function.
// scheduled() in index.ts calls this with env.INGEST_DB; tests call it with
// an in-memory wrapper.

import type { IngestDB } from "./db.js";
import { fetchRecentMotions, type FetchOptions } from "./odata.js";
import { normalizeMotions } from "./transform.js";
import { upsertBatch } from "./upsert.js";
import { recordError, recordSuccess } from "./state.js";
import type { RunResult } from "./types.js";

export interface IngestOptions extends FetchOptions {
  /** Overrides Date.now when stamping success/error timestamps (tests). */
  now?: () => string;
}

/**
 * Runs one ingest pass: fetch → normalize → upsert → advance state.
 * On any failure, records the error and re-throws so the caller
 * (scheduled handler) can surface it to Workers observability.
 * The watermark is NEVER advanced on failure.
 */
export async function runIngest(
  db: IngestDB,
  opts: IngestOptions = {},
): Promise<RunResult> {
  const now = opts.now ?? (() => new Date().toISOString());
  try {
    const motions = await fetchRecentMotions(opts);
    const batch = normalizeMotions(motions);
    const result = await upsertBatch(db, batch);
    await recordSuccess(db, {
      watermark: result.watermark,
      entries: result.inserted + result.updated,
      now: now(),
    });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await recordError(db, { message, now: now() }).catch(() => {
      // Swallow secondary state-write errors so the original failure surfaces.
    });
    throw err;
  }
}
