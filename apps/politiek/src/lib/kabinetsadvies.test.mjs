import test from "node:test";
import assert from "node:assert/strict";
import {
  bucketSlug,
  motieUitkomst,
  groupByAppreciatie,
  crosstab,
  kamerOverstemdeKabinet,
  kamerBenutteVrijheidNiet
} from "./kabinetsadvies.mjs";

test("bucketSlug: stable kebab-case for known appreciatie values", () => {
  assert.equal(bucketSlug("Oordeel Kamer"), "oordeel-kamer");
  assert.equal(bucketSlug("Ontraden"), "ontraden");
  assert.equal(bucketSlug("Niet beschikbaar bij gewijzigde moties en/of amendementen"), "niet-beschikbaar");
  assert.equal(bucketSlug("Ontijdig"), "ontijdig");
  assert.equal(bucketSlug("Geen (expliciete) appreciatie"), "geen-appreciatie");
  assert.equal(bucketSlug("Verzocht motie aan te houden"), "verzocht-aan-te-houden");
  assert.equal(bucketSlug("Ontraden, tenzij gewijzigd"), "ontraden-tenzij-gewijzigd");
  assert.equal(bucketSlug(null), "onbekend");
  assert.equal(bucketSlug(""), "onbekend");
});

test("motieUitkomst: aangenomen when besluitSoort matches", () => {
  const m = { stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] };
  assert.equal(motieUitkomst(m), "Aangenomen");
});

test("motieUitkomst: verworpen", () => {
  const m = { stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] };
  assert.equal(motieUitkomst(m), "Verworpen");
});

test("motieUitkomst: zonder stemming when no stemming entry", () => {
  assert.equal(motieUitkomst({ stemmingen: [] }), "Zonder stemming");
  assert.equal(motieUitkomst({}), "Zonder stemming");
});

test("motieUitkomst: ingetrokken bucket", () => {
  const m = { stemmingen: [{ besluitSoort: "Motie ingetrokken" }] };
  assert.equal(motieUitkomst(m), "Ingetrokken");
});

test("motieUitkomst: unknown besluitSoort falls back to Zonder stemming", () => {
  const m = { stemmingen: [{ besluitSoort: "Weird new thing" }] };
  assert.equal(motieUitkomst(m), "Zonder stemming");
});

test("groupByAppreciatie: groups by kabinetsappreciatie and preserves order inside group", () => {
  const items = [
    { nummer: "a", kabinetsappreciatie: "Oordeel Kamer" },
    { nummer: "b", kabinetsappreciatie: "Ontraden" },
    { nummer: "c", kabinetsappreciatie: "Oordeel Kamer" }
  ];
  const result = groupByAppreciatie(items);
  assert.equal(result.get("Oordeel Kamer").length, 2);
  assert.equal(result.get("Ontraden").length, 1);
  assert.deepEqual(result.get("Oordeel Kamer").map(i => i.nummer), ["a", "c"]);
});

test("groupByAppreciatie: missing appreciatie bucketed under null label", () => {
  const items = [{ nummer: "x" }];
  const result = groupByAppreciatie(items);
  assert.equal(result.get("Onbekend").length, 1);
});

test("crosstab: counts appreciatie × uitkomst", () => {
  const items = [
    { kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] },
    { kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] },
    { kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] },
    { kabinetsappreciatie: "Ontraden", stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] }
  ];
  const table = crosstab(items);
  assert.equal(table.get("Oordeel Kamer").get("Aangenomen"), 2);
  assert.equal(table.get("Oordeel Kamer").get("Verworpen"), 1);
  assert.equal(table.get("Ontraden").get("Verworpen"), 1);
  assert.equal(table.get("Ontraden").get("Aangenomen") ?? 0, 0);
});

test("kamerOverstemdeKabinet: Ontraden + Aangenomen", () => {
  const items = [
    { nummer: "a", kabinetsappreciatie: "Ontraden", stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] },
    { nummer: "b", kabinetsappreciatie: "Ontraden", stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] },
    { nummer: "c", kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] }
  ];
  const picks = kamerOverstemdeKabinet(items);
  assert.deepEqual(picks.map(i => i.nummer), ["a"]);
});

test("kamerBenutteVrijheidNiet: Oordeel Kamer + Verworpen", () => {
  const items = [
    { nummer: "a", kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] },
    { nummer: "b", kabinetsappreciatie: "Oordeel Kamer", stemmingen: [{ besluitSoort: "Stemmen - aangenomen" }] },
    { nummer: "c", kabinetsappreciatie: "Ontraden", stemmingen: [{ besluitSoort: "Stemmen - verworpen" }] }
  ];
  const picks = kamerBenutteVrijheidNiet(items);
  assert.deepEqual(picks.map(i => i.nummer), ["a"]);
});
