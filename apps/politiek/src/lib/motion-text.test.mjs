import test from "node:test";
import assert from "node:assert/strict";
import { splitSubject, debateName } from "./motion-text.mjs";

test("splitSubject: lid, over", () => {
  const out = splitSubject({ onderwerp: "Motie van het lid Dobbe over het klimaat" });
  assert.deepEqual(out, { subject: "Het klimaat", submitter: "Dobbe" });
});

test("splitSubject: leden, over, c.s.", () => {
  const out = splitSubject({ onderwerp: "Motie van de leden Bromet en Dassen over regelgeving" });
  assert.deepEqual(out, { subject: "Regelgeving", submitter: "Bromet en Dassen" });
});

test("splitSubject: nader gewijzigde motie", () => {
  const out = splitSubject({ onderwerp: "Nader gewijzigde motie van het lid Hamstra c.s. over energiearmoede" });
  assert.deepEqual(out, { subject: "Energiearmoede", submitter: "Hamstra c.s." });
});

test("splitSubject: gewijzigde motie", () => {
  const out = splitSubject({ onderwerp: "Gewijzigde motie van het lid Dobbe over eigen bijdrage" });
  assert.deepEqual(out, { subject: "Eigen bijdrage", submitter: "Dobbe" });
});

test("splitSubject: connector voor", () => {
  const out = splitSubject({ onderwerp: "Motie van het lid X voor een pilot" });
  assert.deepEqual(out, { subject: "Een pilot", submitter: "X" });
});

test("splitSubject: connector bij", () => {
  const out = splitSubject({ onderwerp: "Motie van het lid X bij de begroting" });
  assert.deepEqual(out, { subject: "De begroting", submitter: "X" });
});

test("splitSubject: connector om", () => {
  const out = splitSubject({ onderwerp: "Motie van het lid X om te komen tot regels" });
  assert.deepEqual(out, { subject: "Te komen tot regels", submitter: "X" });
});

test("splitSubject: strips trailing (t.v.v. ...)", () => {
  const out = splitSubject({
    onderwerp: "Motie van het lid X over zorgmijding (t.v.v. 2026Z12345)"
  });
  assert.deepEqual(out, { subject: "Zorgmijding", submitter: "X" });
});

test("splitSubject: case-insensitive", () => {
  const out = splitSubject({ onderwerp: "MOTIE VAN HET LID X OVER ONDERWIJS" });
  assert.deepEqual(out, { subject: "ONDERWIJS", submitter: "X" });
});

test("splitSubject: non-matching input returns raw title with empty submitter", () => {
  const out = splitSubject({ onderwerp: "Een voorstel over iets anders" });
  assert.deepEqual(out, { subject: "Een voorstel over iets anders", submitter: "" });
});

test("splitSubject: falls back to titel, then nummer", () => {
  assert.deepEqual(splitSubject({ titel: "Motie van het lid X over Y" }), {
    subject: "Y",
    submitter: "X"
  });
  assert.deepEqual(splitSubject({ nummer: "2026Z12345" }), {
    subject: "2026Z12345",
    submitter: ""
  });
  assert.deepEqual(splitSubject({}), { subject: "", submitter: "" });
});

test("splitSubject: trims whitespace", () => {
  const out = splitSubject({ onderwerp: "  Motie van het lid X over Y  " });
  assert.deepEqual(out, { subject: "Y", submitter: "X" });
});

test("debateName: blauwe kaart special case", () => {
  assert.equal(
    debateName({ titel: "Vreemdelingenwet 2000 (blauwe kaart)" }),
    "Vreemdelingenwet, Europese blauwe kaart"
  );
});

test("debateName: Omgevingswet shortens to the family name", () => {
  assert.equal(
    debateName({
      titel: "Wijziging van de Omgevingswet en enkele andere wetten in verband met X"
    }),
    "Wijziging van de Omgevingswet"
  );
});

test("debateName: budget with roman numeral and ministry prefix", () => {
  assert.equal(
    debateName({
      titel: "Vaststelling van de begrotingsstaten van het Ministerie van Defensie (X) voor het jaar 2027"
    }),
    "Begroting Defensie 2027"
  );
});

test("debateName: budget without the Ministerie prefix", () => {
  assert.equal(
    debateName({
      titel: "Vaststelling van de begrotingsstaat van Buitenlandse Zaken (V) voor het jaar 2027"
    }),
    "Begroting Buitenlandse Zaken 2027"
  );
});

test("debateName: law title ending in (Wet ...)", () => {
  assert.equal(
    debateName({ titel: "Een voorstel van wet tot wijziging (Wet stikstofreductie)" }),
    "Wet stikstofreductie"
  );
});

test("debateName: collapses whitespace and trims", () => {
  assert.equal(
    debateName({ titel: "  Een  gewoon  debatonderwerp  " }),
    "Een gewoon debatonderwerp"
  );
});

test("debateName: non-matching title returns the cleaned original", () => {
  assert.equal(
    debateName({ titel: "Voorzienings- en leveringszekerheid energie" }),
    "Voorzienings- en leveringszekerheid energie"
  );
});

test("debateName: empty title returns empty string", () => {
  assert.equal(debateName({}), "");
});
