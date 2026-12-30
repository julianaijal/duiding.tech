import { describe, expect, it } from "vitest";
import { runCatchup } from "../src/catchup.js";
import { readState } from "../src/state.js";
import { createTestDb } from "./helpers/db.js";
import { makeBesluit, makeMotion, makeStemming } from "./helpers/fixtures.js";

const ISO_NOW = "2026-12-30T01:00:00.000Z";

// Build a fetch impl that returns a different page of motions per $skip
// value, so runCatchup's pagination advances through a scripted sequence.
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

describe("runCatchup", () => {
  it("paginates until the source is exhausted (short page = done)", async () => {
    const { db } = createTestDb();
    const pages = {
      0: [
        makeMotion({ id: "m-1", nummer: "NR-1", gewijzigd_op: "2026-01-01T00:00:00.000Z" }),
        makeMotion({ id: "m-2", nummer: "NR-2", gewijzigd_op: "2026-01-02T00:00:00.000Z" }),
      ],
      2: [
        makeMotion({ id: "m-3", nummer: "NR-3", gewijzigd_op: "2026-01-03T00:00:00.000Z" }),
      ],
    };
    const result = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 2,
      maxPages: 10,
      now: () => ISO_NOW,
    });

    expect(result.completed).toBe(true);
    expect(result.pagesFetched).toBe(2);
    expect(result.motionsWritten).toBe(3);
    expect(result.nextSkip).toBe(3);

    const state = await readState(db);
    expect(state.catchup_started_at).toBe(ISO_NOW);
    expect(state.catchup_completed_at).toBe(ISO_NOW);
    expect(state.catchup_next_skip).toBe(3);
    expect(state.catchup_pages_fetched).toBe(2);
    expect(state.catchup_motions_written).toBe(3);
  });

  it("stops at maxPages when the source is not yet exhausted and leaves completed=false", async () => {
    const { db } = createTestDb();
    const pages = {
      0: [makeMotion({ id: "m-1", nummer: "NR-1", gewijzigd_op: "2026-01-01T00:00:00.000Z" })],
      1: [makeMotion({ id: "m-2", nummer: "NR-2", gewijzigd_op: "2026-01-02T00:00:00.000Z" })],
      2: [makeMotion({ id: "m-3", nummer: "NR-3", gewijzigd_op: "2026-01-03T00:00:00.000Z" })],
    };
    const result = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 1,
      maxPages: 2,
      now: () => ISO_NOW,
    });

    expect(result.completed).toBe(false);
    expect(result.pagesFetched).toBe(2);
    expect(result.motionsWritten).toBe(2);
    expect(result.nextSkip).toBe(2);

    const state = await readState(db);
    expect(state.catchup_completed_at).toBeNull();
    expect(state.catchup_next_skip).toBe(2);
  });

  it("resumes from catchup_next_skip on a second invocation", async () => {
    const { db } = createTestDb();
    const pages = {
      0: [makeMotion({ id: "m-1", nummer: "NR-1", gewijzigd_op: "2026-01-01T00:00:00.000Z" })],
      1: [makeMotion({ id: "m-2", nummer: "NR-2", gewijzigd_op: "2026-01-02T00:00:00.000Z" })],
      2: [makeMotion({ id: "m-3", nummer: "NR-3", gewijzigd_op: "2026-01-03T00:00:00.000Z" })],
    };

    const first = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 1,
      maxPages: 2,
      now: () => "2026-12-30T01:00:00.000Z",
    });
    expect(first.completed).toBe(false);
    expect(first.nextSkip).toBe(2);

    // Second invocation: picks up at skip=2 and runs to completion.
    const second = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 1,
      maxPages: 10,
      now: () => "2026-12-30T02:00:00.000Z",
    });
    expect(second.completed).toBe(true);
    expect(second.pagesFetched).toBe(2); // page at skip=2 (1 motion) + page at skip=3 (empty)
    expect(second.motionsWritten).toBe(1);
    expect(second.nextSkip).toBe(3);

    const state = await readState(db);
    // catchup_started_at keeps the ORIGINAL start, not the resume time.
    expect(state.catchup_started_at).toBe("2026-12-30T01:00:00.000Z");
    expect(state.catchup_completed_at).toBe("2026-12-30T02:00:00.000Z");
    expect(state.catchup_pages_fetched).toBe(4);
    expect(state.catchup_motions_written).toBe(3);
  });

  it("is a no-op when catchup_completed_at is already set", async () => {
    const { db } = createTestDb();
    const pages = { 0: [makeMotion({ id: "m-1", nummer: "NR-1" })] };

    // First run completes.
    await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 250,
      maxPages: 10,
      now: () => ISO_NOW,
    });

    let fetchCalls = 0;
    const countingFetch = (async (...args: Parameters<typeof fetch>) => {
      fetchCalls += 1;
      return fakePagedFetch(pages)(...args);
    }) as typeof fetch;

    // Second run: already completed, so no fetch calls, no writes.
    const second = await runCatchup(db, {
      fetchImpl: countingFetch,
      sleep: async () => {},
      pageSize: 250,
      maxPages: 10,
      now: () => "2026-12-30T05:00:00.000Z",
    });
    expect(fetchCalls).toBe(0);
    expect(second.completed).toBe(true);
    expect(second.pagesFetched).toBe(0);
    expect(second.motionsWritten).toBe(0);
  });

  it("is idempotent across reruns on the same page (upsertBatch handles it)", async () => {
    const { db } = createTestDb();
    const pages = {
      0: [
        makeMotion({
          id: "m-1",
          nummer: "NR-1",
          gewijzigd_op: "2026-01-01T00:00:00.000Z",
          besluiten: [makeBesluit({ id: "b-1", stemmingen: [makeStemming({ Soort: "Voor" })] })],
        }),
      ],
    };

    // Run twice from scratch (reset completed state between runs via a
    // fresh db so we exercise the fetch path again).
    const first = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 1,
      maxPages: 10,
      now: () => ISO_NOW,
    });
    expect(first.motionsWritten).toBeGreaterThan(0);

    // Manually clear completed so runCatchup refetches.
    await db
      .prepare(`UPDATE pipeline_state SET catchup_completed_at = NULL, catchup_next_skip = 0 WHERE id = 1`)
      .run();

    const second = await runCatchup(db, {
      fetchImpl: fakePagedFetch(pages),
      sleep: async () => {},
      pageSize: 1,
      maxPages: 10,
      now: () => ISO_NOW,
    });
    // Page was re-fetched but upsertBatch sees the same gewijzigd_op and
    // writes nothing new.
    expect(second.pagesFetched).toBe(2); // one data page + one empty tail
    expect(second.motionsWritten).toBe(0);
  });
});
