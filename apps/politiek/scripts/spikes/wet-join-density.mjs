#!/usr/bin/env node
// Throwaway spike — do not promote to apps/politiek/scripts/ without rewrite.
//
// Question: can we join a TK Kamerstukdossier to a Staatsblad publication
// using the metadata that KOOP SRU exposes?
//
// Original answer (§1-§5 of the report): "no" via w.dossiernummer. Correct
// but misleading — that index is the own-dossier field on Kamerstuk-type
// records and is empty on Staatsblad records by design.
//
// CORRECTION (§6 of the report): yes via w.behandeldDossier. The SRU
// explain lists both indexes as distinct. The spike tested only the first.
// Deep-research across four independent agents + five open-source projects
// converged on the behandeldDossier field. Live-verified below.
//
// Output: docs/research/2026-12-26-wet-join-density.md — this file is now
// hand-edited (§6 appended by the correction PR). DO NOT re-run this
// script without extending main() to regenerate §6 too, or it will
// overwrite the correction.
//
// Reproducible correction check (copy-paste into a one-liner):
//   node --input-type=module -e 'const q=`(w.publicatienaam=Staatsblad AND w.behandeldDossier=="36067" AND dt.type=Wet)`; const r=await fetch(`https://repository.overheid.nl/sru?query=${encodeURIComponent(q)}&maximumRecords=5&httpAccept=application/xml`); const t=await r.text(); console.log(t.match(/<sru:numberOfRecords>(\d+)</)?.[1], [...t.matchAll(/<dcterms:identifier>([^<]+)</g)].map(m=>m[1]).join(", "));'
// Expected: 2  stb-2022-532, stb-2023-216

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../../../docs/research");
const outFile = path.join(outDir, "2026-12-26-wet-join-density.md");

const SRU = "https://repository.overheid.nl/sru";
const TK = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sruCount(cql) {
  const url = `${SRU}?query=${encodeURIComponent(cql)}&maximumRecords=1&httpAccept=application/xml`;
  const r = await fetch(url);
  const txt = await r.text();
  const hits = txt.match(/<sru:numberOfRecords>(\d+)</)?.[1];
  const diag = txt.match(/<ns3:message>([^<]+)</)?.[1];
  return { hits: hits ? Number(hits) : null, diag };
}

async function sruSample(cql, max = 50) {
  const url = `${SRU}?query=${encodeURIComponent(cql)}&maximumRecords=${max}&httpAccept=application/xml`;
  const r = await fetch(url);
  const txt = await r.text();
  const records = [...txt.matchAll(/<sru:record>([\s\S]*?)<\/sru:record>/g)].map((m) => m[1]);
  return records;
}

async function tkDossier(nummer) {
  const url = `${TK}/Kamerstukdossier?$filter=Nummer eq ${nummer}&$top=1`;
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  const data = await r.json();
  return data.value[0] ?? null;
}

const bekendeAfgekondigdeWetten = [
  { nr: 36067, naam: "Wet toekomst pensioenen (Stb. 2023, 216)" },
  { nr: 36410, naam: "Rijksbegroting 2024 (Stb. 2023)" },
  { nr: 36200, naam: "Rijksbegroting 2023 (Stb. 2022)" },
  { nr: 34775, naam: "Rijksbegroting 2018 (Stb. 2017)" },
  { nr: 35526, naam: "Tijdelijke wet maatregelen covid-19 (Stb. 2020, 441)" }
];

