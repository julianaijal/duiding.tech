#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const inputPath = path.resolve(
  args.input || path.join(appRoot, "src/data/recent-moties.json"),
);
const dbPath = path.resolve(args.db || path.join(repoRoot, "syncfeed/syncfeed.sqlite"));
const manifestPath = path.resolve(
  args.manifest || path.join(repoRoot, "syncfeed/bootstrap.json"),
);
const commit = args.commit === "true" || args.commit === "";
const json = args.json === "true" || args.json === "";

const SCHEMA = `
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
`;

function countBy(entities) {
  const counts = {};
  for (const entity of entities) {
    counts[entity.category] = (counts[entity.category] || 0) + 1;
  }
  return counts;
}

function buildEntities(snapshot) {
  const byId = new Map();
  const duplicates = [];

  const add = (entity) => {
    if (!entity.id) return;
    const existing = byId.get(entity.id);
    if (!existing) {
      byId.set(entity.id, entity);
      return;
    }
    if (entity.version > existing.version) {
      duplicates.push({ id: entity.id, kept: entity.version, previous: existing.version });
      byId.set(entity.id, entity);
    } else {
      duplicates.push({ id: entity.id, kept: existing.version, previous: entity.version });
    }
  };

  for (const item of snapshot.items || []) {
    if (!item.id) continue;
    const version = item.gewijzigdOp || item.fetchedAt || new Date().toISOString();

    add({
      id: item.id,
      entity_id: item.id,
      source_updated: version,
      updated: version,
      category: "Motie",
      deleted: item.afgedaan ? 1 : 0,
      soort: item.soort || null,
      status: item.status || null,
      enclosure: null,
      raw: JSON.stringify(item),
      version,
    });

    for (const stemming of item.stemmingen || []) {
      if (!stemming.besluitId) continue;

      add({
        id: stemming.besluitId,
        entity_id: stemming.besluitId,
        source_updated: version,
        updated: version,
        category: /^Stemmen/i.test(stemming.besluitSoort || "")
          ? "Stemming"
          : "Besluit",
        deleted: 0,
        soort: stemming.besluitSoort || null,
        status: stemming.status || null,
        enclosure: null,
        raw: JSON.stringify(stemming),
        version,
      });

      for (const fractie of stemming.fracties || []) {
        if (!fractie.id) continue;
        add({
          id: fractie.id,
          entity_id: fractie.id,
          source_updated: version,
          updated: version,
          category: "Fractie",
          deleted: 0,
          soort: null,
          status: null,
          enclosure: null,
          raw: JSON.stringify(fractie),
          version,
        });
      }
    }
  }

  return { entities: [...byId.values()], duplicates };
}

function classify(entities, selectEntity) {
  const counts = { inserted: 0, updated: 0, unchanged: 0 };
  for (const entity of entities) {
    const existing = selectEntity.get(entity.id);
    if (!existing) counts.inserted += 1;
    else if (Date.parse(entity.version) > Date.parse(existing.version)) counts.updated += 1;
    else counts.unchanged += 1;
  }
  return counts;
}

function openDb() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA);
  return db;
}

