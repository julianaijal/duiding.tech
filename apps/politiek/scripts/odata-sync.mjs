#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const orderby = args.orderby || "GewijzigdOp desc";
const top = Number(args.top || 250);
const dbPath = path.resolve(args.db || path.join(repoRoot, "syncfeed/syncfeed.sqlite"));
const manifestPath = path.resolve(
  args.manifest || path.join(repoRoot, "syncfeed/odata-sync.json"),
);
const dryRun = args["dry-run"] === "true" || args["dry-run"] === "";

const fetchScript = new URL("./fetch-recent-moties.mjs", import.meta.url).pathname;
const bootstrapScript = new URL("./odata-bootstrap.mjs", import.meta.url).pathname;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-"));

function runScript(script, scriptArgs) {
  return spawnSync(process.execPath, [script, ...scriptArgs], { encoding: "utf8" });
}

try {
  const fetchResult = runScript(fetchScript, [
    `--orderby=${orderby}`,
    `--top=${top}`,
    `--output=${path.join(tmp, "recent.json")}`,
    `--manifest=${path.join(tmp, "fetch-manifest.json")}`,
  ]);
  if (fetchResult.status !== 0) {
    console.error(fetchResult.stderr || fetchResult.stdout);
    process.exit(fetchResult.status || 1);
  }

  const bootstrapArgs = [
    `--db=${dbPath}`,
    `--input=${path.join(tmp, "recent.json")}`,
    `--manifest=${manifestPath}`,
    "--json",
  ];
  if (!dryRun) bootstrapArgs.push("--commit");

  const bootstrapResult = runScript(bootstrapScript, bootstrapArgs);
  if (bootstrapResult.status !== 0) {
    console.error(bootstrapResult.stderr || bootstrapResult.stdout);
    process.exit(bootstrapResult.status || 1);
  }

  const summary = JSON.parse(bootstrapResult.stdout);

  if (!dryRun) {
    const fetchManifest = JSON.parse(
      fs.readFileSync(path.join(tmp, "fetch-manifest.json"), "utf8"),
    );
    const manifest = {
      ...summary,
      fetchedBy: "scripts/odata-sync.mjs",
      source: fetchManifest.source,
      input: `${fetchManifest.source} (filter ${fetchManifest.filter}; orderby ${orderby}; top ${top})`,
      orderby,
      top,
      sourceCount: fetchManifest.sourceCount ?? null,
      itemCount: fetchManifest.itemCount ?? null,
      fetchedAt: fetchManifest.fetchedAt,
    };
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  }

  if (dryRun) {
    console.log(
      `OData sync dry-run: ${summary.items} items, ${summary.entities} entities, ` +
        `insert/update/unchanged ${summary.inserted}/${summary.updated}/${summary.unchanged}`,
    );
  } else {
    console.log(
      `OData sync: ${summary.items} items, ${summary.entities} entities, ` +
        `inserted/updated/unchanged ${summary.inserted}/${summary.updated}/${summary.unchanged}`,
    );
    console.log(`  orderby: ${orderby}; top: ${top}`);
    console.log(`  database: ${dbPath}`);
    console.log(`  manifest: ${manifestPath}`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}