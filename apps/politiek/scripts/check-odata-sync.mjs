#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const manifestPath = path.resolve(
  args.manifest || path.join(repoRoot, "syncfeed/odata-sync.json"),
);
const dbPath = path.resolve(args.db || path.join(repoRoot, "syncfeed/syncfeed.sqlite"));
const maxAgeHours = Number(args["max-age-hours"] || 26);

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) fail(`manifest not found: ${manifestPath}`);

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
} catch (error) {
  fail(`manifest is not valid JSON: ${error.message}`);
}

if (manifest.dryRun === true) fail("manifest is a dry run, not a committed sync");
if (!Number.isFinite(manifest.items) || manifest.items <= 0) {
  fail("manifest has no positive item count");
}
if (!Number.isFinite(manifest.entities) || manifest.entities <= 0) {
  fail("manifest has no positive entity count");
}
const processed = (manifest.inserted || 0) + (manifest.updated || 0) + (manifest.unchanged || 0);
if (processed !== manifest.entities) {
  fail(`processed ${processed} does not match ${manifest.entities} entities`);
}
if (!/^[a-f0-9]{64}$/.test(String(manifest.checksum || ""))) {
  fail("manifest has no sha256 checksum");
}

const fetchedAt = Date.parse(manifest.fetchedAt);
if (!Number.isFinite(fetchedAt)) fail("manifest has no valid fetchedAt");
const ageHours = (Date.now() - fetchedAt) / 3_600_000;
if (ageHours > maxAgeHours) {
  fail(`manifest is ${ageHours.toFixed(1)}h old; limit is ${maxAgeHours}h`);
}

if (!fs.existsSync(dbPath)) fail(`database not found: ${dbPath}`);

let count;
try {
  const db = new DatabaseSync(dbPath);
  count = db.prepare("SELECT COUNT(*) AS count FROM entities").get().count;
  db.close();
} catch (error) {
  fail(`database is not readable: ${error.message}`);
}

if (count < manifest.entities) {
  fail(`database has ${count} entities; manifest expects at least ${manifest.entities}`);
}

console.log(
  `OK: ${manifest.items} items, ${manifest.entities} entities, ${ageHours.toFixed(1)}h old, database ${count} entities`,
);