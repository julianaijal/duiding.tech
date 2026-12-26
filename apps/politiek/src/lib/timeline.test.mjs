import { test } from "node:test";
import assert from "node:assert/strict";
import { eventsForDossier } from "./timeline.mjs";

function motie({ nummer, dossierNummer, besluitSoort, besluitGewijzigdOp, gestartOp, onderwerp }) {
  return {
    nummer,
    onderwerp,
    gestartOp,
    dossier: { nummer: dossierNummer },
    stemmingen: besluitSoort || besluitGewijzigdOp
      ? [{ besluitSoort, besluitGewijzigdOp }]
      : [],
  };
}

test("dossier without matching motions or wet returns []", () => {
  const events = eventsForDossier({
    dossierNummer: 99999,
    snapshot: { items: [motie({ nummer: "2026Z1", dossierNummer: 11111, besluitSoort: "Stemmen - aangenomen", besluitGewijzigdOp: "2026-01-01" })] },
    wetData: { wetten: [] },
  });
  assert.deepEqual(events, []);
});

test("two motions chronologically sorted, both with stemming", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: {
      items: [
        motie({ nummer: "2024Z2", dossierNummer: 35471, besluitSoort: "Stemmen - verworpen", besluitGewijzigdOp: "2024-06-18T12:00:00+01:00", onderwerp: "Later" }),
        motie({ nummer: "2024Z1", dossierNummer: 35471, besluitSoort: "Stemmen - aangenomen", besluitGewijzigdOp: "2024-03-02T10:00:00+01:00", onderwerp: "Eerder" }),
      ],
    },
    wetData: { wetten: [] },
  });
  assert.equal(events.length, 2);
  assert.equal(events[0].dateIso, "2024-03-02");
  assert.equal(events[0].kind, "motie-aangenomen");
  assert.equal(events[0].label, "Eerder");
  assert.equal(events[0].href, "/moties/2024Z1/");
  assert.equal(events[1].dateIso, "2024-06-18");
  assert.equal(events[1].kind, "motie-verworpen");
});

test("wet-koppeling produces two events per wet", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: { items: [] },
    wetData: {
      wetten: [{
        stbId: "stb-2020-275",
        stbTitel: "Wet ambulancezorg",
        afkondigingsDatum: "2020-06-12",
        publicatieDatum: "2020-07-14",
        publicatieNummer: "275",
        jaargang: "2020",
        dossiers: [{ nummer: 35471 }],
      }],
    },
  });
  assert.equal(events.length, 2);
  assert.equal(events[0].kind, "wet-afkondiging");
  assert.equal(events[0].label, "Wet ambulancezorg");
  assert.equal(events[0].href, "/wet/stb-2020-275/");
  assert.equal(events[1].kind, "wet-publicatie");
  assert.match(events[1].label, /Staatsblad 2020\/275/);
});

test("motion + wet events merge and stay chronological", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: {
      items: [motie({ nummer: "2024Z1", dossierNummer: 35471, besluitSoort: "Stemmen - aangenomen", besluitGewijzigdOp: "2024-03-02", onderwerp: "M" })],
    },
    wetData: {
      wetten: [{
        stbId: "stb-2020-275",
        stbTitel: "Wet X",
        afkondigingsDatum: "2020-06-12",
        publicatieDatum: "2020-07-14",
        publicatieNummer: "275",
        jaargang: "2020",
        dossiers: [{ nummer: 35471 }],
      }],
    },
  });
  assert.deepEqual(events.map((e) => e.dateIso), ["2020-06-12", "2020-07-14", "2024-03-02"]);
});

test("motion without stemming uses gestartOp and kind 'motie-zonder-stemming'", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: { items: [motie({ nummer: "2024Z3", dossierNummer: 35471, gestartOp: "2024-05-01", onderwerp: "Z" })] },
    wetData: { wetten: [] },
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].dateIso, "2024-05-01");
  assert.equal(events[0].kind, "motie-zonder-stemming");
});

test("motion with besluitGewijzigdOp=null falls back to gestartOp", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: {
      items: [motie({
        nummer: "2024Z4",
        dossierNummer: 35471,
        besluitSoort: "Stemmen - aangenomen",
        besluitGewijzigdOp: null,
        gestartOp: "2024-08-10",
        onderwerp: "Fallback",
      })],
    },
    wetData: { wetten: [] },
  });
  assert.equal(events[0].dateIso, "2024-08-10");
  assert.equal(events[0].kind, "motie-aangenomen");
});

test("wet with only afkondigingsDatum (no publicatieDatum) yields one event", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: { items: [] },
    wetData: {
      wetten: [{
        stbId: "stb-xxx",
        stbTitel: "T",
        afkondigingsDatum: "2026-01-01",
        publicatieDatum: null,
        dossiers: [{ nummer: 35471 }],
      }],
    },
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, "wet-afkondiging");
});

test("motion missing both dates is skipped", () => {
  const events = eventsForDossier({
    dossierNummer: 35471,
    snapshot: { items: [motie({ nummer: "2024Z5", dossierNummer: 35471, onderwerp: "no dates" })] },
    wetData: { wetten: [] },
  });
  assert.deepEqual(events, []);
});

test("null snapshot/wetData is handled safely", () => {
  const events = eventsForDossier({ dossierNummer: 1, snapshot: null, wetData: null });
  assert.deepEqual(events, []);
});

test("verzamelwet with multiple dossiers surfaces on each", () => {
  const wetData = {
    wetten: [{
      stbId: "stb-2026-484",
      stbTitel: "Belastingplan",
      afkondigingsDatum: "2026-12-15",
      publicatieDatum: "2026-12-20",
      publicatieNummer: "484",
      jaargang: "2026",
      dossiers: [{ nummer: 37022 }, { nummer: 36947 }],
    }],
  };
  const a = eventsForDossier({ dossierNummer: 37022, snapshot: { items: [] }, wetData });
  const b = eventsForDossier({ dossierNummer: 36947, snapshot: { items: [] }, wetData });
  assert.equal(a.length, 2);
  assert.equal(b.length, 2);
  assert.equal(a[0].href, "/wet/stb-2026-484/");
});
