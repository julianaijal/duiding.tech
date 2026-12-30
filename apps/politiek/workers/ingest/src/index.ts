// Cloudflare Worker — duiding.tech near-real-time ingest.
// Cron fires every 5 minutes (see wrangler.toml), triggers one ingest pass.
// HTTP surface:
//   GET  /status   — pipeline health JSON, read by the monitor workflow.
//   POST /catchup  — historical bulk-load (DEC-006), guarded by shared
//                    secret header. Returns one invocation's progress;
//                    the caller workflow loops until completed=true.

import { runCatchup } from "./catchup.js";
import { runIngest } from "./ingest.js";
import { handleStatusRequest } from "./status.js";

export interface Env {
  INGEST_DB: D1Database;
  /** Shared secret for POST /catchup. Set via `wrangler secret put
   * CATCHUP_SECRET`. Absent → endpoint returns 500 (fail closed). */
  CATCHUP_SECRET?: string;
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
} satisfies ExportedHandler<Env>;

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
    const result = await runCatchup(env.INGEST_DB);
    return new Response(JSON.stringify(result, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("catchup run failed:", message);
    return jsonError(500, `Catchup failed: ${message}`);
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
