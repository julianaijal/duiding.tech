import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { collectFeed } from "./lib/syncfeed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const syncDir = process.env.SYNC_DIR
  ? path.resolve(process.env.SYNC_DIR)
  : path.join(root, "syncfeed");
const lastRunPath = path.join(syncDir, "last-run.json");
const checkpointPath = path.join(syncDir, "checkpoint.json");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const baseUrl =
  process.env.SYNCFEED_URL ||
  "https://gegevensmagazijn.tweedekamer.nl/SyncFeed/2.0/Feed";

const maxPages = Number(args["max-pages"] || 1);
const maxEntries = Number(args["max-entries"] || 250);
const commit = args.commit === "true" || args.commit === "";
const useCheckpoint = args.resume === "true" || args.resume === "";

const base = new URL(baseUrl);
if (args.category) base.searchParams.set("category", args.category);
if (args.content) base.searchParams.set("content", args.content);

const startUrl = useCheckpoint
  ? fs.existsSync(checkpointPath)
    ? (() => {
        const checkpoint = JSON.parse(fs.readFileSync(checkpointPath, "utf8"));
        return new URL(checkpoint.next ?? checkpoint.resume ?? base.href);
      })()
    : base
  : base;

const { pages, entries, next, resume, complete } = await collectFeed({
  startUrl,
  maxPages,
  maxEntries,
});

const timestamps = entries
  .map((entry) => Date.parse(entry.updated))
  .filter((value) => Number.isFinite(value))
  .sort((a, b) => a - b);
const latest = timestamps.at(-1) ?? null;
const oldest = timestamps[0] ?? null;
const latestAgeHours = latest ? (Date.now() - latest) / 3_600_000 : null;
const deleted = entries.filter((entry) => entry.deleted).length;
const enclosures = entries.filter((entry) => entry.enclosure).length;

const run = {
  fetchedAt: new Date().toISOString(),
  feedUrl: startUrl.href,
  category: args.category ?? null,
  content: args.content ?? null,
  pages: pages.length,
  entries: entries.length,
  deleted,
  enclosures,
  firstUpdated: entries[0]?.updated ?? null,
  lastUpdated: entries.at(-1)?.updated ?? null,
  oldestUpdated: oldest ? new Date(oldest).toISOString() : null,
  latestUpdated: latest ? new Date(latest).toISOString() : null,
  latestAgeHours: latestAgeHours ? Number(latestAgeHours.toFixed(1)) : null,
  next,
  resume,
  complete,
  dryRun: !commit,
};

fs.mkdirSync(syncDir, { recursive: true });
fs.writeFileSync(lastRunPath, `${JSON.stringify(run, null, 2)}\n`, "utf8");

if (commit) {
  fs.writeFileSync(
    checkpointPath,
    `${JSON.stringify(
      {
        version: 1,
        fetchedAt: run.fetchedAt,
        feedUrl: base.href,
        category: run.category,
        content: run.content,
        next,
        resume,
        entries: run.entries,
        pages: run.pages,
        lastUpdated: run.lastUpdated,
        complete: run.complete,
        note: "prototype checkpoint; not a production sync",
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
}

console.log(`Feed: ${startUrl.href}`);
console.log(`Pages: ${pages.length}/${maxPages}`);
console.log(`Entries: ${entries.length} (max ${maxEntries})`);
console.log(`Deleted: ${deleted}`);
console.log(`Enclosures: ${enclosures}`);
if (run.oldestUpdated) console.log(`Oldest updated: ${run.oldestUpdated}`);
if (run.latestUpdated) console.log(`Latest updated: ${run.latestUpdated}`);
if (run.latestAgeHours !== null) console.log(`Latest age: ${run.latestAgeHours} hours`);
console.log(`Complete: ${run.complete}`);
console.log(`Next: ${next ?? "(none)"}`);
console.log(`Resume: ${resume ?? "(none)"}`);
console.log(`Last run: ${path.relative(root, lastRunPath)}`);
console.log(
  commit
    ? `Checkpoint: ${path.relative(root, checkpointPath)}`
    : `Dry-run: checkpoint not written (use --commit to save it)`,
);