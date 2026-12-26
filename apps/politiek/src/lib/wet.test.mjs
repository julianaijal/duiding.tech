import test from "node:test";
import assert from "node:assert/strict";
import {
  wetSlug,
  wetForMotie,
  wettenForDossier,
  motiesInSnapshot,
  motiesOutsideSnapshot,
  shortTitle,
} from "./wet.mjs";

test("wetSlug: already-kebab Stb-id", () => {
  assert.equal(wetSlug("stb-2020-275"), "stb-2020-275");
  assert.equal(wetSlug("stb-2026-484"), "stb-2026-484");
});

test("wetSlug: unknown input falls back to onbekend", () => {
  assert.equal(wetSlug(""), "onbekend");
  assert.equal(wetSlug(null), "onbekend");
});

test("wetForMotie: returns the first matching wet-entry", () => {
  const data = {
    wetten: [
      { stbId: "stb-2020-275", motieNummers: ["M1", "M2"] },
      { stbId: "stb-2026-484", motieNummers: ["M3"] },
    ],
  };
  assert.equal(wetForMotie(data, "M2").stbId, "stb-2020-275");
  assert.equal(wetForMotie(data, "M3").stbId, "stb-2026-484");
  assert.equal(wetForMotie(data, "M99"), null);
});

test("wetForMotie: handles null/empty input", () => {
  assert.equal(wetForMotie({}, "M1"), null);
  assert.equal(wetForMotie(null, "M1"), null);
  assert.equal(wetForMotie({ wetten: [] }, "M1"), null);
});

test("wettenForDossier: filters by dossier number", () => {
  const data = {
    wetten: [
      { stbId: "stb-a", dossiers: [{ nummer: 35471 }] },
      { stbId: "stb-b", dossiers: [{ nummer: 37022 }, { nummer: 36947 }] },
      { stbId: "stb-c", dossiers: [{ nummer: 36947 }] },
    ],
  };
  const forD = wettenForDossier(data, 36947);
  assert.deepEqual(forD.map((w) => w.stbId), ["stb-b", "stb-c"]);
});

test("motiesInSnapshot: intersects wet motieNummers with snapshot numbers", () => {
  const wet = { motieNummers: ["M1", "M2", "M3", "M4"] };
  const snapshotNummers = new Set(["M2", "M4", "M5"]);
  const picks = motiesInSnapshot(wet, snapshotNummers);
  assert.deepEqual(picks, ["M2", "M4"]);
});

test("motiesOutsideSnapshot: complement of motiesInSnapshot", () => {
  const wet = { motieNummers: ["M1", "M2", "M3", "M4"] };
  const snapshotNummers = new Set(["M2", "M4", "M5"]);
  const picks = motiesOutsideSnapshot(wet, snapshotNummers);
  assert.deepEqual(picks, ["M1", "M3"]);
});

test("shortTitle: strips 'Wet van <datum>, houdende regels inzake' prefix", () => {
  const long =
    "Wet van 9 juli 2020, houdende regels inzake de organisatie, beschikbaarheid en kwaliteit van ambulancevoorzieningen (Wet ambulancezorgvoorzieningen)";
  assert.equal(shortTitle(long), "Wet ambulancezorgvoorzieningen");
});

test("shortTitle: strips 'Wet van <datum> tot wijziging van' prefix, keeps body", () => {
  const long =
    "Wet van 16 december 2026 tot wijziging van enkele belastingwetten en enige andere wetten (Belastingplan 2027)";
  assert.equal(shortTitle(long), "Belastingplan 2027");
});

test("shortTitle: no parenthesised citeertitel, falls back to body", () => {
  const long = "Wet van 1 januari 2020 tot wijziging van de Grondwet";
  assert.equal(shortTitle(long), "Wijziging van de Grondwet");
});

test("shortTitle: handles empty or null input", () => {
  assert.equal(shortTitle(""), "");
  assert.equal(shortTitle(null), "");
});
