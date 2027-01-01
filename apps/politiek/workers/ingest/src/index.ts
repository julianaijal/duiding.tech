// Cloudflare Worker — duiding.tech near-real-time ingest.
// Cron fires every 5 minutes (see wrangler.toml), triggers one ingest pass.
// HTTP surface:
//   GET  /status   — pipeline health JSON, read by the monitor workflow.
//   POST /catchup  — historical bulk-load (DEC-006), guarded by shared
//                    secret header. Enqueues the first page on the
//                    catchup queue and returns. The consumer picks up
//                    each message, processes one page, and enqueues
//                    the next until the source is exhausted.

import { processCatchupPage } from "./catchup.js";
import { runIngest } from "./ingest.js";
import { readState, recordCatchupStart } from "./state.js";
import { handleStatusRequest } from "./status.js";
import type { CatchupMessage } from "./types.js";
import { runCatchupWatchdog } from "./watchdog.js";

export interface Env {
  INGEST_DB: D1Database;
  /** Shared secret for POST /catchup. Set via `wrangler secret put
   * CATCHUP_SECRET`. Absent → endpoint returns 500 (fail closed). */
  CATCHUP_SECRET?: string;
  /** Queue producer binding for catchup page messages. */
  CATCHUP_QUEUE: Queue<CatchupMessage>;
}

export default {
  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(
      runIngest(env.INGEST_DB).catch((err) => {
        console.error("ingest run failed:", err);
      }),
    );
    // Catch-up watchdog: costs one extra D1 read per cron fire when no
    // catch-up is in flight, one D1 read + one queue send when a stall
    // is detected. Does not block the delta-ingest above.
    ctx.waitUntil(
      runCatchupWatchdog(env.INGEST_DB, env.CATCHUP_QUEUE)
        .then((result) => {
          if (result.action === "nudged") {
            console.log("catchup watchdog:", result.reason);
          }
        })
        .catch((err) => {
          console.error("catchup watchdog failed:", err);
        }),
    );
  },

  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/status") {
      return handleStatusRequest(request, env.INGEST_DB);
    }
    if (url.pathname === "/catchup") {
      return handleCatchupRequest(request, env);
    }
    return new Response("Not Found\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },

  async queue(
    batch: MessageBatch<CatchupMessage>,
    env: Env,
    _ctx: ExecutionContext,
  ): Promise<void> {
    // max_batch_size=1 in wrangler.toml, but iterate anyway so a future
    // batch-size bump needs no code change here.
    for (const message of batch.messages) {
      await handleCatchupMessage(message, env);
    }
  },
} satisfies ExportedHandler<Env, CatchupMessage>;

async function handleCatchupMessage(
  message: Message<CatchupMessage>,
  env: Env,
): Promise<void> {
  const { skip } = message.body;
  try {
    const page = await processCatchupPage(env.INGEST_DB, skip);
    // Enqueue the next page BEFORE ack so a failed send() retries this
    // whole message (processing is idempotent via upsertBatch's version
    // guard). The 2026-12-31 silent stall at skip=36500 traced back to
    // an ack-before-enqueue ordering that dropped the chain on a single
    // failed send with no retry. The scheduled watchdog is a further
    // backstop for failure modes outside this function's reach.
    if (!page.completed) {
      await env.CATCHUP_QUEUE.send({ skip: page.nextSkip });
    }
    message.ack();
  } catch (err) {
    if (isD1CapacityError(err)) {
      // D1 Free-tier caps (daily 100k row writes, 5 GB per database)
      // do not resolve within Cloudflare's queue retry window. Retrying
      // only burns budget and fills the tail log with the same error.
      // Ack without enqueuing: the chain pauses here, and the scheduled
      // watchdog re-nudges on every 5-min cron, which becomes a
      // successful enqueue as soon as the cap resets (midnight UTC for
      // daily writes, or an operator action for the storage cap).
      console.log(
        "catchup paused: D1 capacity exhausted at skip=",
        skip,
        "-",
        err instanceof Error ? err.message : String(err),
      );
      message.ack();
      return;
    }
    throw err;
  }
}

/**
 * True for errors D1 throws when a Free-tier cap blocks a write. Matches
 * the two known wordings as of 01-01-2027:
 *   "D1_ERROR: Exceeded maximum DB size" (storage cap)
 *   "Your account has exceeded D1's free tier daily row write limit"
 *   (daily row-write cap, error code 7500)
 * A simple substring test is deliberate: the Worker runtime does not
 * surface Cloudflare's numeric error codes on D1 exceptions, so matching
 * on wording is the contract we have. Widened generously so a minor
 * wording tweak on Cloudflare's side still classifies correctly.
 */
export function isD1CapacityError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  if (!message.includes("D1")) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("exceeded") ||
    lower.includes("maximum db size") ||
    lower.includes("daily") ||
    lower.includes("limit")
  );
}

async function handleCatchupRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonError(405, "Method Not Allowed", { allow: "POST" });
  }
  if (!env.CATCHUP_SECRET) {
    // Fail closed: if the secret is not configured, refuse rather than
    // expose an unguarded bulk-load endpoint.
    return jsonError(500, "CATCHUP_SECRET is not configured");
  }
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.CATCHUP_SECRET}`;
  if (!constantTimeEquals(auth, expected)) {
    return jsonError(401, "Unauthorized");
  }

  try {
    const state = await readState(env.INGEST_DB);
    if (state.catchup_completed_at) {
      // Already done. Idempotent: do not enqueue, surface current state.
      return new Response(
        JSON.stringify(
          {
            enqueued: false,
            completed: true,
            resumedFromSkip: state.catchup_next_skip ?? 0,
          },
          null,
          2,
        ),
        {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
          },
        },
      );
    }
    // Stamp catchup_started_at so the start timestamp reflects operator
    // intent, not the delivery time of the first message. Helper is a
    // no-op when the row already carries a start time, so re-POSTing to
    // /catchup after a resume does not overwrite the original start.
    await recordCatchupStart(env.INGEST_DB, { now: new Date().toISOString() });
    const resumeSkip = state.catchup_next_skip ?? 0;
    await env.CATCHUP_QUEUE.send({ skip: resumeSkip });
    return new Response(
      JSON.stringify(
        {
          enqueued: true,
          completed: false,
          resumedFromSkip: resumeSkip,
        },
        null,
        2,
      ),
      {
        status: 202,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("catchup enqueue failed:", message);
    return jsonError(500, `Catchup enqueue failed: ${message}`);
  }
}

function jsonError(
  status: number,
  message: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

/**
 * Constant-time string compare. Workers runtime does not expose
 * `crypto.timingSafeEqual`, so we do it manually. Short-circuiting on
 * length is standard: an attacker can learn length from headers anyway,
 * and bailing early on mismatched length avoids reading past either
 * string's end.
 */
function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
