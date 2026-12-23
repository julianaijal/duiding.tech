import { describe, expect, it } from "vitest";
import {
  computeStatus,
  handleStatusRequest,
  INGEST_INTERVAL_SECONDS,
  STALE_MIN_SECONDS,
} from "../src/status.js";
import { recordSuccess, recordError } from "../src/state.js";
import { createTestDb } from "./helpers/db.js";
import type { PipelineState } from "../src/types.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");

function state(overrides: Partial<PipelineState> = {}): PipelineState {
  return {
    watermark: null,
    last_success_at: null,
    last_error_at: null,
    last_error_msg: null,
    last_run_entries: null,
    runs_count: 0,
    ...overrides,
  };
}

describe("computeStatus (pure)", () => {
  it("flags stale when no successful run has happened yet", () => {
    const r = computeStatus(state(), NOW);
    expect(r.stale).toBe(true);
    expect(r.heartbeatSeconds).toBeNull();
    expect(r.lagSeconds).toBeNull();
  });

  it("returns lagSeconds and heartbeatSeconds as non-negative integers", () => {
    const r = computeStatus(
      state({
        watermark: "2026-12-23T11:00:00.000Z",
        last_success_at: "2026-12-23T11:55:00.000Z",
      }),
      NOW,
    );
    expect(r.heartbeatSeconds).toBe(300);
    expect(r.lagSeconds).toBe(3600);
    expect(r.stale).toBe(false);
  });

  it("clamps negative differences (clock skew) to zero", () => {
    const r = computeStatus(
      state({ last_success_at: "2026-12-23T12:00:01.000Z" }),
      NOW,
    );
    expect(r.heartbeatSeconds).toBe(0);
  });

  it("flags stale when heartbeat exceeds max(STALE_MIN, 2*interval)", () => {
    const threshold = Math.max(STALE_MIN_SECONDS, 2 * INGEST_INTERVAL_SECONDS);
    const lastSuccess = new Date(NOW - (threshold + 1) * 1000).toISOString();
    const r = computeStatus(state({ last_success_at: lastSuccess }), NOW);
    expect(r.stale).toBe(true);
  });

  it("is NOT stale when heartbeat is exactly 1 second below the threshold", () => {
    const threshold = Math.max(STALE_MIN_SECONDS, 2 * INGEST_INTERVAL_SECONDS);
    const lastSuccess = new Date(NOW - (threshold - 1) * 1000).toISOString();
    const r = computeStatus(state({ last_success_at: lastSuccess }), NOW);
    expect(r.stale).toBe(false);
  });

  it("long lagSeconds with fresh heartbeat is NOT stale (quiet source != broken pipeline)", () => {
    const r = computeStatus(
      state({
        watermark: "2025-01-01T00:00:00.000Z",
        last_success_at: "2026-12-23T11:59:00.000Z",
      }),
      NOW,
    );
    expect(r.lagSeconds).toBeGreaterThan(1_000_000);
    expect(r.heartbeatSeconds).toBe(60);
    expect(r.stale).toBe(false);
  });

  it("includes the error fields verbatim", () => {
    const r = computeStatus(
      state({
        last_error_at: "2026-12-23T11:58:00.000Z",
        last_error_msg: "HTTP 500 Internal Server Error",
        runs_count: 42,
        last_run_entries: 250,
      }),
      NOW,
    );
    expect(r.lastErrorAt).toBe("2026-12-23T11:58:00.000Z");
    expect(r.lastErrorMsg).toBe("HTTP 500 Internal Server Error");
    expect(r.runsCount).toBe(42);
    expect(r.lastRunEntries).toBe(250);
  });
});

describe("handleStatusRequest (HTTP)", () => {
  it("GET /status returns 200 JSON with the status shape", async () => {
    const { db } = createTestDb();
    await recordSuccess(db, {
      watermark: "2026-12-23T11:00:00.000Z",
      entries: 250,
      now: "2026-12-23T11:55:00.000Z",
    });
    const res = await handleStatusRequest(
      new Request("http://localhost/status"),
      db,
      NOW,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { watermark: string; stale: boolean };
    expect(body.watermark).toBe("2026-12-23T11:00:00.000Z");
    expect(body.stale).toBe(false);
  });

  it("surfaces errors recorded in state", async () => {
    const { db } = createTestDb();
    await recordError(db, { message: "boom", now: "2026-12-23T11:58:00.000Z" });
    const res = await handleStatusRequest(
      new Request("http://localhost/status"),
      db,
      NOW,
    );
    const body = (await res.json()) as { lastErrorMsg: string; stale: boolean };
    expect(body.lastErrorMsg).toBe("boom");
    expect(body.stale).toBe(true); // never had a success → stale
  });

  it("405 for non-GET/HEAD methods", async () => {
    const { db } = createTestDb();
    const res = await handleStatusRequest(
      new Request("http://localhost/status", { method: "POST" }),
      db,
      NOW,
    );
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
  });

  it("HEAD is allowed (returns same body headers)", async () => {
    const { db } = createTestDb();
    const res = await handleStatusRequest(
      new Request("http://localhost/status", { method: "HEAD" }),
      db,
      NOW,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
  });
});
