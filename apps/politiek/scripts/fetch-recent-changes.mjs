#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const fetchScript = new URL("./fetch-recent-moties.mjs", import.meta.url).pathname;
const dataPath = path.join(appRoot, "src/data/recent-changes.json");
const manifestPath = path.join(appRoot, "src/data/recent-changes.manifest.json");

const result = spawnSync(
  process.execPath,
  [
    fetchScript,
    "--orderby=GewijzigdOp desc",
    `--output=${dataPath}`,
    `--manifest=${manifestPath}`,
    "--checksum-target=src/data/recent-changes.json",
  ],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);