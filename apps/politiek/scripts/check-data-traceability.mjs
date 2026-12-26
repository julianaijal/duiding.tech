#!/usr/bin/env node
// Enforces the mission's traceability invariant (see docs/mission.md):
// every JSON data file under src/data/ carries a top-level verifiedAt
// timestamp, so any derived number on the site can be anchored to a
// known source date.
//
// Exits non-zero on any data file that lacks verifiedAt, or whose
// verifiedAt is not a valid ISO-ish date.
//
// Accepted anchor fields (any one suffices):
// - `verifiedAt` — manually curated data (election-seats.json, budgets.json)
// - `fetchedAt` — daily ingest output (recent-moties.json, manifests)
// - `source.verifiedAt` — nested under a source block
//
// Excluded by name:
// - motion-documents.json — derived from recent-moties.json + PDFs; its
//   per-item extractedAt covers traceability at a finer grain than a
//   top-level stamp would.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const dataRoot = path.join(appRoot, "src/data");

const EXCLUDED = new Set([
  "motion-documents.json",
]);

const problems = [];
let checked = 0;

for (const entry of fs.readdirSync(dataRoot, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
  if (EXCLUDED.has(entry.name)) continue;
  checked += 1;

  const full = path.join(dataRoot, entry.name);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (error) {
    problems.push(`${entry.name}: not valid JSON (${error.message})`);
    continue;
  }

  if (typeof parsed !== "object" || Array.isArray(parsed) || parsed === null) {
    problems.push(`${entry.name}: top-level must be an object with verifiedAt`);
    continue;
  }

  const stamp = parsed.verifiedAt ?? parsed.fetchedAt ?? parsed.source?.verifiedAt;
  if (!stamp) {
    problems.push(`${entry.name}: missing anchor (need verifiedAt, fetchedAt, or source.verifiedAt)`);
    continue;
  }

  const parsedDate = new Date(stamp);
  if (Number.isNaN(parsedDate.getTime())) {
    problems.push(`${entry.name}: verifiedAt "${stamp}" is not a parseable date`);
  }
}

if (problems.length) {
  console.error("Traceability check failed (see docs/mission.md):");
  for (const p of problems) console.error(`  ${p}`);
  console.error("");
  console.error("Every src/data/*.json file must carry a top-level verifiedAt (or source.verifiedAt) timestamp.");
  process.exit(1);
}

console.log(`Traceability OK: ${checked} data file(s) each carry a verifiedAt.`);
