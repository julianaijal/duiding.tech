#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const checkScript = new URL("./check-data.mjs", import.meta.url).pathname;
const dataPath = path.join(appRoot, "src/data/recent-changes.json");
const manifestPath = path.join(appRoot, "src/data/recent-changes.manifest.json");

const result = spawnSync(
  process.execPath,
  [
    checkScript,
    `--data=${dataPath}`,
    `--manifest=${manifestPath}`,
    "--order-field=gewijzigdOp",
    "--checksum-target=src/data/recent-changes.json",
    // check-data.mjs defaults --min-items to 3000 (the full /moties/ snapshot
    // floor). recent-changes.json is capped at 250 by design (OData top=250 for
    // /actueel/), so inherit that cap from the manifest instead of tripping the
    // full-snapshot tripwire.
    "--min-items=250",
  ],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);