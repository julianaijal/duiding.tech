#!/usr/bin/env node
//
// Export the 250 most recently changed motions from the ingest Worker's D1
// to apps/politiek/src/data/recent-changes.json, in the same shape
// fetch-recent-moties.mjs produces for the daily snapshot. Also writes the
// matching manifest with a sha256.
//
// Consumed by .github/workflows/cf-ingest-build-deploy.yml on each run
// where the Worker's /status reports a newer watermark than the committed
// PIPELINE_WATERMARK repo variable.
//
// The Worker stores the full OData Zaak entity in motions.raw_json. This
// script re-runs the same summarize/build pipeline fetch-recent-moties.mjs
// uses, so the export is bit-identical to a daily-refresh snapshot taken
// at the same OData moment.
//
// Env:
//   CLOUDFLARE_API_TOKEN       (bearer token with D1:Read on the database)
//   CLOUDFLARE_ACCOUNT_ID
//   CLOUDFLARE_D1_DATABASE_ID
//
// Writes the max gewijzigd_op seen to stdout (one line "watermark=<iso>")
// so the workflow can use it as the next PIPELINE_WATERMARK value without
// re-reading the file.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");
const dataPath = path.join(appRoot, "src/data/recent-changes.json");
const manifestPath = path.join(appRoot, "src/data/recent-changes.manifest.json");

const token = requireEnv("CLOUDFLARE_API_TOKEN");
const accountId = requireEnv("CLOUDFLARE_ACCOUNT_ID");
const databaseId = requireEnv("CLOUDFLARE_D1_DATABASE_ID");

const base = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`missing required env var: ${name}`);
    process.exit(2);
  }
  return value;
}

async function queryD1(sql) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ sql }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`D1 query HTTP ${response.status}: ${text.slice(0, 500)}`);
  }
  const body = await response.json();
  if (!body.success) {
    throw new Error(`D1 query failed: ${JSON.stringify(body.errors || body)}`);
  }
  const first = body.result?.[0];
  return first?.results ?? [];
}

// --- Same summarize + build logic as scripts/fetch-recent-moties.mjs. ---
// Duplicated instead of extracted to a shared module to keep this PR
// atomic; extract once a third consumer appears.

const STEM_KEY_MAP = {
  Voor: "Voor",
  Tegen: "Tegen",
  "Niet deelgenomen": "Niet deelgenomen",
};

const stemToKey = (soort) => STEM_KEY_MAP[soort] || "Overig";

const emptyVerdeling = () => ({
  Voor: 0,
  Tegen: 0,
  "Niet deelgenomen": 0,
  Overig: 0,
});

const summarizeStemingen = (zaak) => {
  const stemmingen = [];
  for (const besluit of zaak.Besluit || []) {
    if (!/^Stemmen/i.test(besluit.BesluitSoort || "")) continue;
    const votes = (besluit.Stemming || []).filter(
      (stemming) => stemming.Verwijderd !== true,
    );
    if (votes.length === 0) continue;
    const isRollCall = besluit.StemmingsSoort === "Hoofdelijk";
    const isPersoonsstemming = !isRollCall && votes.some(
      (stemming) => stemming.Persoon_Id && !stemming.ActorFractie,
    );
    const groups = new Map();
    for (const vote of votes) {
      const key = isPersoonsstemming
        ? vote.SidActorLid || vote.Persoon_Id || vote.Id
        : vote.Fractie_Id || vote.ActorFractie || vote.Id;
      let group = groups.get(key);
      if (!group) {
        group = {
          id: vote.Fractie_Id || vote.Persoon_Id || vote.Id || "",
          naam: isPersoonsstemming
            ? vote.ActorNaam || vote.ActorFractie || "Onbekend"
            : vote.ActorFractie || vote.ActorNaam || "Onbekend",
          zetels: isPersoonsstemming ? 1 : vote.FractieGrootte || 0,
          stem: vote.Soort || "Overig",
          vergissing: vote.Vergissing === true,
          persoons: isPersoonsstemming,
          verdeling: isRollCall ? emptyVerdeling() : null,
        };
        if (group.verdeling) group.verdeling[stemToKey(vote.Soort)] += 1;
        groups.set(key, group);
      } else {
        if (group.stem !== (vote.Soort || "Overig")) group.stem = "Meerdere";
        group.vergissing = group.vergissing || vote.Vergissing === true;
        group.persoons = group.persoons || isPersoonsstemming;
        if (group.verdeling) group.verdeling[stemToKey(vote.Soort)] += 1;
      }
    }
    const fracties = [...groups.values()].sort(
      (a, b) => b.zetels - a.zetels || a.naam.localeCompare(b.naam, "nl-NL"),
    ).map((group) => ({
      id: group.id,
      naam: group.naam,
      zetels: group.zetels,
      stem: group.stem,
      vergissing: group.vergissing,
      persoons: group.persoons,
      verdeling: group.verdeling
        ? {
            voor: group.verdeling.Voor,
            tegen: group.verdeling.Tegen,
            nietDeelgenomen: group.verdeling["Niet deelgenomen"],
            overig: group.verdeling.Overig,
          }
        : null,
    }));
    const counts = { Voor: 0, Tegen: 0, "Niet deelgenomen": 0, Overig: 0 };
    const zetels = { Voor: 0, Tegen: 0, "Niet deelgenomen": 0, Overig: 0 };
    for (const vote of votes) {
      counts[stemToKey(vote.Soort)] += 1;
    }
    for (const fractie of fracties) {
      if (fractie.verdeling) {
        zetels.Voor += fractie.verdeling.voor;
        zetels.Tegen += fractie.verdeling.tegen;
        zetels["Niet deelgenomen"] += fractie.verdeling.nietDeelgenomen;
        zetels.Overig += fractie.verdeling.overig;
      } else {
        zetels[stemToKey(fractie.stem)] += fractie.persoons ? 1 : fractie.zetels;
      }
    }
    stemmingen.push({
      besluitId: besluit.Id || "",
      agendapuntId: besluit.Agendapunt_Id || "",
      besluitSoort: besluit.BesluitSoort || "",
      stemmingSoort: besluit.StemmingsSoort || "",
      besluitTekst: besluit.BesluitTekst || "",
      opmerking: besluit.Opmerking || "",
      status: besluit.Status || "",
      voor: counts.Voor,
      tegen: counts.Tegen,
      nietDeelgenomen: counts["Niet deelgenomen"],
      overig: counts.Overig,
      total: votes.length,
      zetelsVoor: zetels.Voor,
      zetelsTegen: zetels.Tegen,
      zetelsNietDeelgenomen: zetels["Niet deelgenomen"],
      zetelsOverig: zetels.Overig,
      fracties,
    });
  }
  stemmingen.sort((a, b) =>
    a.besluitSoort.localeCompare(b.besluitSoort, "nl-NL") ||
    a.besluitId.localeCompare(b.besluitId),
  );
  return stemmingen;
};

