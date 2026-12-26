import { strict as assert } from "node:assert";
import { test } from "node:test";
import { dossierKey, dossierSlug, groupByDossier } from "./dossiers.mjs";

test("dossierSlug: numeric-only", () => {
  assert.equal(dossierSlug({ nummer: 29023, toevoeging: "" }), "29023");
});

test("dossierSlug: with toevoeging", () => {
  assert.equal(dossierSlug({ nummer: 36713, toevoeging: "A1" }), "36713-a1");
});

test("dossierSlug: strips punctuation from toevoeging", () => {
  assert.equal(dossierSlug({ nummer: 100, toevoeging: " R.1 " }), "100-r1");
});

test("dossierSlug: null-safe", () => {
  assert.equal(dossierSlug(null), null);
  assert.equal(dossierSlug({ nummer: null }), null);
});

test("dossierKey: distinguishes same number with different toevoeging", () => {
  const a = dossierKey({ nummer: 100, toevoeging: "" });
  const b = dossierKey({ nummer: 100, toevoeging: "A1" });
  assert.notEqual(a, b);
});

test("groupByDossier: groups items by (nummer, toevoeging) and sorts by count", () => {
  const items = [
    { nummer: "m1", dossier: { nummer: 29023, toevoeging: "", titel: "Energie" } },
    { nummer: "m2", dossier: { nummer: 29023, toevoeging: "", titel: "Energie" } },
    { nummer: "m3", dossier: { nummer: 29023, toevoeging: "", titel: "Energie" } },
    { nummer: "m4", dossier: { nummer: 19637, toevoeging: "", titel: "Vreemdelingenbeleid" } },
    { nummer: "m5", dossier: { nummer: 36713, toevoeging: "A1", titel: "Wmo wijziging" } },
  ];
  const groups = groupByDossier(items);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].items.length, 3);
  assert.equal(groups[0].slug, "29023");
  assert.equal(groups[2].slug, "36713-a1");
});

test("groupByDossier: skips items without dossier", () => {
  const items = [
    { nummer: "m1", dossier: null },
    { nummer: "m2", dossier: { nummer: 100, toevoeging: "" } },
  ];
  const groups = groupByDossier(items);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].items.length, 1);
});
