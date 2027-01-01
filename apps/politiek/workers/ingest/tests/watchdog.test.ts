import { describe, expect, it } from "vitest";
import { recordCatchupCompleted, recordCatchupProgress, recordCatchupStart } from "../src/state.js";
import { runCatchupWatchdog } from "../src/watchdog.js";
import { createTestDb } from "./helpers/db.js";
import type { CatchupMessage } from "../src/types.js";

function fakeQueue(): { sent: CatchupMessage[]; queue: Queue<CatchupMessage> } {
  const sent: CatchupMessage[] = [];
  const queue = {
    async send(message: CatchupMessage): Promise<void> {
      sent.push(message);
    },
    async sendBatch(): Promise<void> {},
  } as unknown as Queue<CatchupMessage>;
  return { sent, queue };
}

describe("runCatchupWatchdog", () => {
  it("skips when no catch-up has started", async () => {
    const { db } = createTestDb();
    const { queue, sent } = fakeQueue();

    const result = await runCatchupWatchdog(db, queue, {
      now: () => "2026-12-31T20:00:00.000Z",
    });

    expect(result.action).toBe("skipped");
    expect(result.reason).toBe("no catch-up started");
    expect(sent).toHaveLength(0);
  });

  it("skips when catch-up is already completed", async () => {
    const { db } = createTestDb();
    await recordCatchupStart(db, { now: "2026-12-31T17:00:00.000Z" });
    await recordCatchupCompleted(db, { now: "2026-12-31T19:00:00.000Z" });
    const { queue, sent } = fakeQueue();

    const result = await runCatchupWatchdog(db, queue, {
      now: () => "2026-12-31T20:00:00.000Z",
    });

    expect(result.action).toBe("skipped");
    expect(result.reason).toBe("catch-up already completed");
    expect(sent).toHaveLength(0);
  });

  it("skips when progress is inside the stall threshold", async () => {
    const { db } = createTestDb();
    await recordCatchupStart(db, { now: "2026-12-31T17:00:00.000Z" });
    await recordCatchupProgress(db, {
      nextSkip: 250,
      pagesDelta: 1,
      motionsDelta: 250,
      now: "2026-12-31T19:55:00.000Z",
    });
    const { queue, sent } = fakeQueue();

    const result = await runCatchupWatchdog(db, queue, {
      stallThresholdSeconds: 600,
      now: () => "2026-12-31T20:00:00.000Z",
    });

    expect(result.action).toBe("skipped");
    expect(result.reason).toMatch(/under 600s threshold/);
    expect(sent).toHaveLength(0);
  });

  it("nudges when progress is older than the stall threshold", async () => {
    const { db } = createTestDb();
    await recordCatchupStart(db, { now: "2026-12-31T17:00:00.000Z" });
    await recordCatchupProgress(db, {
      nextSkip: 36500,
      pagesDelta: 146,
      motionsDelta: 36500,
      now: "2026-12-31T22:56:00.000Z",
    });
    const { queue, sent } = fakeQueue();

    const result = await runCatchupWatchdog(db, queue, {
      stallThresholdSeconds: 600,
      now: () => "2027-01-01T02:00:00.000Z",
    });

    expect(result.action).toBe("nudged");
    expect(result.enqueuedSkip).toBe(36500);
    expect(sent).toEqual([{ skip: 36500 }]);
  });

  it("falls back to started_at when last_progress_at is NULL", async () => {
    const { db } = createTestDb();
    // Deliberately do NOT call recordCatchupProgress: simulates a run
    // that started pre-0004 or crashed before its first page write.
    await recordCatchupStart(db, { now: "2026-12-31T17:00:00.000Z" });
    const { queue, sent } = fakeQueue();

    const result = await runCatchupWatchdog(db, queue, {
      stallThresholdSeconds: 600,
      now: () => "2026-12-31T18:00:00.000Z",
    });

    expect(result.action).toBe("nudged");
    expect(result.enqueuedSkip).toBe(0);
    expect(sent).toEqual([{ skip: 0 }]);
  });
});
