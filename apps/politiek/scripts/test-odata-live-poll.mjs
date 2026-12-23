import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const poll = new URL("./odata-live-poll.mjs", import.meta.url).pathname;

function motion(id, timestamp, options = {}) {
  return {
    id: `id-${id}`,
    nummer: id,
    soort: "Motie",
    titel: `Motie ${id}`,
    gewijzigdOp: timestamp,
    afgedaan: false,
    stemmingen: [
      {
        besluitId: `besluit-${id}`,
        besluitSoort: "Stemmen - aangenomen",
        fracties: [
          { id: `fractie-${id}-1`, naam: "VVD", zetels: 22, stem: "Tegen" },
          { id: `fractie-${id}-2`, naam: "D66", zetels: 26, stem: "Voor" }
        ]
      }
    ],
    ...options
  };
}

function snapshot(items) {
  return {
    fetchedAt: new Date().toISOString(),
    source: "test",
    items
  };
}

function runPoll(args) {
  return spawnSync(process.execPath, [poll, ...args], { encoding: "utf8" });
}

function readState(statePath) {
  return JSON.parse(fs.readFileSync(statePath, "utf8"));
}

function readEntity(dbPath, id) {
  const db = new DatabaseSync(dbPath);
  const row = db.prepare("SELECT id, version, deleted, raw FROM entities WHERE id = ?").get(id);
  db.close();
  return row;
}

function fixture(t, items, name = "odata-live") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const inputPath = path.join(dir, "snapshot.json");
  fs.writeFileSync(inputPath, JSON.stringify(snapshot(items)));
  return {
    dir,
    inputPath,
    dbPath: path.join(dir, "odata-live.sqlite"),
    statePath: path.join(dir, "state.json")
  };
}

function runFixture(fixturePaths, extraArgs = []) {
  return runPoll([
    "--once",
    "--json",
    `--db=${fixturePaths.dbPath}`,
    `--state=${fixturePaths.statePath}`,
    `--input=${fixturePaths.inputPath}`,
    ...extraArgs
  ]);
}

test("OData live poll inserts a snapshot and a rerun is idempotent", (t) => {
  const paths = fixture(t, [
    motion("2026Z00001", "2026-12-01T00:00:00.000Z"),
    motion("2026Z00002", "2026-12-02T00:00:00.000Z")
  ]);

  const first = runFixture(paths);
  assert.equal(first.status, 0, first.stderr);
  const firstResult = JSON.parse(first.stdout);
  assert.equal(firstResult.state.items, 2);
  assert.equal(firstResult.state.entities, 8);
  assert.equal(firstResult.summary.inserted, 8);
  assert.equal(firstResult.summary.updated, 0);
  assert.equal(firstResult.summary.unchanged, 0);
  assert.equal(firstResult.state.watermark, "2026-12-02T00:00:00.000Z");
  assert.ok(firstResult.state.lagSeconds >= 0);

  const second = runFixture(paths);
  assert.equal(second.status, 0, second.stderr);
  const secondResult = JSON.parse(second.stdout);
  assert.equal(secondResult.summary.inserted, 0);
  assert.equal(secondResult.summary.updated, 0);
  assert.equal(secondResult.summary.unchanged, 8);
  assert.equal(secondResult.state.watermark, "2026-12-02T00:00:00.000Z");
  assert.equal(readEntity(paths.dbPath, "id-2026Z00001").version, "2026-12-01T00:00:00.000Z");
});

