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

// README.md and apps/politiek/README.md: counts live in a managed block
// rendered below; keep them out of this regex list so there is one source
// of truth per file.
const replacements = [
  [
    "docs/roadmap.md",
    /67\d+ moties/,
    `${data.count} moties`,
  ],
  [
    "docs/roadmap.md",
    /1\d\d met één directe stemmingbesluit en 1\d\d zonder/,
    `${withDecisions} met één directe stemmingbesluit en ${withoutDecisions} zonder`,
  ],
  [
    "docs/roadmap.md",
    /1\d\d moties met één direct stemmingbesluit en 1\d\d zonder/,
    `${withDecisions} moties met één direct stemmingbesluit en ${withoutDecisions} zonder`,
  ],
  [
    "docs/roadmap.md",
    /Dat zijn \d+ fractieregels/,
    `Dat zijn ${factionRows} fractieregels`,
  ],
  [
    "docs/roadmap.md",
    /250 van 67\d+/,
    `250 van ${data.count}`,
  ],
  [
    "docs/agent-ops.md",
    /250\/67\d+\/1\d\d\/1\d\d en 2\d+ fractieregels/,
    `250/${data.count}/${withDecisions}/${withoutDecisions} en ${factionRows} fractieregels`,
  ],
  [
    "docs/agent-ops.md",
    /250\/67\d+\/1\d\d\/1\d\d\/1\d\d\/2\d+/,
    `250/${data.count}/${withDecisions}/${withoutDecisions}/${factionRows}`,
  ],
  [
    "docs/agent-ops.md",
    /250\/67\d+\/1\d\d\/1\d\d\/2\d+-cijfers/,
    `250/${data.count}/${withDecisions}/${withoutDecisions}/${factionRows}-cijfers`,
  ],
  [
    "docs/agent-ops.md",
    /250 items, 67\d+ in de bron, 1\d\d met één besluit, 1\d\d zonder, 2\d+ fractieregels/,
    `250 items, ${data.count} in de bron, ${withDecisions} met één besluit, ${withoutDecisions} zonder, ${factionRows} fractieregels`,
  ],
  [
    "docs/agent-swarm.md",
    /250 items, 67\d+ moties\s+in de bron, 1\d\d met één direct stemmingbesluit, 1\d\d zonder, 2\d+\s+fractieregels/,
    `250 items, ${data.count} moties in de bron, ${withDecisions} met één direct stemmingbesluit, ${withoutDecisions} zonder, ${factionRows} fractieregels`,
  ],
  [
    "docs/deploy.md",
    /67\d+ moties/,
    `${data.count} moties`,
  ],
  [
    "docs/deploy.md",
    /67\d+ in de bron/,
    `${data.count} in de bron`,
  ],
];

let changed = false;
for (const [file, pattern, replacement] of replacements) {
  const filePath = path.join(repoRoot, file);
  const text = fs.readFileSync(filePath, "utf8");
  if (!pattern.test(text)) {
    console.log(`skip ${file}: pattern not found`);
    continue;
  }
  const next = text.replace(
    pattern.flags.includes("g") ? pattern : new RegExp(pattern.source, `${pattern.flags}g`),
    replacement,
  );
  if (next !== text) {
    fs.writeFileSync(filePath, next, "utf8");
    changed = true;
    console.log(`updated ${file}`);
  }
}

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