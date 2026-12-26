import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyStaleness } from "./staleness.mjs";

const now = new Date("2026-12-26T12:00:00Z");

test("fresh when inside threshold", () => {
  const r = classifyStaleness("2026-12-25T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
  assert.equal(r.ageHours, 24);
  assert.equal(r.fetchedAt, "2026-12-25T12:00:00Z");
});

test("stale when past threshold", () => {
  const r = classifyStaleness("2026-12-23T12:00:00Z", now, 48);
  assert.equal(r.state, "stale");
  assert.equal(r.ageHours, 72);
});

test("exactly at threshold boundary stays fresh", () => {
  const r = classifyStaleness("2026-12-24T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
});

test("unknown when fetchedAt is null", () => {
  const r = classifyStaleness(null, now, 48);
  assert.equal(r.state, "unknown");
  assert.equal(r.ageHours, null);
});

test("unknown when fetchedAt is undefined", () => {
  const r = classifyStaleness(undefined, now, 48);
  assert.equal(r.state, "unknown");
});

test("future fetchedAt classified fresh with zero age", () => {
  const r = classifyStaleness("2026-12-27T12:00:00Z", now, 48);
  assert.equal(r.state, "fresh");
  assert.equal(r.ageHours, 0);
});

test("invalid date string returns unknown", () => {
  const r = classifyStaleness("not-a-date", now, 48);
  assert.equal(r.state, "unknown");
});
