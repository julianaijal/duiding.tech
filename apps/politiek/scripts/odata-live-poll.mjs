#!/usr/bin/env node
/**
 * Live OData polling prototype (phase 1).
 *
 * Polls the Tweede Kamer OData feed for the 250 most recently changed Moties,
 * writes them idempotently to SQLite, and advances a local checkpoint only
 * after the write succeeded. This is a local prototype: it does not publish to
 * the website and does not modify the live data.
 *
 * Usage:
 *   node scripts/odata-live-poll.mjs --once
 *   node scripts/odata-live-poll.mjs --loop --interval-seconds=300
 *   node scripts/odata-live-poll.mjs --once --input=/tmp/snapshot.json
 *   node scripts/odata-live-poll.mjs --once --dry-run
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
const fetchScript = new URL("./fetch-recent-moties.mjs", import.meta.url).pathname;
const bootstrapScript = new URL("./odata-bootstrap.mjs", import.meta.url).pathname;

const args = parseArgs(process.argv.slice(2));
const dbPath = path.resolve(args.db || path.join(repoRoot, "syncfeed/odata-live.sqlite"));
const statePath = path.resolve(args.state || path.join(repoRoot, "syncfeed/odata-live-state.json"));
const top = Number(args.top || 250);
const orderby = args.orderby || "GewijzigdOp desc";
const loop = args.loop === "true" || args.loop === "";
const intervalSeconds = Number(args["interval-seconds"] || 300);
const once = !loop || args.once === "true" || args.once === "";
const dryRun = args["dry-run"] === "true" || args["dry-run"] === "";
const json = args.json === "true" || args.json === "";
const maxLagSeconds = Number(args["max-lag-seconds"] || 600);

function parseArgs(argv) {
  const result = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    result[key] = value;
  }
  return result;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function run(script, scriptArgs) {
  return spawnSync(process.execPath, [script, ...scriptArgs], { encoding: "utf8" });
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
}

function latestUpdated(items) {
  let latest = null;
  for (const item of items || []) {
    const timestamp = item.gewijzigdOp || item.fetchedAt;
    if (!timestamp) continue;
    const time = Date.parse(timestamp);
    if (!Number.isFinite(time)) continue;
    if (!latest || time > Date.parse(latest)) latest = timestamp;
  }
  return latest;
}

function runCycle() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "odata-live-"));
  try {
    const inputPath = path.resolve(args.input || path.join(tmp, "recent.json"));
    if (!args.input) {
      const fetchResult = run(fetchScript, [
        `--orderby=${orderby}`,
        `--top=${top}`,
        `--output=${inputPath}`,
        `--manifest=${path.join(tmp, "fetch-manifest.json")}`
      ]);
      if (fetchResult.status !== 0) {
        throw new Error(fetchResult.stderr || fetchResult.stdout || "OData fetch failed");
      }
    }

    const snapshot = JSON.parse(fs.readFileSync(inputPath, "utf8"));
    const bootstrapManifest = path.join(tmp, "bootstrap.json");
    const bootstrapArgs = [
      `--input=${inputPath}`,
      `--db=${dbPath}`,
      `--manifest=${bootstrapManifest}`,
      "--json"
    ];
    if (!dryRun) bootstrapArgs.push("--commit");

    const bootstrapResult = run(bootstrapScript, bootstrapArgs);
    if (bootstrapResult.status !== 0) {
      throw new Error(bootstrapResult.stderr || bootstrapResult.stdout || "OData bootstrap failed");
    }

    const summary = JSON.parse(bootstrapResult.stdout);
    const newWatermark = latestUpdated(snapshot.items);
    const newTime = newWatermark ? Date.parse(newWatermark) : null;
    const previous = dryRun ? null : readJson(statePath);
    const previousTime = previous?.watermark ? Date.parse(previous.watermark) : null;
    const checkpoint =
      newTime !== null && (!previousTime || newTime >= previousTime)
        ? newWatermark
        : previous?.watermark || null;
    const lagSeconds =
      newTime !== null
        ? Math.max(0, Math.round((Date.now() - newTime) / 1000))
        : previousTime !== null && Number.isFinite(previousTime)
          ? Math.max(0, Math.round((Date.now() - previousTime) / 1000))
          : null;
    const regressed = previousTime !== null && newTime !== null && newTime < previousTime;
    const pollAgeSeconds = previous?.lastRunAt
      ? Math.max(0, Math.round((Date.now() - Date.parse(previous.lastRunAt)) / 1000))
      : 0;

    const state = {
      version: 1,
      lastRunAt: new Date().toISOString(),
      watermark: checkpoint,
      top,
      orderby,
      items: snapshot.items?.length || 0,
      entities: summary.entities,
      inserted: summary.inserted,
      updated: summary.updated,
      unchanged: summary.unchanged,
      lagSeconds,
      pollAgeSeconds,
      lagWarning: lagSeconds > maxLagSeconds,
      stale: pollAgeSeconds >= Math.max(600, intervalSeconds * 2) || regressed,
      regressed,
      fetchedAt: snapshot.fetchedAt || null,
      checksum: summary.checksum || null,
      dryRun
    };

    if (!dryRun) writeJsonAtomic(statePath, state);
    return { state, summary };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function printResult({ state, summary }) {
  if (json) {
    console.log(JSON.stringify({ state, summary }, null, 2));
    return;
  }
  console.log("OData live poll");
  console.log(`  items: ${state.items}; entities: ${state.entities}`);
  console.log(
    `  insert/update/unchanged: ${summary.inserted}/${summary.updated}/${summary.unchanged}`
  );
  console.log(`  watermark: ${state.watermark || "unknown"}`);
  console.log(`  poll age: ${state.pollAgeSeconds}s`);
  console.log(`  lag: ${state.lagSeconds === null ? "unknown" : `${state.lagSeconds}s`}`);
  if (state.lagWarning) {
    console.log(`  note: newest item is older than ${maxLagSeconds}s (quiet periods are normal; heartbeat is separate)`);
  }
  if (state.stale) console.log("  WARN: pipeline stale (heartbeat or regression)");
  console.log(`  database: ${dryRun ? "(dry run, no write)" : dbPath}`);
  console.log(`  state: ${dryRun ? "(dry run, no write)" : statePath}`);
}

let failures = 0;
while (true) {
  try {
    const result = runCycle();
    failures = 0;
    printResult(result);
    if (once) break;
  } catch (error) {
    failures += 1;
    console.error(`ERROR: ${error.message}`);
    if (once) {
      process.exitCode = 1;
      break;
    }
    const backoff = Math.min(300, 30 * 2 ** Math.min(failures, 4));
    console.error(`retrying in ${backoff}s`);
    await sleep(backoff * 1000);
    continue;
  }
  if (once) break;
  await sleep(intervalSeconds * 1000);
}