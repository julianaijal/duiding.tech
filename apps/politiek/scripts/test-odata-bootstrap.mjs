import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const script = new URL("./odata-bootstrap.mjs", import.meta.url).pathname;
const input = new URL("../src/data/recent-moties.json", import.meta.url).pathname;

function runBootstrap(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

function readEntities(dbPath) {
  const db = new DatabaseSync(dbPath);
  const rows = db.prepare("SELECT id, version, raw, deleted FROM entities ORDER BY id").all();
  db.close();
  return rows;
}

function expectedEntityCount(snapshot) {
  const ids = new Set();
  for (const item of snapshot.items) {
    ids.add(item.id);
    for (const stemming of item.stemmingen || []) {
      ids.add(stemming.besluitId);
      for (const fractie of stemming.fracties || []) ids.add(fractie.id);
    }
  }
  return ids.size;
}

function bootstrap(tmpDir, extraArgs = []) {
  const dbPath = path.join(tmpDir, "syncfeed.sqlite");
  const manifestPath = path.join(tmpDir, "bootstrap.json");
  const result = runBootstrap([
    "--commit",
    `--db=${dbPath}`,
    `--manifest=${manifestPath}`,
    "--json",
    ...extraArgs,
  ]);
  assert.equal(result.status, 0, result.stderr);
  return { dbPath, manifestPath, summary: JSON.parse(result.stdout) };
}

test("OData bootstrap inserts the snapshot and a rerun is idempotent", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-bootstrap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const snapshot = JSON.parse(fs.readFileSync(input, "utf8"));
  const expected = expectedEntityCount(snapshot);

  const first = bootstrap(dir);
  assert.equal(first.summary.entities, expected);
  assert.equal(first.summary.inserted, expected);
  assert.equal(first.summary.updated, 0);
  assert.equal(first.summary.unchanged, 0);
  assert.equal(fs.existsSync(first.manifestPath), true);

  const second = bootstrap(dir);
  assert.equal(second.summary.inserted, 0);
  assert.equal(second.summary.updated, 0);
  assert.equal(second.summary.unchanged, expected);
  assert.equal(readEntities(first.dbPath).length, expected);
});

test("a newer snapshot updates newer entities and leaves older ones alone", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-bootstrap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  bootstrap(dir);

  const snapshot = JSON.parse(fs.readFileSync(input, "utf8"));
  snapshot.items[0].gewijzigdOp = "2027-01-01T00:00:00Z";
  const updatedPath = path.join(dir, "updated.json");
  fs.writeFileSync(updatedPath, JSON.stringify(snapshot));

  const result = bootstrap(dir, ["--input=" + updatedPath]);
  assert.equal(result.summary.inserted, 0);
  assert.ok(result.summary.updated > 0);
  assert.equal(result.summary.inserted + result.summary.updated + result.summary.unchanged, result.summary.entities);

  const rows = readEntities(result.dbPath);
  const updatedRow = rows.find((row) => row.id === snapshot.items[0].id);
  assert.ok(updatedRow);
  assert.match(updatedRow.raw, /2027-01-01/);
});

test("an afgedaan motion is marked deleted while its decisions stay active", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-bootstrap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  bootstrap(dir);

  const snapshot = JSON.parse(fs.readFileSync(input, "utf8"));
  const target = snapshot.items.find((item) => item.stemmingen?.length);
  assert.ok(target, "expected a motion with decisions");
  target.afgedaan = true;
  target.gewijzigdOp = "2027-01-01T00:00:00Z";

  const updatedPath = path.join(dir, "updated.json");
  fs.writeFileSync(updatedPath, JSON.stringify(snapshot));

  const result = bootstrap(dir, ["--input=" + updatedPath]);
  assert.equal(result.summary.inserted, 0);
  assert.ok(result.summary.updated > 0);

  const rows = readEntities(result.dbPath);
  const motion = rows.find((row) => row.id === target.id);
  assert.equal(motion.deleted, 1);
  for (const stemming of target.stemmingen) {
    const decision = rows.find((row) => row.id === stemming.besluitId);
    assert.equal(decision.deleted, 0);
  }

  const second = bootstrap(dir, ["--input=" + updatedPath]);
  assert.equal(second.summary.updated, 0);
  assert.equal(second.summary.unchanged, result.summary.entities);
});

test("a newer version in the database is not overwritten by an older snapshot", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-bootstrap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const snapshot = JSON.parse(fs.readFileSync(input, "utf8"));
  const expected = expectedEntityCount(snapshot);
  bootstrap(dir);

  const faction = snapshot.items
    .flatMap((item) => item.stemmingen || [])
    .flatMap((stemming) => stemming.fracties || [])[0];
  assert.ok(faction?.id, "expected a faction with an id");

  const db = new DatabaseSync(path.join(dir, "syncfeed.sqlite"));
  db.prepare("UPDATE entities SET version = ? WHERE id = ?").run(
    "2028-01-01T00:00:00Z",
    faction.id,
  );
  db.close();

  const result = bootstrap(dir);
  assert.equal(result.summary.inserted, 0);
  assert.equal(result.summary.updated, 0);
  assert.equal(result.summary.unchanged, expected);

  const rows = readEntities(result.dbPath);
  const factionRow = rows.find((row) => row.id === faction.id);
  assert.equal(factionRow.version, "2028-01-01T00:00:00Z");
});

test("dry-run against a fresh database reports the missing entities", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odata-bootstrap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const dbPath = path.join(dir, "syncfeed.sqlite");
  const result = spawnSync(
    process.execPath,
    [script, `--db=${dbPath}`, "--json"],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);

  const summary = JSON.parse(result.stdout);
  assert.equal(summary.dryRun, true);
  assert.equal(summary.inserted, expectedEntityCount(JSON.parse(fs.readFileSync(input, "utf8"))));
  assert.equal(summary.updated, 0);
  assert.equal(summary.unchanged, 0);
  assert.equal(fs.existsSync(dbPath), false);
});