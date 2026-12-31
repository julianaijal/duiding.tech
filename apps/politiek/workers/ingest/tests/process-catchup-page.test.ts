import { describe, expect, it } from "vitest";
import { processCatchupPage } from "../src/catchup.js";
import { readState } from "../src/state.js";
import { createTestDb } from "./helpers/db.js";
import { makeMotion } from "./helpers/fixtures.js";

const ISO_NOW = "2026-12-31T19:00:00.000Z";

function fakePagedFetch(pages: Record<number, unknown[]>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : (input instanceof URL ? input.href : input.url);
    const skip = Number(new URL(url).searchParams.get("$skip") ?? "0");
    const value = pages[skip] ?? [];
    return new Response(JSON.stringify({ value }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}

describe("processCatchupPage", () => {
  it("fetches at the given skip, writes motions, advances progress by one page", async () => {
    const { db } = createTestDb();
    const pages = {
      500: [
        makeMotion({ id: "m-501", nummer: "NR-501", gewijzigd_op: "2026-01-01T00:00:00.000Z" }),
        makeMotion({ id: "m-502", nummer: "NR-502", gewijzigd_op: "2026-01-02T00:00:00.000Z" }),
      ],
    };

    const page = await processCatchupPage(db, 500, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 2,
      now: () => ISO_NOW,
    });

    expect(page.completed).toBe(false);
    expect(page.rowsOnPage).toBe(2);
    expect(page.motionsWritten).toBe(2);
    expect(page.nextSkip).toBe(502);

    const state = await readState(db);
    // Does NOT stamp catchup_started_at. That is the producer's job.
    expect(state.catchup_started_at).toBeNull();
    expect(state.catchup_completed_at).toBeNull();
    expect(state.catchup_next_skip).toBe(502);
    expect(state.catchup_pages_fetched).toBe(1);
    expect(state.catchup_motions_written).toBe(2);
  });

  it("short page marks completed and stamps catchup_completed_at", async () => {
    const { db } = createTestDb();
    const pages = {
      100: [
        makeMotion({ id: "m-101", nummer: "NR-101", gewijzigd_op: "2026-01-01T00:00:00.000Z" }),
      ],
    };

    const page = await processCatchupPage(db, 100, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 2,
      now: () => ISO_NOW,
    });

    expect(page.completed).toBe(true);
    expect(page.rowsOnPage).toBe(1);
    expect(page.nextSkip).toBe(101);

    const state = await readState(db);
    expect(state.catchup_completed_at).toBe(ISO_NOW);
    expect(state.catchup_next_skip).toBe(101);
  });

  it("empty page marks completed and advances nextSkip by zero", async () => {
    const { db } = createTestDb();
    const pages = { 42: [] };

    const page = await processCatchupPage(db, 42, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 50,
      now: () => ISO_NOW,
    });

    expect(page.completed).toBe(true);
    expect(page.rowsOnPage).toBe(0);
    expect(page.motionsWritten).toBe(0);
    expect(page.nextSkip).toBe(42);

    const state = await readState(db);
    expect(state.catchup_completed_at).toBe(ISO_NOW);
    expect(state.catchup_next_skip).toBe(42);
    // Pages counter still advances even on an empty page: it is a
    // request that happened.
    expect(state.catchup_pages_fetched).toBe(1);
  });

  it("is idempotent across reruns on the same page", async () => {
    const { db } = createTestDb();
    const pages = {
      0: [
        makeMotion({ id: "m-1", nummer: "NR-1", gewijzigd_op: "2026-01-01T00:00:00.000Z" }),
      ],
    };
    const fetchImpl = fakePagedFetch(pages);

    await processCatchupPage(db, 0, { fetchImpl, sleep: async () => {}, pageSize: 2, now: () => ISO_NOW });
    await processCatchupPage(db, 0, { fetchImpl, sleep: async () => {}, pageSize: 2, now: () => ISO_NOW });

    const row = await db.prepare("SELECT COUNT(*) as n FROM motions").first<{ n: number }>();
    expect(row?.n).toBe(1);
  });
});
