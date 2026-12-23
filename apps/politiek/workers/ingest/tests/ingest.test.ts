import { describe, expect, it } from "vitest";
import { runIngest } from "../src/ingest.js";
import { readState } from "../src/state.js";
import { createTestDb } from "./helpers/db.js";
import { makeBesluit, makeMotion, makeStemming } from "./helpers/fixtures.js";

const ISO_NOW = "2026-12-23T01:00:00.000Z";

function fakeFetchReturning(motions: unknown[]) {
  return (async () => new Response(
    JSON.stringify({ value: motions }),
    { status: 200, headers: { "content-type": "application/json" } },
  )) as typeof fetch;
}

describe("runIngest", () => {
  it("fetches, upserts and advances the watermark on success", async () => {
    const { db } = createTestDb();
    const fetchImpl = fakeFetchReturning([
      makeMotion({
        id: "m-1",
        gewijzigd_op: "2026-12-22T10:00:00.000+01:00",
        besluiten: [
          makeBesluit({ stemmingen: [makeStemming({ Soort: "Voor" })] }),
        ],
      }),
    ]);
    const result = await runIngest(db, { fetchImpl, sleep: async () => {}, now: () => ISO_NOW });
    expect(result.fetched).toBe(1);
    expect(result.watermark).toBe("2026-12-22T10:00:00.000+01:00");

    const state = await readState(db);
    expect(state.watermark).toBe("2026-12-22T10:00:00.000+01:00");
    expect(state.last_success_at).toBe(ISO_NOW);
    expect(state.last_error_at).toBeNull();
    expect(state.runs_count).toBe(1);
  });

  it("does NOT advance the watermark on fetch failure", async () => {
    const { db } = createTestDb();
    const fetchImpl = (async () =>
      new Response("", { status: 500 })
    ) as typeof fetch;
    await expect(
      runIngest(db, { fetchImpl, sleep: async () => {}, maxAttempts: 1, now: () => ISO_NOW }),
    ).rejects.toThrow();

    const state = await readState(db);
    expect(state.watermark).toBeNull();
    expect(state.last_success_at).toBeNull();
    expect(state.last_error_at).toBe(ISO_NOW);
    expect(state.last_error_msg).toContain("500");
  });

  it("preserves the previous watermark across a failed run", async () => {
    const { db } = createTestDb();
    const okFetch = fakeFetchReturning([
      makeMotion({ id: "m-1", gewijzigd_op: "2026-12-22T08:00:00.000+01:00" }),
    ]);
    await runIngest(db, { fetchImpl: okFetch, sleep: async () => {}, now: () => ISO_NOW });

    const failFetch = (async () => new Response("", { status: 500 })) as typeof fetch;
    await expect(
      runIngest(db, { fetchImpl: failFetch, sleep: async () => {}, maxAttempts: 1, now: () => ISO_NOW }),
    ).rejects.toThrow();

    const state = await readState(db);
    expect(state.watermark).toBe("2026-12-22T08:00:00.000+01:00");
    expect(state.last_error_at).toBe(ISO_NOW);
  });

  it("a rerun with the same data is a no-op (0 inserted, 0 updated)", async () => {
    const { db } = createTestDb();
    const motions = [
      makeMotion({
        id: "m-1",
        gewijzigd_op: "2026-12-22T10:00:00.000+01:00",
        besluiten: [makeBesluit({ stemmingen: [makeStemming({ Soort: "Voor" })] })],
      }),
    ];
    const first = await runIngest(db, { fetchImpl: fakeFetchReturning(motions), sleep: async () => {} });
    expect(first.inserted).toBeGreaterThan(0);

    const second = await runIngest(db, { fetchImpl: fakeFetchReturning(motions), sleep: async () => {} });
    expect(second.inserted).toBe(0);
    expect(second.updated).toBe(0);
    expect(second.unchanged).toBeGreaterThan(0);
  });
});