const buildItem = (zaak) => {
  const document = zaak.Document?.[0] || {};
  const nummer = zaak.Nummer || "";
  const did = document.DocumentNummer || "";
  return {
    id: zaak.Id,
    nummer,
    soort: zaak.Soort,
    titel: zaak.Titel,
    citeertitel: zaak.Citeertitel,
    onderwerp: zaak.Onderwerp,
    status: zaak.Status,
    behandelstatus: zaak.HuidigeBehandelstatus,
    vergaderjaar: zaak.Vergaderjaar,
    gestartOp: zaak.GestartOp,
    gewijzigdOp: zaak.GewijzigdOp,
    afgedaan: zaak.Afgedaan,
    kabinetsappreciatie: zaak.Kabinetsappreciatie,
    stemmingen: summarizeStemingen(zaak),
    document,
    url: nummer && did
      ? `https://www.tweedekamer.nl/kamerstukken/moties/detail?id=${nummer}&did=${did}`
      : "",
  };
};

// --- Main ---

const rows = await queryD1(
  "SELECT raw_json, gewijzigd_op FROM motions WHERE verwijderd = 0 ORDER BY gewijzigd_op DESC LIMIT 250",
);

if (rows.length === 0) {
  console.error("D1 returned 0 motions; refusing to overwrite the snapshot with nothing");
  process.exit(3);
}

const [{ total: totalInD1 } = { total: rows.length }] = await queryD1(
  "SELECT COUNT(*) AS total FROM motions WHERE verwijderd = 0",
);

const items = rows.map((row) => buildItem(JSON.parse(row.raw_json)));
const watermark = rows[0].gewijzigd_op;

const snapshot = {
  fetchedAt: new Date().toISOString(),
  source: base,
  filter: "Soort eq 'Motie'",
  orderby: "GewijzigdOp desc",
  top: 250,
  scope: "250 Moties ordered by GewijzigdOp desc; direct Besluit/Stemming",
  count: Number(totalInD1) || items.length,
  items,
};

const json = `${JSON.stringify(snapshot, null, 2)}\n`;
const checksum = crypto.createHash("sha256").update(json).digest("hex");
const decisionCount = items.reduce((sum, item) => sum + item.stemmingen.length, 0);
const fractieRowCount = items.reduce(
  (sum, item) =>
    sum + item.stemmingen.reduce((rows, decision) => rows + decision.fracties.length, 0),
  0,
);

fs.writeFileSync(dataPath, json, "utf8");

const manifest = {
  version: 1,
  generatedBy: "scripts/export-d1-snapshot.mjs",
  fetchedAt: snapshot.fetchedAt,
  source: snapshot.source,
  filter: snapshot.filter,
  orderby: snapshot.orderby,
  top: snapshot.top,
  scope: snapshot.scope,
  sourceCount: snapshot.count,
  itemCount: items.length,
  decisionCount,
  fractieRowCount,
  checksum,
  checksumAlgorithm: "sha256",
  checksumTarget: "src/data/recent-changes.json",
};
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(`Wrote ${items.length} items to ${path.relative(repoRoot, dataPath)}`);
console.log(`Wrote manifest to ${path.relative(repoRoot, manifestPath)}`);
console.log(`Items with decisions: ${items.filter((item) => item.stemmingen.length > 0).length}`);
console.log(`Decisions: ${decisionCount}`);
console.log(`Fractie/vote rows: ${fractieRowCount}`);
console.log(`Snapshot checksum (sha256): ${checksum}`);
// Machine-readable line the workflow greps for and sets as the next
// PIPELINE_WATERMARK repo variable.
console.log(`watermark=${watermark}`);
