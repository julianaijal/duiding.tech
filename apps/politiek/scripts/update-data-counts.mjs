import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderReadmeCountsBlock, replaceReadmeCountsBlock } from "./lib/readme-counts.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");
const dataPath = path.join(appRoot, "src/data/recent-moties.json");
const manifestPath = path.join(appRoot, "src/data/recent-moties.manifest.json");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const withDecisions = data.items.filter((item) => item.stemmingen?.length).length;
const withoutDecisions = data.items.length - withDecisions;
const factionRows = data.items.reduce(
  (sum, item) =>
    sum +
    (item.stemmingen || []).reduce(
      (rows, decision) => rows + (decision.fracties || []).length,
      0,
    ),
  0,
);

// Counts live in the <!-- counts:start -->/<!-- counts:end --> block of each
// README; the shared renderer in lib/readme-counts.mjs is the single source
// of truth, and check:docs enforces drift. Nothing else needs to be touched.
let changed = false;
const readmeBlock = renderReadmeCountsBlock({ manifest, withDecisions, withoutDecisions, factionRows });
for (const file of ["README.md", "apps/politiek/README.md"]) {
  const filePath = path.join(repoRoot, file);
  const text = fs.readFileSync(filePath, "utf8");
  const next = replaceReadmeCountsBlock(text, readmeBlock);
  if (next === text) continue;
  fs.writeFileSync(filePath, next, "utf8");
  changed = true;
  console.log(`updated ${file} (counts block)`);
}

console.log(
  `counts: items=${data.items.length}, source=${data.count}, decisions=${withDecisions}/${withoutDecisions}, factionRows=${factionRows}`,
);
if (!changed) console.log("no document counts changed");