function commitBootstrap(entities, duplicates, checksum) {
  const db = openDb();
  const now = new Date().toISOString();
  const selectEntity = db.prepare("SELECT version, first_seen FROM entities WHERE id = ?");
  const insertEntity = db.prepare(`
    INSERT INTO entities
      (id, entity_id, source_updated, updated, category, deleted, soort, status,
       enclosure, raw, first_seen, last_seen, version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateEntity = db.prepare(`
    UPDATE entities SET
      entity_id = ?, source_updated = ?, updated = ?, category = ?, deleted = ?,
      soort = ?, status = ?, enclosure = ?, raw = ?, first_seen = ?, last_seen = ?,
      version = ?
    WHERE id = ?
  `);
  const insertVersion = db.prepare(`
    INSERT OR IGNORE INTO entity_versions (entity_id, version, raw, seen_at)
    VALUES (?, ?, ?, ?)
  `);

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  db.exec("BEGIN");
  try {
    for (const entity of entities) {
      const existing = selectEntity.get(entity.id);
      if (!existing) {
        insertEntity.run(
          entity.id,
          entity.entity_id,
          entity.source_updated,
          entity.updated,
          entity.category,
          entity.deleted,
          entity.soort,
          entity.status,
          entity.enclosure,
          entity.raw,
          now,
          now,
          entity.version,
        );
        insertVersion.run(entity.id, entity.version, entity.raw, now);
        inserted += 1;
        continue;
      }

      if (Date.parse(entity.version) > Date.parse(existing.version)) {
        updateEntity.run(
          entity.entity_id,
          entity.source_updated,
          entity.updated,
          entity.category,
          entity.deleted,
          entity.soort,
          entity.status,
          entity.enclosure,
          entity.raw,
          existing.first_seen ?? now,
          now,
          entity.version,
          entity.id,
        );
        insertVersion.run(entity.id, entity.version, entity.raw, now);
        updated += 1;
      } else {
        unchanged += 1;
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.close();
  }

  return {
    inserted,
    updated,
    unchanged,
    duplicates: duplicates.length,
    entities: entities.length,
    byType: countBy(entities),
    checksum,
  };
}

function planBootstrap(entities, duplicates, checksum) {
  if (!fs.existsSync(dbPath)) {
    return {
      inserted: entities.length,
      updated: 0,
      unchanged: 0,
      database: null,
    };
  }

  const db = openDb();
  const selectEntity = db.prepare("SELECT version FROM entities WHERE id = ?");
  const counts = classify(entities, selectEntity);
  db.close();
  return { ...counts, database: dbPath, checksum };
}

const snapshot = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const { entities, duplicates } = buildEntities(snapshot);
const checksum = crypto.createHash("sha256").update(fs.readFileSync(inputPath)).digest("hex");
const now = new Date().toISOString();

if (!commit) {
  const plan = planBootstrap(entities, duplicates, checksum);
  const summary = {
    dryRun: true,
    input: inputPath,
    items: snapshot.items?.length || 0,
    entities: entities.length,
    byType: countBy(entities),
    duplicates: duplicates.length,
    ...plan,
    manifest: null,
  };
  if (json) {
    console.log(JSON.stringify(summary));
  } else {
    console.log("OData bootstrap dry-run");
    console.log(`  input: ${inputPath}`);
    console.log(`  items: ${summary.items}`);
    console.log(`  entities: ${summary.entities}`);
    console.log(`  byType: ${JSON.stringify(summary.byType)}`);
    console.log(`  duplicates: ${summary.duplicates}`);
    console.log(
      `  would insert/update/unchanged: ${plan.inserted}/${plan.updated}/${plan.unchanged}`,
    );
    console.log(`  database: ${plan.database || "(none)"}`);
  }
  process.exit(0);
}

const result = commitBootstrap(entities, duplicates, checksum);
const manifest = {
  version: 1,
  fetchedAt: now,
  source: inputPath,
  items: snapshot.items?.length || 0,
  entities: result.entities,
  byType: result.byType,
  duplicates: result.duplicates,
  inserted: result.inserted,
  updated: result.updated,
  unchanged: result.unchanged,
  checksum,
  schemaVersion: 1,
};
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const summary = {
  dryRun: false,
  input: inputPath,
  items: snapshot.items?.length || 0,
  entities: result.entities,
  byType: result.byType,
  duplicates: result.duplicates,
  inserted: result.inserted,
  updated: result.updated,
  unchanged: result.unchanged,
  database: dbPath,
  manifest: manifestPath,
  checksum,
};

if (json) {
  console.log(JSON.stringify(summary));
} else {
  console.log("OData bootstrap");
  console.log(`  items: ${summary.items}`);
  console.log(`  entities: ${summary.entities}`);
  console.log(`  inserted: ${summary.inserted}`);
  console.log(`  updated: ${summary.updated}`);
  console.log(`  unchanged: ${summary.unchanged}`);
  console.log(`  duplicates: ${summary.duplicates}`);
  console.log(`  manifest: ${manifestPath}`);
}