test("OData live poll does not overwrite a newer version with an older one", (t) => {
  const paths = fixture(t, [
    motion("2026Z00001", "2026-12-02T00:00:00.000Z"),
    motion("2026Z00002", "2026-12-01T00:00:00.000Z")
  ]);

  assert.equal(runFixture(paths).status, 0);
  assert.equal(readState(paths.statePath).watermark, "2026-12-02T00:00:00.000Z");

  const newer = fixture(t, [
    motion("2026Z00001", "2026-12-03T00:00:00.000Z"),
    motion("2026Z00002", "2026-12-01T00:00:00.000Z")
  ], "odata-live-newer");
  fs.copyFileSync(paths.inputPath, path.join(newer.dir, "old.json"));
  fs.copyFileSync(paths.dbPath, path.join(newer.dir, "odata-live.sqlite"));
  fs.copyFileSync(paths.statePath, path.join(newer.dir, "state.json"));

  const updated = runFixture(newer);
  assert.equal(updated.status, 0, updated.stderr);
  const updatedResult = JSON.parse(updated.stdout);
  assert.ok(updatedResult.summary.updated > 0);
  assert.equal(updatedResult.state.watermark, "2026-12-03T00:00:00.000Z");
  assert.match(readEntity(newer.dbPath, "id-2026Z00001").raw, /2026-12-03/);

  const older = fixture(t, [
    motion("2026Z00001", "2026-12-01T00:00:00.000Z"),
    motion("2026Z00002", "2026-12-01T00:00:00.000Z")
  ], "odata-live-older");
  fs.copyFileSync(newer.dbPath, path.join(older.dir, "odata-live.sqlite"));
  fs.copyFileSync(newer.statePath, path.join(older.dir, "state.json"));

  const reverted = runFixture(older);
  assert.equal(reverted.status, 0, reverted.stderr);
  const revertedResult = JSON.parse(reverted.stdout);
  assert.equal(revertedResult.summary.updated, 0);
  assert.equal(revertedResult.state.watermark, "2026-12-03T00:00:00.000Z");
  assert.match(readEntity(older.dbPath, "id-2026Z00001").raw, /2026-12-03/);
});

test("OData live poll does not advance the checkpoint after a failed write", (t) => {
  const paths = fixture(t, [motion("2026Z00001", "2026-12-02T00:00:00.000Z")]);
  assert.equal(runFixture(paths).status, 0);
  const before = readState(paths.statePath);

  const brokenPath = path.join(paths.dir, "broken.json");
  fs.writeFileSync(brokenPath, "{ not json");
  const failed = runFixture(paths, [`--input=${brokenPath}`]);
  assert.notEqual(failed.status, 0);
  assert.equal(readState(paths.statePath).watermark, before.watermark);
  assert.equal(readState(paths.statePath).lastRunAt, before.lastRunAt);
});

test("OData live poll marks an afgedaan motion deleted and keeps decisions active", (t) => {
  const paths = fixture(t, [
    motion("2026Z00001", "2026-12-02T00:00:00.000Z", { afgedaan: false })
  ]);
  assert.equal(runFixture(paths).status, 0);

  const withdrawn = fixture(t, [
    motion("2026Z00001", "2026-12-03T00:00:00.000Z", { afgedaan: true })
  ], "odata-live-withdrawn");
  fs.copyFileSync(paths.dbPath, path.join(withdrawn.dir, "odata-live.sqlite"));
  fs.copyFileSync(paths.statePath, path.join(withdrawn.dir, "state.json"));

  const result = runFixture(withdrawn);
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assert.ok(parsed.summary.updated > 0);
  assert.equal(readEntity(withdrawn.dbPath, "id-2026Z00001").deleted, 1);
  assert.equal(readEntity(withdrawn.dbPath, "besluit-2026Z00001").deleted, 0);

  const second = runFixture(withdrawn);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(JSON.parse(second.stdout).summary.updated, 0);
});

test("OData live poll reports lag and a separate pipeline heartbeat", (t) => {
  const paths = fixture(t, [motion("2026Z00001", "2020-01-01T00:00:00.000Z")]);
  const result = runFixture(paths, ["--max-lag-seconds=60"]);
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assert.ok(parsed.state.lagSeconds > 60);
  assert.equal(parsed.state.lagWarning, true);
  assert.equal(parsed.state.stale, false);
  assert.equal(parsed.state.pollAgeSeconds, 0);
});

test("OData live poll reports a stale pipeline on an old heartbeat", (t) => {
  const paths = fixture(t, [motion("2026Z00001", "2026-12-02T00:00:00.000Z")]);
  fs.writeFileSync(
    paths.statePath,
    JSON.stringify({
      version: 1,
      lastRunAt: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
      watermark: "2026-12-02T00:00:00.000Z"
    })
  );

  const result = runFixture(paths);
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assert.ok(parsed.state.pollAgeSeconds > 600);
  assert.equal(parsed.state.stale, true);
});