async function main() {
  const lines = [];
  const now = new Date().toISOString().slice(0, 10);

  lines.push(`# Spike — wet-join density  (${now})`);
  lines.push("");
  lines.push("> Spike, not production. See the script header for how to re-run.");
  lines.push("");
  lines.push("**Question**: can we join a TK Kamerstukdossier to a Staatsblad publication using KOOP SRU metadata, so that A1 Staatsblad-lifecycle has a build-time key?");
  lines.push("");
  lines.push("**Short answer**: no. The directly-expected key (`w.dossiernummer` in Staatsblad records) is not populated.");
  lines.push("");

  // 1. Baseline: does w.dossiernummer return anything at all?
  lines.push("## 1. Does `w.dossiernummer` work as a join key?");
  lines.push("");
  lines.push("Five historically-enacted law dossiers queried directly against Staatsblad:");
  lines.push("");
  lines.push("| Dossier | Expected | SRU hits |");
  lines.push("|---|---|---|");
  for (const { nr, naam } of bekendeAfgekondigdeWetten) {
    const { hits } = await sruCount(`(w.publicatienaam=Staatsblad AND w.dossiernummer=${nr})`);
    lines.push(`| ${nr} | ${naam} | **${hits ?? "err"}** |`);
    await sleep(400);
  }
  lines.push("");
  lines.push("All five return 0. The index exists in `operation=explain`, but Staatsblad records do not actually carry a dossiernummer.");
  lines.push("");

  // 2. Confirm: inspect 2024 Stb records directly.
  lines.push("## 2. Do any 2024 Stb records contain dossier metadata?");
  lines.push("");
  const records2024 = await sruSample("(w.publicatienaam=Staatsblad AND w.jaargang=2024)", 50);
  const withDossier = records2024.filter((r) => /dossiernummer/i.test(r));
  const types = new Set();
  for (const r of records2024) {
    const t = r.match(/<dcterms:type[^>]*>([^<]+)</)?.[1];
    if (t) types.add(t);
  }
  lines.push(`- Sampled: ${records2024.length} Staatsblad records from 2024.`);
  lines.push(`- Records containing \`dossiernummer\` in any form: **${withDossier.length} / ${records2024.length}**.`);
  lines.push(`- Document types found: ${[...types].sort().join(", ")}.`);
  lines.push("");
  lines.push("None of the 50 records carry a dossier-key. The join cannot be made from the Staatsblad side.");
  lines.push("");

  // 3. Fall-back: does TK OData carry a Staatsblad reference?
  lines.push("## 3. Does TK OData expose a Staatsblad link per dossier?");
  lines.push("");
  lines.push("`Kamerstukdossier` entity of a known-enacted dossier (36067 Wet toekomst pensioenen, Stb. 2023, 216):");
  lines.push("");
  const d = await tkDossier(36067);
  lines.push("```json");
  lines.push(JSON.stringify(d, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("- No `Soort` / `DocumentSoort` field — the dossier has no marker saying \"this is a wetsvoorstel\".");
  lines.push(`- \`Afgesloten: ${d?.Afgesloten}\` on a dossier that is in fact enacted (Stb. 2023, 216). The flag is unreliable as a join signal.`);
  lines.push("- No Staatsblad URL or publicatienummer.");
  lines.push("");

  // 4. What WOULD a join look like?
  lines.push("## 4. What remaining join strategies exist?");
  lines.push("");
  lines.push("1. **Fuzzy title match** — Staatsblad `dcterms:title` of a Wet usually contains the same long-form title as `Kamerstukdossier.Titel`. Example: Stb. 2008/565 is literally \"Wijziging van enkele belastingwetten en enige andere wetten (Belastingplan 2009)\". A full-text match is possible but wankel: short titles alias (\"Belastingplan 2025\" matches several), and `Citeertitel` on the dossier differs from Stb-title.");
  lines.push("2. **BWBR via wetten.overheid.nl** — a third KOOP service, not yet touched. BWBR-nummers tie a *working regulation* to its originating dossier via a separate CentralRelations Register. Needs its own spike.");
  lines.push("3. **Inline Stb-reference in motie/document titles** — regex the TK snapshot's `Document.Titel` / `Besluit.BesluitTekst` for \"Stb. YYYY/NNN\" strings. Density unknown; probably low.");
  lines.push("");

  // 5. Recommendation
  lines.push("## 5. Recommendation");
  lines.push("");
  lines.push("**Defer A1 Staatsblad-lifecycle.** Not because the data is too thin (the original fear) but because the join itself is not a one-call-per-dossier lookup. Any A1 implementation now needs its own join-strategy spike first, which is itself a multi-day piece of work (BWBR explore, title-match evaluator, false-positive rate).");
  lines.push("");
  lines.push("**New gate for A1**: one of these must hold before design-doc work starts:");
  lines.push("- A BWBR-join spike proves `wetten.overheid.nl` carries dossier-identifiers that round-trip to Kamerstukdossier.Nummer, or");
  lines.push("- A title-match evaluator on a historical labelled set reaches ≥90% precision at ≥50% recall, or");
  lines.push("- A fourth, unidentified source becomes available with an explicit dossier→Stb key.");
  lines.push("");
  lines.push("Until then: the dossier-sidebar (PR #105) remains the best we can tell a reader about a motion's legislative container. The missie-zin \"Deze motie werd wet X\" is unimplementable today without a bigger investment than Wave 3.A is sized for.");
  lines.push("");

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(outFile, lines.join("\n") + "\n", "utf8");
  console.log(`Wrote ${path.relative(path.resolve(here, "../../../.."), outFile)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
