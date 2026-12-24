import { describe, expect, it } from "vitest";
import { normalizeMotions } from "../src/transform.js";
import { upsertBatch } from "../src/upsert.js";
import { createTestDb } from "./helpers/db.js";
import { makeBesluit, makeMotion, makeStemming } from "./helpers/fixtures.js";

function makeStandardMotion(overrides: {
  id?: string;
  gewijzigd_op?: string;
} = {}) {
  return makeMotion({
    id: overrides.id,
    gewijzigd_op: overrides.gewijzigd_op,
    besluiten: [
      makeBesluit({
        id: `${overrides.id ?? "motion-1"}-besluit`,
        stemmingen: [
          makeStemming({ Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 26, Soort: "Voor" }),
          makeStemming({ Id: "s2", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 22, Soort: "Tegen" }),
        ],
      }),
    ],
  });
}

describe("upsertBatch", () => {
  it("inserts a fresh batch and counts rows", async () => {
    const { db, raw } = createTestDb();
    const batch = normalizeMotions([
      makeStandardMotion({ id: "m-1" }),
      makeStandardMotion({ id: "m-2" }),
    ]);
    const result = await upsertBatch(db, batch);

    expect(result.fetched).toBe(2);
    expect(result.inserted).toBeGreaterThan(0);
    expect(result.updated).toBe(0);
    expect(result.unchanged).toBe(0);
    expect(result.watermark).toBe("2026-12-22T10:00:00.000+01:00");

    const motions = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    const votes = raw.prepare("SELECT COUNT(*) AS c FROM votes").get() as { c: number };
    const factions = raw.prepare("SELECT COUNT(*) AS c FROM factions_per_vote").get() as { c: number };
    expect(motions.c).toBe(2);
    expect(votes.c).toBe(2);
    expect(factions.c).toBe(4);
  });

  it("rerun with the same data is idempotent", async () => {
    const { db, raw } = createTestDb();
    const batch = normalizeMotions([makeStandardMotion({ id: "m-1" })]);

    const first = await upsertBatch(db, batch);
    expect(first.inserted + first.updated).toBeGreaterThan(0);

    const second = await upsertBatch(db, batch);
    expect(second.inserted).toBe(0);
    expect(second.updated).toBe(0);
    expect(second.unchanged).toBe(first.inserted + first.updated);

    const motions = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    expect(motions.c).toBe(1);
  });

  it("newer version overwrites, older version is skipped", async () => {
    const { db, raw } = createTestDb();

    await upsertBatch(db, normalizeMotions([
      makeStandardMotion({ id: "m-1", gewijzigd_op: "2026-12-22T09:00:00.000+01:00" }),
    ]));

    const newer = await upsertBatch(db, normalizeMotions([
      makeMotion({ id: "m-1", gewijzigd_op: "2026-12-22T10:00:00.000+01:00", titel: "Herzien" }),
    ]));
    expect(newer.updated).toBeGreaterThan(0);
    const updated = raw.prepare("SELECT titel FROM motions WHERE id = ?").get("m-1") as { titel: string };
    expect(updated.titel).toBe("Herzien");

    const older = await upsertBatch(db, normalizeMotions([
      makeMotion({ id: "m-1", gewijzigd_op: "2026-12-22T08:00:00.000+01:00", titel: "OUDE" }),
    ]));
    expect(older.updated).toBe(0);
    expect(older.unchanged).toBe(1);
    const stillNewer = raw.prepare("SELECT titel FROM motions WHERE id = ?").get("m-1") as { titel: string };
    expect(stillNewer.titel).toBe("Herzien");
  });

  it("marks withdrawn motions as soft-deleted and keeps votes active", async () => {
    const { db, raw } = createTestDb();

    await upsertBatch(db, normalizeMotions([makeStandardMotion({ id: "m-1" })]));

    const withdrawn = makeMotion({
      id: "m-1",
      gewijzigd_op: "2026-12-23T09:00:00.000+01:00",
      verwijderd: true,
      besluiten: [
        makeBesluit({
          id: "m-1-besluit",
          stemmingen: [
            makeStemming({ Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 26, Soort: "Voor" }),
            makeStemming({ Id: "s2", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 22, Soort: "Tegen" }),
          ],
        }),
      ],
    });
    await upsertBatch(db, normalizeMotions([withdrawn]));

    const motion = raw.prepare("SELECT verwijderd FROM motions WHERE id = ?").get("m-1") as { verwijderd: number };
    expect(motion.verwijderd).toBe(1);

    const vote = raw.prepare("SELECT verwijderd FROM votes WHERE motion_id = ?").get("m-1") as { verwijderd: number };
    expect(vote.verwijderd).toBe(0);

    const factions = raw.prepare("SELECT COUNT(*) AS c FROM factions_per_vote").get() as { c: number };
    expect(factions.c).toBe(2);
  });

  it("handles a motion without any besluiten", async () => {
    const { db, raw } = createTestDb();
    const batch = normalizeMotions([makeMotion({ id: "m-no-vote", besluiten: [] })]);
    const result = await upsertBatch(db, batch);

    expect(result.fetched).toBe(1);
    expect(result.inserted).toBe(1);
    const motions = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    expect(motions.c).toBe(1);
    const votes = raw.prepare("SELECT COUNT(*) AS c FROM votes").get() as { c: number };
    expect(votes.c).toBe(0);
  });

  it("maxGewijzigdOp is the newest value across all motions", async () => {
    const { db } = createTestDb();
    const batch = normalizeMotions([
      makeStandardMotion({ id: "m-1", gewijzigd_op: "2026-12-20T00:00:00.000+01:00" }),
      makeStandardMotion({ id: "m-2", gewijzigd_op: "2026-12-22T10:00:00.000+01:00" }),
      makeStandardMotion({ id: "m-3", gewijzigd_op: "2026-12-21T00:00:00.000+01:00" }),
    ]);
    const result = await upsertBatch(db, batch);
    expect(result.watermark).toBe("2026-12-22T10:00:00.000+01:00");
  });

  // Regression: issue #57. A 250-motion batch built a WHERE id IN (?,?,...)
  // with 250 placeholders, which exceeds D1's per-statement bind limit (100)
  // and crashed every production run with
  //   D1_ERROR: too many SQL variables at offset 250
  it("upserts a 250-motion batch under D1's per-statement bind limit", async () => {
    const { db, raw } = createTestDb({ maxBindParams: 100 });
    const motions = Array.from({ length: 250 }, (_, i) =>
      makeStandardMotion({ id: `m-${String(i).padStart(3, "0")}` }),
    );
    const batch = normalizeMotions(motions);

    const result = await upsertBatch(db, batch);

    expect(result.fetched).toBe(250);
    expect(result.inserted).toBe(500); // 250 motions + 250 votes
    expect(result.updated).toBe(0);
    expect(result.unchanged).toBe(0);

    const motionCount = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    const voteCount = raw.prepare("SELECT COUNT(*) AS c FROM votes").get() as { c: number };
    const factionCount = raw.prepare("SELECT COUNT(*) AS c FROM factions_per_vote").get() as { c: number };
    expect(motionCount.c).toBe(250);
    expect(voteCount.c).toBe(250);
    expect(factionCount.c).toBe(500); // 2 factions per vote
  });

  // Regression: issue #57, second symptom. After chunking SELECTs below the
  // per-statement bind limit, the pilot still failed at offset 264 because
  // the single db.batch(statements) call bundled ~250 motion statements +
  // ~250 vote statements + ~250 faction-deletes + ~4,000 faction-inserts in
  // one call, and D1 enforces an additional cap on the number of statements
  // (or cumulative bound variables) per batch. The fix chunks the write
  // batch at D1_BATCH_LIMIT (50) statements per db.batch() call.
  it("upserts a 250-motion batch under D1's per-batch statement limit", async () => {
    const { db, raw } = createTestDb({
      maxBindParams: 100,
      // Tight-but-realistic cap: production fired at offset 250/264, so any
      // value in that range reproduces the bug. Pick 100 so the test fails
      // on the pre-fix code at the very first batch of ~500 motion+vote
      // statements, not somewhere subtly later.
      maxBatchStatements: 100,
    });
    const motions = Array.from({ length: 250 }, (_, i) =>
      makeStandardMotion({ id: `m-${String(i).padStart(3, "0")}` }),
    );
    const batch = normalizeMotions(motions);

    const result = await upsertBatch(db, batch);

    expect(result.fetched).toBe(250);
    expect(result.inserted).toBe(500);
    expect(result.updated).toBe(0);

    const motionCount = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    const voteCount = raw.prepare("SELECT COUNT(*) AS c FROM votes").get() as { c: number };
    const factionCount = raw.prepare("SELECT COUNT(*) AS c FROM factions_per_vote").get() as { c: number };
    expect(motionCount.c).toBe(250);
    expect(voteCount.c).toBe(250);
    expect(factionCount.c).toBe(500);
  });

  // Regression: issue #57, third symptom. After chunking the write batch at
  // 50 statements the deployed Worker still failed with
  //   D1_ERROR: too many SQL variables at offset 250: SQLITE_ERROR
  // because D1's per-batch limit is on cumulative bound-parameters across
  // all statements in the batch, not on statement count. 50 statements with
  // 15 binds each is 750 cumulative binds — well over the 250 ceiling the
  // error offset reports. Fix: chunk by cumulative bind count.
  it("upserts a 250-motion batch under D1's cumulative per-batch bind limit", async () => {
    const { db, raw } = createTestDb({
      maxBindParams: 100,
      // Production observed the error at offset 250. Use 250 here so the
      // test fails on a pre-fix build that only chunks by statement count.
      maxBatchBindParams: 250,
    });
    const motions = Array.from({ length: 250 }, (_, i) =>
      makeStandardMotion({ id: `m-${String(i).padStart(3, "0")}` }),
    );
    const batch = normalizeMotions(motions);

    const result = await upsertBatch(db, batch);

    expect(result.fetched).toBe(250);
    expect(result.inserted).toBe(500);
    expect(result.updated).toBe(0);

    const motionCount = raw.prepare("SELECT COUNT(*) AS c FROM motions").get() as { c: number };
    const voteCount = raw.prepare("SELECT COUNT(*) AS c FROM votes").get() as { c: number };
    const factionCount = raw.prepare("SELECT COUNT(*) AS c FROM factions_per_vote").get() as { c: number };
    expect(motionCount.c).toBe(250);
    expect(voteCount.c).toBe(250);
    expect(factionCount.c).toBe(500);
  });
});
