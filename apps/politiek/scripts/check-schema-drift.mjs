#!/usr/bin/env node
// Compares the set of field paths currently present in
// src/data/recent-moties.json items[] with the committed baseline in
// src/data/schema-baseline.json.
//
// Exit codes:
//   0  no drift
//   1  drift detected (added or missing non-optional fields)
//
// Added fields usually mean TK OData has a new attribute we haven't
// mapped; missing non-optional fields usually mean a rename or removal
// that will silently break a feature. Either deserves a human look
// before the daily refresh proceeds blind.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const dataPath = path.join(appRoot, "src/data/recent-moties.json");
const baselinePath = path.join(appRoot, "src/data/schema-baseline.json");

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

const walk = (obj, prefix, out) => {
  if (Array.isArray(obj)) {
    for (const el of obj) walk(el, `${prefix}[]`, out);
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(p);
      walk(v, p, out);
    }
  }
};

const data = readJson(dataPath);
const baseline = readJson(baselinePath);
const expected = new Set(baseline.paths);
const optional = new Set(baseline.expectedOptional || []);

const observed = new Set();
for (const item of data.items) walk(item, "item", observed);

const added = [...observed].filter((p) => !expected.has(p)).sort();
const missing = [...expected].filter((p) => !observed.has(p) && !optional.has(p)).sort();

const problems = [];
if (added.length) problems.push(`added ${added.length}: ${added.join(", ")}`);
if (missing.length) problems.push(`missing ${missing.length} (non-optional): ${missing.join(", ")}`);

if (problems.length) {
  console.error("Schema drift detected against src/data/schema-baseline.json:");
  for (const p of problems) console.error(`  ${p}`);
  console.error("");
  console.error("If this is an intentional change (new TK OData field, deprecated field, etc.):");
  console.error("1. Review the live snapshot vs. the baseline.");
  console.error("2. Update src/data/schema-baseline.json (paths and/or expectedOptional).");
  console.error("3. Bump verifiedAt to today.");
  console.error("4. Commit as a separate schema-review PR.");
  process.exit(1);
}

console.log(`Schema OK: ${observed.size} field paths match baseline (verified ${baseline.verifiedAt}).`);
