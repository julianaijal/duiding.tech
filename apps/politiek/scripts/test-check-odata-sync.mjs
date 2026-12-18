import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const checkScript = new URL("./check-odata-sync.mjs", import.meta.url).pathname;

function runCheck(args) {
  return spawnSync(process.execPath, [checkScript, ...args], { encoding: "utf8" });
}

function createDb(dbPath, count) {
  const db = new DatabaseSync(dbPath);
  db.exec("CREATE TABLE entities (id TEXT PRIMARY KEY, version TEXT NOT NULL, raw TEXT NOT NULL)");
  const insert = db.prepare("INSERT INTO entities (id, version, raw) VALUES (?, ?, ?)");
  for (let index = 0; index < count; index += 1) {
    insert.run(`id-${index}`, "2026-01-01T00:00:00Z", "{}");
  }
  db.close();
}

function writeManifest(dir, overrides = {}) {
  const manifestPath = path.join(dir, "odata-sync.json");
  const manifest = {
    dryRun: false,
    items: 250,
    entities: 3,
    inserted: 1,
    updated: 1,
    unchanged: 1,
    checksum: "a".repeat(64),
    fetchedAt: new Date().toISOString(),
    ...overrides,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifestPath;
}

test("accepts a fresh manifest with matching database counts", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  createDb(dbPath, 3);
  const manifestPath = writeManifest(dir);

  const result = runCheck([`--manifest=${manifestPath}`, `--db=${dbPath}`]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /OK: 250 items, 3 entities/);
});

test("rejects a stale manifest", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  createDb(dbPath, 3);
  const manifestPath = writeManifest(dir, {
    fetchedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  });

  const result = runCheck([
    `--manifest=${manifestPath}`,
    `--db=${dbPath}`,
    "--max-age-hours=26",
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /old/);
});

test("rejects a database with fewer entities than the manifest", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  createDb(dbPath, 3);
  const manifestPath = writeManifest(dir, {
    entities: 4,
    inserted: 2,
    updated: 1,
    unchanged: 1,
  });

  const result = runCheck([`--manifest=${manifestPath}`, `--db=${dbPath}`]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /at least 4/);
});

test("rejects a dry-run manifest and inconsistent counts", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  createDb(dbPath, 3);

  const dryRunPath = writeManifest(dir, { dryRun: true });
  const dryRun = runCheck([`--manifest=${dryRunPath}`, `--db=${dbPath}`]);
  assert.equal(dryRun.status, 1);
  assert.match(dryRun.stderr, /dry run/);

  const inconsistentPath = writeManifest(dir, {
    entities: 5,
    inserted: 1,
    updated: 1,
    unchanged: 1,
  });
  const inconsistent = runCheck([
    `--manifest=${inconsistentPath}`,
    `--db=${dbPath}`,
  ]);
  assert.equal(inconsistent.status, 1);
  assert.match(inconsistent.stderr, /does not match/);
});

test("rejects a missing manifest", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-sync-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  createDb(dbPath, 3);

  const result = runCheck([
    `--manifest=${path.join(dir, "missing.json")}`,
    `--db=${dbPath}`,
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not found/);
});