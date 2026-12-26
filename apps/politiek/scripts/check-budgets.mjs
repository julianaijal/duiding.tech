#!/usr/bin/env node
// Enforces build-output budgets defined in src/data/budgets.json.
// Run after `npm run build`. Exits non-zero on any budget exceeded.
//
// Budgets are not optimisation targets; they are a guard against silent
// accumulation. If a PR genuinely needs more room, lift the budget in
// that PR and say why in the commit message.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const distRoot = path.join(appRoot, "dist");
const budgetsPath = path.join(appRoot, "src/data/budgets.json");

const { budgets } = JSON.parse(fs.readFileSync(budgetsPath, "utf8"));

const walkSize = (dir) => {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += walkSize(full);
    else total += fs.statSync(full).size;
  }
  return total;
};

const walkFiles = (dir, match) => {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
};

if (!fs.existsSync(distRoot)) {
  console.error("No dist/ directory; run `npm run build` first.");
  process.exit(1);
}

const results = [];

const distBytes = walkSize(distRoot);
const distMB = distBytes / (1024 * 1024);
results.push({
  name: "distTotalMB",
  limit: budgets.distTotalMB.limit,
  current: distMB,
  display: `${distMB.toFixed(1)} MB`,
});

const pagefindDir = path.join(distRoot, "pagefind");
if (fs.existsSync(pagefindDir)) {
  const pagefindBytes = walkSize(pagefindDir);
  const pagefindMB = pagefindBytes / (1024 * 1024);
  results.push({
    name: "pagefindIndexMB",
    limit: budgets.pagefindIndexMB.limit,
    current: pagefindMB,
    display: `${pagefindMB.toFixed(2)} MB`,
  });
}

const motionDir = path.join(distRoot, "moties");
if (fs.existsSync(motionDir)) {
  const motionFiles = walkFiles(motionDir, (f) => f.endsWith("index.html"));
  const totalBytes = motionFiles.reduce((s, f) => s + fs.statSync(f).size, 0);
  const avgKB = motionFiles.length ? totalBytes / motionFiles.length / 1024 : 0;
  results.push({
    name: "averageMotionHtmlKB",
    limit: budgets.averageMotionHtmlKB.limit,
    current: avgKB,
    display: `${avgKB.toFixed(1)} KB (over ${motionFiles.length} pages)`,
  });
}

const overBudget = results.filter((r) => r.current > r.limit);

for (const r of results) {
  const status = r.current > r.limit ? "OVER" : "ok";
  console.log(`[${status}] ${r.name}: ${r.display} (limit ${r.limit})`);
}

if (overBudget.length) {
  console.error("");
  console.error("Budget(s) exceeded. Lift the limit in src/data/budgets.json if intentional, or reduce the output.");
  process.exit(1);
}

console.log(`Budgets OK: ${results.length} checks passed.`);
