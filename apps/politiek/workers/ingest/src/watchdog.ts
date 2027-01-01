// Catch-up watchdog: detect a stalled queue chain and re-enqueue the
// next page so the backfill can resume without operator action.
//
// Context for the fix: on 2026-12-31 a catch-up drained to 36500 of
// 67170 rows and then sat silent for 12 hours. The queue consumer
// ack()s BEFORE enqueuing the next page, so a single failure between
// the two breaks the chain silently (message is ack-ed, next is never
// sent, no retry is scheduled). The consumer's ack-then-enqueue order
// has been tightened too, but some failure modes (Cloudflare incident,
// message delivered past retention, enqueue accepted but not honoured)
// still drop the chain. This module is the backstop: the scheduled
// handler calls runCatchupWatchdog on every cron fire, and whenever
// progress has stalled past `stallThresholdSeconds` the watchdog
// re-enqueues one message at catchup_next_skip. That message re-enters
// the normal consumer flow; the upsert is version-guarded so a
// duplicate page is a no-op.

import type { IngestDB } from "./db.js";
import { readState } from "./state.js";
import type { CatchupMessage } from "./types.js";

export interface WatchdogOptions {
  /** How long a catch-up may sit without progress before the watchdog
   *  nudges it. Default 600s (10 min) — safely larger than the typical
   *  1-page-per-minute cadence plus queue retry backoff, so a temporary
   *  hiccup is not mis-classified as a stall. */
  stallThresholdSeconds?: number;
  /** Overrides Date.now for deterministic tests. */
  now?: () => string;
}

export interface WatchdogResult {
  /** Watchdog action taken on this invocation. */
  action: "skipped" | "nudged";
  /** Human-readable reason; surfaced in console.log for the Worker's
   *  tail logs. */
  reason: string;
  /** Skip value the watchdog enqueued, or undefined when skipped. */
  enqueuedSkip?: number;
}

/**
 * Check pipeline_state for a stalled catch-up and, if one is found,
 * enqueue one CatchupMessage at catchup_next_skip to restart the chain.
 *
 * Idempotency: the worst case (watchdog nudges while the chain is in
 * fact still alive) is one duplicate page processed by the consumer.
 * upsertBatch is version-guarded, so duplicates do not corrupt data or
 * inflate counters in a user-visible way.
 */
export async function runCatchupWatchdog(
  db: IngestDB,
  queue: Queue<CatchupMessage>,
  opts: WatchdogOptions = {},
): Promise<WatchdogResult> {
  const thresholdSeconds = opts.stallThresholdSeconds ?? 600;
  const nowIso = (opts.now ?? (() => new Date().toISOString()))();
  const state = await readState(db);

  if (!state.catchup_started_at) {
    return { action: "skipped", reason: "no catch-up started" };
  }
  if (state.catchup_completed_at) {
    return { action: "skipped", reason: "catch-up already completed" };
  }

  // Prefer catchup_last_progress_at; fall back to catchup_started_at
  // when the column is NULL (pre-0004 catch-up in flight, or a run that
  // has not yet written its first page).
  const lastActivity = state.catchup_last_progress_at ?? state.catchup_started_at;
  const ageSeconds = (Date.parse(nowIso) - Date.parse(lastActivity)) / 1000;
  if (!Number.isFinite(ageSeconds)) {
    return { action: "skipped", reason: `unparseable timestamp ${lastActivity}` };
  }
  if (ageSeconds < thresholdSeconds) {
    return {
      action: "skipped",
      reason: `progress ${Math.round(ageSeconds)}s old, under ${thresholdSeconds}s threshold`,
    };
  }

  const nextSkip = state.catchup_next_skip ?? 0;
  await queue.send({ skip: nextSkip });
  return {
    action: "nudged",
    reason: `no progress in ${Math.round(ageSeconds)}s, re-enqueued skip=${nextSkip}`,
    enqueuedSkip: nextSkip,
  };
}
