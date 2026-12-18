import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

import { collectFeed } from "./lib/syncfeed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");
const syncDir = process.env.SYNC_DIR
  ? path.resolve(process.env.SYNC_DIR)
  : path.join(repoRoot, "syncfeed");
const checkpointPath = path.join(syncDir, "checkpoint.json");
const statusPath = path.join(syncDir, "status.json");
const dbPath = path.join(syncDir, "syncfeed.sqlite");
const seedPath = path.join(appRoot, "src/data/recent-moties.json");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const commit = args.commit === "true" || args.commit === "";
const useCheckpoint = args.resume === "true" || args.resume === "";
const maxPages = Number(args["max-pages"] || 1);
const maxEntries = Number(args["max-entries"] || 250);
const doSeed = args["no-seed"] !== "true";

const baseUrl =
  process.env.SYNCFEED_URL ||
  "https://gegevensmagazijn.tweedekamer.nl/SyncFeed/2.0/Feed";
const base = new URL(baseUrl);
if (args.category) base.searchParams.set("category", args.category);
if (args.content) base.searchParams.set("content", args.content);

fs.mkdirSync(syncDir, { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS motions (
    nummer TEXT PRIMARY KEY,
    subject TEXT,
    updated TEXT,
    has_decisions INTEGER NOT NULL,
    decisions INTEGER NOT NULL,
    faction_rows INTEGER NOT NULL,
    raw TEXT NOT NULL,
    seeded_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS entities (
    id TEXT PRIMARY KEY,
    entity_id TEXT,
    source_updated TEXT,
    updated TEXT,
    category TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    soort TEXT,
    status TEXT,
    enclosure TEXT,
    raw TEXT NOT NULL,
    first_seen TEXT NOT NULL,
    last_seen TEXT NOT NULL,
    version TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS entity_versions (
    entity_id TEXT NOT NULL,
    version TEXT NOT NULL,
    raw TEXT NOT NULL,
    seen_at TEXT NOT NULL,
    PRIMARY KEY (entity_id, version)
  );
  CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const motionUpsert = db.prepare(`
  INSERT INTO motions
    (nummer, subject, updated, has_decisions, decisions, faction_rows, raw, seeded_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(nummer) DO UPDATE SET
    subject = excluded.subject,
    updated = excluded.updated,
    has_decisions = excluded.has_decisions,
    decisions = excluded.decisions,
    faction_rows = excluded.faction_rows,
    raw = excluded.raw,
    seeded_at = excluded.seeded_at
`);

const entityUpsert = db.prepare(`
  INSERT INTO entities
    (id, entity_id, source_updated, updated, category, deleted, soort, status,
     enclosure, raw, first_seen, last_seen, version)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    entity_id = excluded.entity_id,
    source_updated = excluded.source_updated,
    updated = excluded.updated,
    category = excluded.category,
    deleted = excluded.deleted,
    soort = excluded.soort,
    status = excluded.status,
    enclosure = excluded.enclosure,
    raw = excluded.raw,
    last_seen = excluded.last_seen,
    version = excluded.version
`);

const versionInsert = db.prepare(`
  INSERT OR IGNORE INTO entity_versions (entity_id, version, raw, seen_at)
  VALUES (?, ?, ?, ?)
`);

const getEntity = db.prepare(
  "SELECT version, deleted, first_seen FROM entities WHERE id = ?",
);

function seedMotions() {
  if (!fs.existsSync(seedPath)) return 0;

  const snapshot = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  const now = new Date().toISOString();
  const insertMany = (items) => {
    for (const item of items) {
      const decisions = item.stemmingen || [];
      const factionRows = decisions.reduce(
        (sum, decision) => sum + (decision.fracties || []).length,
        0,
      );
      motionUpsert.run(
        item.nummer,
        item.onderwerp || item.titel || item.citeertitel || "",
        item.fetchedAt || now,
        decisions.length > 0 ? 1 : 0,
        decisions.length,
        factionRows,
        JSON.stringify(item),
        now,
      );
    }
  };
  insertMany(snapshot.items || []);
  return snapshot.items?.length || 0;
}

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

const now = new Date().toISOString();
const timestamps = entries
  .map((entry) => Date.parse(entry.updated || entry.sourceUpdated))
  .filter((value) => Number.isFinite(value))
  .sort((a, b) => a - b);
const latest = timestamps.at(-1) ?? null;
const latestUpdated = latest ? new Date(latest).toISOString() : null;
const incomingDeleted = entries.filter((entry) => entry.deleted).length;
const incomingEnclosures = entries.filter((entry) => entry.enclosure).length;

db.exec("BEGIN");

try {
  const seeded = doSeed ? seedMotions() : 0;

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  for (const entry of entries) {
    const id = entry.id;
    const entityId = entry.entityId || id;
    const version = entry.sourceUpdated || entry.updated || id;
    const versionMs = Date.parse(version) || 0;
    const seenAt = now;
    const deleted = entry.deleted ? 1 : 0;

    versionInsert.run(entityId, version, entry.raw, seenAt);

    const existing = getEntity.get(id);
    if (!existing) {
      entityUpsert.run(
        id,
        entityId,
        entry.sourceUpdated,
        entry.updated,
        entry.category,
        deleted,
        entry.soort,
        entry.status,
        entry.enclosure,
        entry.raw,
        seenAt,
        seenAt,
        version,
      );
      inserted += 1;
      continue;
    }

    const existingMs = Date.parse(existing.version) || 0;
    if (versionMs > existingMs || (versionMs === existingMs && deleted === 1 && !existing.deleted)) {
      entityUpsert.run(
        id,
        entityId,
        entry.sourceUpdated,
        entry.updated,
        entry.category,
        deleted,
        entry.soort,
        entry.status,
        entry.enclosure,
        entry.raw,
        existing.first_seen ?? seenAt,
        seenAt,
        version,
      );
      updated += 1;
    } else {
      unchanged += 1;
    }
  }

  if (!commit) {
    db.exec("ROLLBACK");
  } else {
    db.exec("COMMIT");
  }

  const entityCount = commit
    ? db.prepare("SELECT COUNT(*) AS count FROM entities").get().count
    : 0;
  const deletedCount = commit
    ? db.prepare("SELECT COUNT(*) AS count FROM entities WHERE deleted = 1").get().count
    : 0;
  const motionCount = commit
    ? db.prepare("SELECT COUNT(*) AS count FROM motions").get().count
    : 0;
  const factionRows = commit
    ? db.prepare("SELECT COALESCE(SUM(faction_rows), 0) AS total FROM motions").get().total
    : 0;

  const run = {
    fetchedAt: now,
    feedUrl: base.href,
    category: args.category ?? null,
    content: args.content ?? null,
    pages: pages.length,
    incomingEntries: entries.length,
    incomingDeleted,
    incomingEnclosures,
    inserted,
    updated,
    unchanged,
    seededMotions: seeded,
    entityCount,
    deletedCount,
    motionCount,
    factionRows,
    firstUpdated: entries[0]?.updated ?? null,
    lastUpdated: entries.at(-1)?.updated ?? null,
    latestUpdated,
    next,
    resume,
    complete,
    dryRun: !commit,
  };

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
          entries: run.incomingEntries,
          pages: run.pages,
          lastUpdated: run.lastUpdated,
          complete: run.complete,
          db: path.relative(repoRoot, dbPath),
          note: "prototype checkpoint; not a production sync",
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    fs.writeFileSync(statusPath, `${JSON.stringify(run, null, 2)}\n`, "utf8");
  }

  console.log(`Feed: ${startUrl.href}`);
  console.log(`Pages: ${pages.length}/${maxPages}`);
  console.log(`Incoming entries: ${entries.length}`);
  console.log(`Seeded motions: ${seeded}`);
  console.log(`Entities inserted/updated/unchanged: ${inserted}/${updated}/${unchanged}`);
  console.log(`Incoming deleted: ${incomingDeleted}; enclosures: ${incomingEnclosures}`);
  if (commit) {
    console.log(`DB entities: ${entityCount} (deleted: ${deletedCount})`);
    console.log(`DB motions: ${motionCount}; faction rows: ${factionRows}`);
    console.log(`Checkpoint: ${path.relative(repoRoot, checkpointPath)}`);
    console.log(`Status: ${path.relative(repoRoot, statusPath)}`);
  } else {
    console.log("Dry-run: database and checkpoint not written (use --commit)");
  }
  console.log(`Complete: ${complete}`);
  console.log(`Next: ${next ?? "(none)"}`);
  console.log(`Resume: ${resume ?? "(none)"}`);
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}