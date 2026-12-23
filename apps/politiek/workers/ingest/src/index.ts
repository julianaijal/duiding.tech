// Cloudflare Worker — duiding.tech near-real-time ingest.
// Cron fires every 5 minutes (see wrangler.toml), triggers one ingest pass.
// HTTP endpoints for /status land in deliverable 3.

import { runIngest } from "./ingest.js";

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

  async fetch(_request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
    return new Response(
      "duiding-politiek-ingest: HTTP endpoints land in deliverable 3.\n",
      {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      },
    );
  },
} satisfies ExportedHandler<Env>;
