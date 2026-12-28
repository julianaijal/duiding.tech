import test from "node:test";
import assert from "node:assert/strict";
import { annotateVote, krapRanking } from "./krap-ranking.mjs";

const mkItem = ({
  nummer,
  voor = 0,
  tegen = 0,
  niet = 0,
  besluitSoort = "Stemmen - aangenomen",
  gestartOp = "2026-12-01",
  withStemming = true,
} = {}) => ({
  nummer,
  gestartOp,
  stemmingen: withStemming
    ? [{ besluitSoort, zetelsVoor: voor, zetelsTegen: tegen, zetelsNietDeelgenomen: niet }]
    : [],
});

test("annotateVote: no stemmingen", () => {
  const v = annotateVote(mkItem({ nummer: "X", withStemming: false }));
  assert.equal(v.hasVote, false);
  assert.equal(v.diff, Number.POSITIVE_INFINITY);
  assert.equal(v.outcome, "overig");
});

test("annotateVote: zero seats = hasVote false", () => {
  const v = annotateVote(mkItem({ nummer: "X", voor: 0, tegen: 0 }));
  assert.equal(v.hasVote, false);
  assert.equal(v.diff, Number.POSITIVE_INFINITY);
});

test("annotateVote: computes diff and reads outcome", () => {
  const v = annotateVote(
    mkItem({ nummer: "X", voor: 76, tegen: 74, besluitSoort: "Stemmen - aangenomen" }),
  );
  assert.equal(v.hasVote, true);
  assert.equal(v.diff, 2);
  assert.equal(v.outcome, "aangenomen");
});

test("annotateVote: outcome 'verworpen' recognised", () => {
  const v = annotateVote(mkItem({ voor: 70, tegen: 80, besluitSoort: "Stemmen - verworpen" }));
  assert.equal(v.outcome, "verworpen");
});

test("annotateVote: unknown besluitSoort falls back to 'overig'", () => {
  const v = annotateVote(mkItem({ voor: 10, tegen: 10, besluitSoort: "Aangehouden" }));
  assert.equal(v.outcome, "overig");
});

test("krapRanking: empty input", () => {
  assert.deepEqual(krapRanking([]), []);
  assert.deepEqual(krapRanking(null), []);
});

test("krapRanking: filters items without a vote", () => {
  const rows = krapRanking([
    mkItem({ nummer: "A", voor: 76, tegen: 74 }),
    mkItem({ nummer: "B", withStemming: false }),
    mkItem({ nummer: "C", voor: 0, tegen: 0 }),
  ]);
  assert.deepEqual(rows.map((r) => r.item.nummer), ["A"]);
});

test("krapRanking: sorted ascending by diff", () => {
  const rows = krapRanking([
    mkItem({ nummer: "big-margin", voor: 100, tegen: 50 }),
    mkItem({ nummer: "tiny-margin", voor: 76, tegen: 75 }),
    mkItem({ nummer: "mid-margin", voor: 90, tegen: 60 }),
  ]);
  assert.deepEqual(
    rows.map((r) => r.item.nummer),
    ["tiny-margin", "mid-margin", "big-margin"],
  );
  assert.deepEqual(rows.map((r) => r.vote.diff), [1, 30, 50]);
});

test("krapRanking: ties broken by startedMs desc", () => {
  const rows = krapRanking([
    mkItem({ nummer: "older-tie", voor: 76, tegen: 74, gestartOp: "2026-01-01" }),
    mkItem({ nummer: "newer-tie", voor: 76, tegen: 74, gestartOp: "2026-12-01" }),
  ]);
  assert.deepEqual(
    rows.map((r) => r.item.nummer),
    ["newer-tie", "older-tie"],
  );
});
