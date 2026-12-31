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
  const page = await processCatchupPage(env.INGEST_DB, skip);
  // Ack unconditionally: processCatchupPage is idempotent via
  // upsertBatch's version guard, so a retry of a partially-written
  // page can only no-op its already-written rows.
  message.ack();
  if (!page.completed) {
    await env.CATCHUP_QUEUE.send({ skip: page.nextSkip });
  }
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
