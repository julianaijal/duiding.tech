// Cloudflare Worker — duiding.tech near-real-time ingest.
// Cron fires every 5 minutes (see wrangler.toml), triggers one ingest pass.
// HTTP surface: GET /status for the monitor workflow; everything else 404s.

import { runIngest } from "./ingest.js";
import { handleStatusRequest } from "./status.js";

export interface Env {
  INGEST_DB: D1Database;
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
    return new Response("Not Found\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<Env>;
