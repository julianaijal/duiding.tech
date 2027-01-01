// Status endpoint logic. Pure function + HTTP handler.
// Consumed by the GitHub Actions monitor workflow (deliverable 5) and by
// the build-on-change workflow (deliverable 4).
//
// The field names mirror the phase-1 OData live-poll prototype so switching
// consumers between phase-1 and phase-2 is a hostname change, nothing more.

import type { IngestDB } from "./db.js";
import { readState } from "./state.js";
import type { PipelineState } from "./types.js";

/** Cron fires every 5 minutes. Keep in sync with wrangler.toml. */
export const INGEST_INTERVAL_SECONDS = 300;

/** Minimum heartbeat window regardless of interval: 10 minutes. */
export const STALE_MIN_SECONDS = 600;

export interface StatusResponse {
  watermark: string | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastErrorMsg: string | null;
  lastRunEntries: number | null;
  runsCount: number;
  heartbeatSeconds: number | null;
  lagSeconds: number | null;
  stale: boolean;
  intervalSeconds: number;
  // Catch-up progress (DEC-006). Null until the first catch-up run,
  // or if migration 0003 has not been applied yet.
  catchupStartedAt: string | null;
  catchupCompletedAt: string | null;
  catchupNextSkip: number | null;
  catchupPagesFetched: number | null;
  catchupMotionsWritten: number | null;
  /** Wall-clock of the most recent catch-up page write. NULL while no
   *  catch-up has started, when the current catch-up began before
   *  migration 0004, or when no page has been written yet. */
  catchupLastProgressAt: string | null;
}

/**
 * Computes the status JSON from a snapshot of pipeline state and the
 * current time. Pure: no I/O, no hidden clock reads.
 */
export function computeStatus(
  state: PipelineState,
  nowMs: number,
  intervalSeconds: number = INGEST_INTERVAL_SECONDS,
): StatusResponse {
  const heartbeatSeconds = diffSeconds(nowMs, state.last_success_at);
  const lagSeconds = diffSeconds(nowMs, state.watermark);
  const staleThreshold = Math.max(STALE_MIN_SECONDS, intervalSeconds * 2);
  const stale = heartbeatSeconds === null || heartbeatSeconds >= staleThreshold;

  return {
    watermark: state.watermark,
    lastSuccessAt: state.last_success_at,
    lastErrorAt: state.last_error_at,
    lastErrorMsg: state.last_error_msg,
    lastRunEntries: state.last_run_entries,
    runsCount: state.runs_count,
    heartbeatSeconds,
    lagSeconds,
    stale,
    intervalSeconds,
    catchupStartedAt: state.catchup_started_at ?? null,
    catchupCompletedAt: state.catchup_completed_at ?? null,
    catchupNextSkip: state.catchup_next_skip ?? null,
    catchupPagesFetched: state.catchup_pages_fetched ?? null,
    catchupMotionsWritten: state.catchup_motions_written ?? null,
    catchupLastProgressAt: state.catchup_last_progress_at ?? null,
  };
}

function diffSeconds(nowMs: number, iso: string | null): number | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  return Math.max(0, Math.round((nowMs - then) / 1000));
}

/** HTTP handler: GET /status → 200 JSON, 405 for other methods. */
export async function handleStatusRequest(
  request: Request,
  db: IngestDB,
  nowMs: number = Date.now(),
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: { "content-type": "application/json", allow: "GET, HEAD" },
    });
  }
  const state = await readState(db);
  const body = computeStatus(state, nowMs);
  return new Response(JSON.stringify(body, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
