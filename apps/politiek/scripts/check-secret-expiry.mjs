#!/usr/bin/env node
// Reads src/data/secret-expiry.json and warns on entries within 30 days
// of expiry (exit 1), fails on entries within 7 days (exit 2).
//
// This check tracks dates Julian has declared and committed; it does
// not query Cloudflare or GitHub for real expiries. The intent is to
// reduce the mental overhead of remembering rotation deadlines,
// not to be an authoritative source.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const configPath = path.join(appRoot, "src/data/secret-expiry.json");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const now = new Date();
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const warnings = [];
const criticals = [];

for (const entry of config.entries) {
  const expiry = new Date(entry.expires);
  if (Number.isNaN(expiry.getTime())) {
    warnings.push(`${entry.name}: invalid expires date "${entry.expires}"`);
    continue;
  }
  const daysLeft = Math.floor((expiry - now) / MS_PER_DAY);
  if (daysLeft < 7) {
    criticals.push(`${entry.name}: ${daysLeft} days left (expires ${entry.expires})`);
  } else if (daysLeft < 30) {
    warnings.push(`${entry.name}: ${daysLeft} days left (expires ${entry.expires})`);
  }
}

if (criticals.length) {
  console.error("CRITICAL — secret expiry within 7 days:");
  for (const c of criticals) console.error(`  ${c}`);
  console.error("");
  console.error("Rotate now, then update expires in src/data/secret-expiry.json.");
  process.exit(2);
}

if (warnings.length) {
  console.error("WARN — secret expiry within 30 days:");
  for (const w of warnings) console.error(`  ${w}`);
  console.error("");
  console.error("Plan the rotation per the rotateBy line in src/data/secret-expiry.json.");
  process.exit(1);
}

console.log(`Secret expiry OK: all ${config.entries.length} entries are > 30 days from expiry.`);
