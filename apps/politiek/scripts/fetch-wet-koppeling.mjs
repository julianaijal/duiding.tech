// Fetch wet-koppeling snapshot: for each unique dossier that OData returns
// within a 2000-motion window, ask KOOP SRU whether that dossier has a
// Staatsblad-Wet publication (w.behandeldDossier), and for each hit pull
// the metadata.xml sidecar for titel + datum.
//
// Output: apps/politiek/src/data/wet-koppeling.json. Not run at build
// time — run this manually before pushing, or wire into the daily
// refresh workflow later. Keep the JSON committed so build stays offline.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const TOP = Number(args.top || 2000);
const OUT = path.resolve(appRoot, args.output || "src/data/wet-koppeling.json");
const SRU_DELAY_MS = Number(args["sru-delay"] || 400);
const META_DELAY_MS = Number(args["meta-delay"] || 200);

const ODATA = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak";
const SRU = "https://repository.overheid.nl/sru";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchMoties() {
  const acc = [];
  for (let skip = 0; acc.length < TOP; skip += 250) {
    const params = new URLSearchParams({
      $filter: "Soort eq 'Motie'",
      $orderby: "GestartOp desc",
      $top: "250",
      $skip: String(skip),
      $select: "Nummer,Onderwerp,Titel,GestartOp",
      $expand: "Kamerstukdossier($select=Nummer,Titel,Citeertitel)",
    });
    const url = `${ODATA}?${params}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`OData ${r.status} at skip=${skip}`);
    const j = await r.json();
    if (j.value.length === 0) break;
    acc.push(...j.value);
    console.error(`  OData ${acc.length}/${TOP}`);
    if (acc.length >= TOP) break;
  }
  return acc.slice(0, TOP);
}

// Parse a KOOP SRU response and pull the Staatsblad identifiers out of it.
// identifier looks like <dcterms:identifier>stb-2020-275</dcterms:identifier>.
function parseStbIds(xml) {
  return [...xml.matchAll(/<dcterms:identifier>(stb-\d+-\d+)<\/dcterms:identifier>/g)].map(
    (m) => m[1],
  );
}

async function sruBehandeldDossier(dossierNummer) {
  const q = `(w.publicatienaam=Staatsblad AND w.behandeldDossier=="${dossierNummer}" AND dt.type=Wet)`;
  const url = `${SRU}?query=${encodeURIComponent(q)}&maximumRecords=25&httpAccept=application/xml`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`SRU ${r.status} for dossier ${dossierNummer}`);
  const txt = await r.text();
  return parseStbIds(txt);
}

// metadata.xml is attribute-based, not element-based:
//   <metadata name="DC.title" scheme="" content="Wet van ..." />
// Parse the content attribute for a named metadata field.
function extractMetaField(xml, name) {
  const pattern = new RegExp(
    `<metadata\\s+name="${name.replace(/\./g, "\\.")}"[^>]*content="([^"]*)"\\s*/?>`,
  );
  const m = xml.match(pattern);
  return m ? m[1].trim() : null;
}

async function fetchMetadata(stbId) {
  const url = `https://zoek.officielebekendmakingen.nl/${stbId}/metadata.xml`;
  const r = await fetch(url);
  if (!r.ok) return { stbId, fetchError: `HTTP ${r.status}` };
  const xml = await r.text();
  return {
    stbId,
    stbTitel: extractMetaField(xml, "DC.title"),
    publicatieDatum: extractMetaField(xml, "DCTERMS.issued"),
    afkondigingsDatum: extractMetaField(xml, "OVERHEIDop.datumOndertekening"),
    publicatieNummer: extractMetaField(xml, "OVERHEIDop.publicationIssue"),
    jaargang: extractMetaField(xml, "OVERHEIDop.jaargang"),
    metadataUrl: url,
  };
}

console.error(`Fetching ${TOP} moties via OData...`);
const moties = await fetchMoties();
console.error(`Got ${moties.length} moties`);

const dossierMap = new Map();
for (const m of moties) {
  const d = m.Kamerstukdossier?.[0];
  if (!d?.Nummer) continue;
  if (!dossierMap.has(d.Nummer)) {
    dossierMap.set(d.Nummer, {
      nummer: d.Nummer,
      titel: d.Titel || d.Citeertitel || "",
      moties: [],
    });
  }
  dossierMap.get(d.Nummer).moties.push({
    nummer: m.Nummer,
    onderwerp: m.Onderwerp || "",
    titel: m.Titel || "",
    gestartOp: m.GestartOp || null,
  });
}
console.error(`Unique dossiers: ${dossierMap.size}`);

console.error(`Querying SRU for Stb-Wet per dossier (rate-limited ${SRU_DELAY_MS}ms)...`);
const hits = [];
let i = 0;
for (const dossier of dossierMap.values()) {
  i += 1;
  try {
    const stbIds = await sruBehandeldDossier(dossier.nummer);
    if (stbIds.length > 0) {
      hits.push({ dossier, stbIds });
      console.error(`  ${i}/${dossierMap.size} dossier ${dossier.nummer}: ${stbIds.length} Stb hit(s)`);
    }
  } catch (e) {
    console.error(`  ${i}/${dossierMap.size} dossier ${dossier.nummer}: ERROR ${e.message}`);
  }
  await sleep(SRU_DELAY_MS);
}
console.error(`Dossiers with Stb-Wet: ${hits.length}`);

// Group by Stb-id first — one Staatsblad publication can list multiple
// behandeldDossier values (verzamelwet; one AMvB may also be shared).
// Model: one wet-entry per Stb-id, dossiers as a list.
const byStb = new Map();
for (const { dossier, stbIds } of hits) {
  for (const stbId of stbIds) {
    if (!byStb.has(stbId)) byStb.set(stbId, { dossiers: [] });
    byStb.get(stbId).dossiers.push(dossier);
  }
}

console.error(`Fetching metadata.xml per unique Stb-id (${byStb.size} unique)...`);
const wetten = [];
for (const [stbId, { dossiers }] of byStb) {
  const meta = await fetchMetadata(stbId);
  const motieNummers = [...new Set(dossiers.flatMap((d) => d.moties.map((m) => m.nummer)))];
  wetten.push({
    ...meta,
    dossiers: dossiers.map((d) => ({ nummer: d.nummer, titel: d.titel })),
    motieNummers,
    zoekUrl: `https://zoek.officielebekendmakingen.nl/${stbId}`,
  });
  await sleep(META_DELAY_MS);
}
console.error(`Fetched metadata for ${wetten.length} unique Stb publicaties`);

// Flat motie lookup: nummer -> small record. Only moties whose dossier
// has at least one Stb-Wet hit. This keeps the JSON small (dozens, not
// thousands).
const motieIndex = {};
for (const { dossier } of hits) {
  for (const m of dossier.moties) {
    motieIndex[m.nummer] = m;
  }
}

const result = {
  fetchedAt: new Date().toISOString(),
  fetchedTopMoties: TOP,
  moties: motieIndex,
  wetten,
};
const json = JSON.stringify(result, null, 2);
fs.writeFileSync(OUT, `${json}\n`);
const sha = crypto.createHash("sha256").update(json).digest("hex").slice(0, 16);
console.error("");
console.error(`Wrote ${OUT}`);
console.error(`  ${wetten.length} wet-entries, ${Object.keys(motieIndex).length} motie-entries`);
console.error(`  sha256 prefix: ${sha}`);
