import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

const here = path.dirname(fileURLToPath(import.meta.url));
const dbScript = path.join(here, "sync-feed-db.mjs");
const clientScript = path.join(here, "fetch-syncfeed.mjs");

function entry({ id, updated, soort = "Motie", deleted = false, enclosure = null }) {
  const enc = enclosure ? `<link rel="enclosure" href="${enclosure}"/>` : "";
  return `<entry>
  <id>${id}</id>
  <updated>${updated}</updated>
  <category term="${soort}"/>
  <content type="application/xml"><entiteit id="${id}" bijgewerkt="${updated}" verwijderd="${deleted ? "true" : "false"}"><soort>${soort}</soort>${enc}</entiteit></content>
</entry>`;
}

function pageXml({ entries, next = null, self }) {
  const links = [`<link rel="self" href="${self}"/>`];
  if (next) links.push(`<link rel="next" href="${next}"/>`);
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  ${links.join("\n  ")}
  ${entries.join("\n  ")}
</feed>`;
}

function bulkEntries(count, prefix = "bulk") {
  return Array.from({ length: count }, (_, index) =>
    entry({
      id: `${prefix}-${index}`,
      updated: new Date(Date.UTC(2026, 11, 18, 0, 0, index)).toISOString(),
    }),
  );
}

async function withFeed(options, fn) {
  const state = {
    pages: options.pages,
    failFirst: options.failFirst || 0,
    failStatus: options.failStatus || {},
    hits: 0,
    delay: options.delay || 0,
    malformed: options.malformed || false,
  };
  let base = "";

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const page = Number(url.searchParams.get("page") || "1");

    if (state.hits < state.failFirst) {
      state.hits += 1;
      res.writeHead(429, { "content-type": "text/plain" });
      res.end("too many requests");
      return;
    }

    if (state.delay) await new Promise((resolve) => setTimeout(resolve, state.delay));

    if (state.failStatus[page]) {
      res.writeHead(state.failStatus[page]);
      res.end();
      return;
    }

    if (state.malformed) {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><body>not a feed</body></html>");
      return;
    }

    const pages = typeof state.pages === "function" ? await state.pages(base) : state.pages;
    res.writeHead(200, { "content-type": "application/xml" });
    res.end(pages[page] || pages[1] || "");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}/Feed`;

  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function runScript(script, args, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

async function tempSyncDir() {
  return mkdtemp(path.join(tmpdir(), "duiding-syncfeed-"));
}

async function dbCounts(dbPath) {
  const db = new DatabaseSync(dbPath);
  const count = (sql) => db.prepare(sql).get().count;
  const result = {
    entities: count("SELECT COUNT(*) AS count FROM entities"),
    versions: count("SELECT COUNT(*) AS count FROM entity_versions"),
    deleted: count("SELECT COUNT(*) AS count FROM entities WHERE deleted = 1"),
    motions: count("SELECT COUNT(*) AS count FROM motions"),
  };
  db.close();
  return result;
}

async function checkpoint(dir) {
  return JSON.parse(await readFile(path.join(dir, "checkpoint.json"), "utf8"));
}

test("inserts new entries and a rerun leaves the database unchanged", async () => {
  await withFeed(
    {
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [
            entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" }),
            entry({ id: "guid-2", updated: "2026-12-18T00:01:00Z" }),
          ],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const env = {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      };

      const first = await runScript(dbScript, ["--commit", "--no-seed"], env);
      assert.equal(first.code, 0, first.stderr);
      assert.match(first.stdout, /inserted\/updated\/unchanged: 2\/0\/0/);
      assert.equal((await checkpoint(dir)).complete, true);

      let counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 2);
      assert.equal(counts.versions, 2);

      const second = await runScript(
        dbScript,
        ["--resume", "--commit", "--no-seed"],
        env,
      );
      assert.equal(second.code, 0, second.stderr);
      assert.match(second.stdout, /inserted\/updated\/unchanged: 0\/0\/2/);

      counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 2);
      assert.equal(counts.versions, 2);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("a deleted placeholder marks the entity instead of inserting a duplicate", async () => {
  await withFeed(
    {
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const env = {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      };

      const first = await runScript(dbScript, ["--commit", "--no-seed"], env);
      assert.equal(first.code, 0, first.stderr);

      await withFeed(
        {
          pages: {
            1: pageXml({
              self: "http://127.0.0.1/Feed?page=1",
              entries: [
                entry({
                  id: "guid-1",
                  updated: "2026-12-18T01:00:00Z",
                  deleted: true,
                }),
              ],
            }),
          },
        },
        async (deletedBase) => {
          const second = await runScript(
            dbScript,
            ["--resume", "--commit", "--no-seed"],
            { ...env, SYNCFEED_URL: deletedBase },
          );
          assert.equal(second.code, 0, second.stderr);
          assert.match(second.stdout, /inserted\/updated\/unchanged: 0\/1\/0/);
        },
      );

      const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 1);
      assert.equal(counts.deleted, 1);
      assert.equal(counts.versions, 2);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("a new GUID is stored as a new version instead of overwriting history", async () => {
  await withFeed(
    {
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const env = {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      };

      const first = await runScript(dbScript, ["--commit", "--no-seed"], env);
      assert.equal(first.code, 0, first.stderr);

      await withFeed(
        {
          pages: {
            1: pageXml({
              self: "http://127.0.0.1/Feed?page=1",
              entries: [entry({ id: "guid-2", updated: "2026-12-18T01:00:00Z" })],
            }),
          },
        },
        async (updatedBase) => {
          const second = await runScript(
            dbScript,
            ["--resume", "--commit", "--no-seed"],
            { ...env, SYNCFEED_URL: updatedBase },
          );
          assert.equal(second.code, 0, second.stderr);
          assert.match(second.stdout, /inserted\/updated\/unchanged: 1\/0\/0/);
        },
      );

      const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 2);
      assert.equal(counts.versions, 2);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("stops at 250 entries, writes the next page, and resume continues without duplicates", async () => {
  await withFeed(
    {
      pages: async (base) => {
        const entries = Array.from({ length: 250 }, (_, index) =>
          entry({
            id: `bulk-${index}`,
            updated: new Date(Date.UTC(2026, 11, 18, 0, 0, index)).toISOString(),
          }),
        );

        return {
          1: pageXml({
            self: `${base}?page=1`,
            next: `${base}?page=2`,
            entries,
          }),
          2: pageXml({
            self: `${base}?page=2`,
            entries: [entry({ id: "bulk-last", updated: "2026-12-18T01:00:00Z" })],
          }),
        };
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const env = {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      };

      const first = await runScript(
        dbScript,
        ["--commit", "--no-seed", "--max-entries=250"],
        env,
      );
      assert.equal(first.code, 0, first.stderr);
      assert.match(first.stdout, /Incoming entries: 250/);
      assert.match(first.stdout, /Complete: false/);

      const cp = await checkpoint(dir);
      assert.equal(cp.complete, false);
      assert.equal(cp.next, `${base}?page=2`);

      const second = await runScript(
        dbScript,
        ["--resume", "--commit", "--no-seed", "--max-entries=250"],
        env,
      );
      assert.equal(second.code, 0, second.stderr);
      assert.match(second.stdout, /Incoming entries: 1/);
      assert.match(second.stdout, /Complete: true/);

      const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 251);
      assert.equal(counts.versions, 251);

      const third = await runScript(
        dbScript,
        ["--resume", "--commit", "--no-seed", "--max-entries=250"],
        env,
      );
      // After completion there is no next link, so replay starts at page 1 again.
      assert.match(third.stdout, /inserted\/updated\/unchanged: 0\/0\/250/);
      const finalCounts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(finalCounts.entities, 251);
      assert.equal(finalCounts.versions, 251);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("exact 250 entries without next is complete", async () => {
    await withFeed(
      {
        pages: async (base) => ({
          1: pageXml({ self: `${base}?page=1`, entries: bulkEntries(250) }),
        }),
      },
      async (base) => {
        const dir = await tempSyncDir();
        const result = await runScript(dbScript, ["--commit", "--no-seed"], {
          SYNCFEED_URL: base,
          SYNC_DIR: dir,
          SYNC_FEED_TIMEOUT_MS: "5000",
        });
        assert.equal(result.code, 0, result.stderr);
        assert.match(result.stdout, /Incoming entries: 250/);
        assert.match(result.stdout, /Complete: true/);

        const cp = await checkpoint(dir);
        assert.equal(cp.complete, true);
        assert.equal(cp.next, null);

        const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
        assert.equal(counts.entities, 250);
        assert.equal(counts.versions, 250);
        await rm(dir, { recursive: true, force: true });
      },
    );
  });

  test("resume without next replays from the start and stays idempotent", async () => {
    await withFeed(
      {
        pages: async (base) => ({
          1: pageXml({ self: `${base}?page=1`, entries: bulkEntries(250) }),
        }),
      },
      async (base) => {
        const dir = await tempSyncDir();
        const env = {
          SYNCFEED_URL: base,
          SYNC_DIR: dir,
          SYNC_FEED_TIMEOUT_MS: "5000",
        };

        const first = await runScript(dbScript, ["--commit", "--no-seed"], env);
        assert.equal(first.code, 0, first.stderr);
        assert.match(first.stdout, /Complete: true/);

        const second = await runScript(dbScript, ["--resume", "--commit", "--no-seed"], env);
        assert.equal(second.code, 0, second.stderr);
        assert.match(second.stdout, /inserted\/updated\/unchanged: 0\/0\/250/);

        const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
        assert.equal(counts.entities, 250);
        assert.equal(counts.versions, 250);
        await rm(dir, { recursive: true, force: true });
      },
    );
  });

  test("a failure halfway writes no checkpoint and no entities", async () => {
    await withFeed(
      {
        failStatus: { 2: 500 },
        pages: async (base) => ({
          1: pageXml({
            self: `${base}?page=1`,
            next: `${base}?page=2`,
            entries: bulkEntries(250),
          }),
          2: pageXml({
            self: `${base}?page=2`,
            entries: [entry({ id: "late", updated: "2026-12-18T02:00:00Z" })],
          }),
        }),
      },
      async (base) => {
        const dir = await tempSyncDir();
        const result = await runScript(
          dbScript,
          ["--commit", "--no-seed", "--max-pages=2", "--max-entries=1000"],
          {
            SYNCFEED_URL: base,
            SYNC_DIR: dir,
            SYNC_FEED_TIMEOUT_MS: "5000",
            SYNC_FEED_RETRIES: "1",
          },
        );
        assert.notEqual(result.code, 0);
        await assert.rejects(readFile(path.join(dir, "checkpoint.json")));
        const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
        assert.equal(counts.entities, 0);
        await rm(dir, { recursive: true, force: true });
      },
    );
  });

  test("retries a transient 429 and still inserts the page", async () => {
  await withFeed(
    {
      failFirst: 1,
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const result = await runScript(dbScript, ["--commit", "--no-seed"], {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      });
      assert.equal(result.code, 0, result.stderr);
      assert.match(result.stdout, /inserted\/updated\/unchanged: 1\/0\/0/);
      const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 1);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("a persistent 429 fails without writing a checkpoint or entities", async () => {
  await withFeed(
    {
      failFirst: 999,
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const result = await runScript(dbScript, ["--commit", "--no-seed"], {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_RETRIES: "1",
        SYNC_FEED_TIMEOUT_MS: "5000",
      });
      assert.notEqual(result.code, 0);
      assert.match(result.stderr, /429/);
      await assert.rejects(readFile(path.join(dir, "checkpoint.json")));
      const counts = await dbCounts(path.join(dir, "syncfeed.sqlite"));
      assert.equal(counts.entities, 0);
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("a timeout fails without writing a checkpoint", async () => {
  await withFeed(
    {
      delay: 500,
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const result = await runScript(dbScript, ["--commit", "--no-seed"], {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_RETRIES: "1",
        SYNC_FEED_TIMEOUT_MS: "100",
      });
      assert.notEqual(result.code, 0);
      assert.match(result.stderr, /timeout/i);
      await assert.rejects(readFile(path.join(dir, "checkpoint.json")));
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("malformed XML fails instead of being treated as an empty complete feed", async () => {
  await withFeed(
    {
      malformed: true,
      pages: {},
    },
    async (base) => {
      const dir = await tempSyncDir();
      const result = await runScript(dbScript, ["--commit", "--no-seed"], {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_RETRIES: "1",
        SYNC_FEED_TIMEOUT_MS: "5000",
      });
      assert.notEqual(result.code, 0);
      assert.match(result.stderr, /Atom feed|missing <id>|missing <updated>/i);
      await assert.rejects(readFile(path.join(dir, "checkpoint.json")));
      await rm(dir, { recursive: true, force: true });
    },
  );
});

test("fetch-syncfeed writes a checkpoint only with --commit and resumes from it", async () => {
  await withFeed(
    {
      pages: {
        1: pageXml({
          self: "http://127.0.0.1/Feed?page=1",
          entries: [entry({ id: "guid-1", updated: "2026-12-18T00:00:00Z" })],
        }),
      },
    },
    async (base) => {
      const dir = await tempSyncDir();
      const env = {
        SYNCFEED_URL: base,
        SYNC_DIR: dir,
        SYNC_FEED_TIMEOUT_MS: "5000",
      };

      const dryRun = await runScript(clientScript, [], env);
      assert.equal(dryRun.code, 0, dryRun.stderr);
      assert.match(dryRun.stdout, /Dry-run: checkpoint not written/);
      await assert.rejects(readFile(path.join(dir, "checkpoint.json")));

      const committed = await runScript(clientScript, ["--commit"], env);
      assert.equal(committed.code, 0, committed.stderr);
      const cp = await checkpoint(dir);
      assert.equal(cp.entries, 1);
      assert.equal(cp.complete, true);

      const resumed = await runScript(clientScript, ["--resume"], env);
      assert.equal(resumed.code, 0, resumed.stderr);
      assert.match(resumed.stdout, /Entries: 1/);
      await rm(dir, { recursive: true, force: true });
    },
  );
});