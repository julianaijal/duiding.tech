// Historical catch-up: paginate the full TK motion history from OData
// into D1 via $orderby=Id asc + stepping $skip. Separate from the 5-min
// delta ingest so the watermark (GewijzigdOp desc) is never disturbed.
// Direction: DEC-006 (29-12-2026).
//
// Triggering: POST /catchup on the Worker, guarded by a shared secret.
// Progress: persisted in pipeline_state (catchup_next_skip,
// catchup_pages_fetched, catchup_motions_written). A rerun resumes from
// catchup_next_skip, so a Worker restart or a page-level failure does
// not restart the whole 67k pagination.
//
// Completion: when a page returns < pageSize rows, the source is
// exhausted. We mark catchup_completed_at and leave counters in place
// for /status to surface. Clearing those counters is a manual operator
// step, not something this module does.

import type { IngestDB } from "./db.js";
import { fetchMotionsPage, type FetchPageOptions } from "./odata.js";
import { normalizeMotions } from "./transform.js";
import { upsertBatch } from "./upsert.js";
import { readState, recordCatchupCompleted, recordCatchupProgress, recordCatchupStart } from "./state.js";
import type { CatchupPageResult, CatchupResult } from "./types.js";

export interface CatchupOptions extends FetchPageOptions {
  /** Max pages to fetch in one invocation. Default 300, enough for the
   * full 67k source at page size 250 with ~69 pages of headroom. */
  maxPages?: number;
  /** Rows per OData request. Default 250 (OData per-request cap). */
  pageSize?: number;
  /** Overrides Date.now when stamping start/completed timestamps. */
  now?: () => string;
}

export interface ProcessPageOptions extends FetchPageOptions {
  /** Rows per OData request. Default 250 (OData per-request cap). */
  pageSize?: number;
  /** Overrides Date.now when stamping the completed timestamp. */
  now?: () => string;
}

/**
 * Process exactly one catch-up page: fetch at $skip, upsert, update
 * state. Used by the queue consumer (one Worker invocation = one page,
 * so subrequest budget covers one page's D1 writes with room to spare).
 *
 * Idempotency: upsertBatch is version-guarded (gewijzigd_op newer wins),
 * and state writes use additive counters, so a redelivered message
 * neither duplicates rows nor inflates counters unless the consumer's
 * upstream enqueues the same skip twice (which the consumer guards
 * against by only enqueueing after a successful page).
 *
 * Does NOT call recordCatchupStart; that is the producer's job so the
 * timestamp reflects when the operator kicked the run off rather than
 * when the first message happened to be delivered.
 */
export async function processCatchupPage(
  db: IngestDB,
  skip: number,
  opts: ProcessPageOptions = {},
): Promise<CatchupPageResult> {
  const now = opts.now ?? (() => new Date().toISOString());
  const pageSize = opts.pageSize ?? 250;

  const motions = await fetchMotionsPage({
    ...opts,
    orderby: "Id asc",
    top: pageSize,
    skip,
  });

  let motionsWritten = 0;
  if (motions.length > 0) {
    const batch = normalizeMotions(motions);
    const upsert = await upsertBatch(db, batch);
    motionsWritten = upsert.inserted + upsert.updated;
  }

  const nextSkip = skip + motions.length;
  // Persist progress even on a zero-row page so a resume does not
  // re-fetch the tail.
  await recordCatchupProgress(db, {
    nextSkip,
    pagesDelta: 1,
    motionsDelta: motions.length,
    now: now(),
  });

  const completed = motions.length < pageSize;
  if (completed) {
    await recordCatchupCompleted(db, { now: now() });
  }

  return { motionsWritten, rowsOnPage: motions.length, completed, nextSkip };
}

/**
 * One invocation of catch-up. Reads catchup_next_skip from state,
 * paginates forward, writes batches to D1, updates state after each
 * page. Returns summary for the HTTP response and for tests.
 *
 * Idempotency: upsertBatch is version-guarded (gewijzigd_op newer wins),
 * so a resumed or repeated run never regresses or duplicates data.
 */
export async function runCatchup(
  db: IngestDB,
  opts: CatchupOptions = {},
): Promise<CatchupResult> {
  const now = opts.now ?? (() => new Date().toISOString());
  const pageSize = opts.pageSize ?? 250;
  const maxPages = opts.maxPages ?? 300;

  const state = await readState(db);
  if (state.catchup_completed_at) {
    // Already done. Reflect the finished state without doing any work.
    return {
      pagesFetched: 0,
      motionsWritten: 0,
      completed: true,
      nextSkip: state.catchup_next_skip ?? 0,
    };
  }

  // First-time start: stamp catchup_started_at if not already set. The
  // state helper is a no-op when the row already carries a start time,
  // so resuming never overwrites the original start.
  await recordCatchupStart(db, { now: now() });

  let skip = state.catchup_next_skip ?? 0;
  let pagesFetched = 0;
  let motionsWritten = 0;

  for (let i = 0; i < maxPages; i += 1) {
    const page = await processCatchupPage(db, skip, { ...opts, pageSize, now });
    pagesFetched += 1;
    motionsWritten += page.motionsWritten;
    skip = page.nextSkip;

    if (page.completed) {
      return { pagesFetched, motionsWritten, completed: true, nextSkip: skip };
    }
  }

  // Hit maxPages without exhausting the source. Leave completed=false
  // so a follow-up invocation resumes from where we stopped.
  return { pagesFetched, motionsWritten, completed: false, nextSkip: skip };
}
