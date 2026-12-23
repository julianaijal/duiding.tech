// Cloudflare Worker — duiding.tech near-real-time ingest.
// Deliverable 1 (this file): stub only — a parseable entry point so
// `wrangler deploy` works and the cron trigger fires harmlessly.
// Deliverable 2 adds the OData fetch, D1 upsert and watermark logic.

export interface Env {
  INGEST_DB: D1Database;
}

export default {
  async scheduled(_event: ScheduledEvent, _env: Env, _ctx: ExecutionContext): Promise<void> {
    // No-op until deliverable 2 lands.
  },

  async fetch(_request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
    return new Response("duiding-politiek-ingest: scaffolding only — endpoints land in deliverable 3.\n", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<Env>;
