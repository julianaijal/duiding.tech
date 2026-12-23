// Wraps a better-sqlite3 database as an IngestDB. Enough surface to run
// the ingest code paths against an in-memory SQLite that mirrors the D1
// schema exactly (migrations/0001_initial.sql).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import type { IngestDB, PreparedStatement, D1Result } from "../../src/db.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATION_PATH = resolve(__dirname, "../../migrations/0001_initial.sql");

export interface TestHarness {
  db: IngestDB;
  raw: Database.Database;
}

export function createTestDb(): TestHarness {
  const raw = new Database(":memory:");
  raw.pragma("foreign_keys = ON");
  raw.exec(readFileSync(MIGRATION_PATH, "utf8"));
  return { db: wrap(raw), raw };
}

function wrap(raw: Database.Database): IngestDB {
  return {
    prepare(sql: string): PreparedStatement {
      return makeStatement(raw, sql, []);
    },
    async batch<T>(statements: PreparedStatement[]): Promise<D1Result<T>[]> {
      const run = raw.transaction(() => {
        const out: D1Result<T>[] = [];
        for (const st of statements) {
          out.push(syncRun<T>(st as InternalStatement));
        }
        return out;
      });
      return run();
    },
  };
}

interface InternalStatement extends PreparedStatement {
  readonly __sql: string;
  readonly __args: unknown[];
  readonly __raw: Database.Database;
}

function makeStatement(
  raw: Database.Database,
  sql: string,
  args: unknown[],
): InternalStatement {
  const st: InternalStatement = {
    __sql: sql,
    __args: args,
    __raw: raw,
    bind(...bindArgs: unknown[]) {
      return makeStatement(raw, sql, [...args, ...bindArgs]);
    },
    async run() {
      return syncRun(st);
    },
    async first<T>() {
      const stmt = raw.prepare(sql);
      const row = stmt.get(...normalize(args)) as T | undefined;
      return (row ?? null) as T | null;
    },
    async all<T>() {
      const stmt = raw.prepare(sql);
      const rows = stmt.all(...normalize(args)) as T[];
      return { success: true, results: rows };
    },
  };
  return st;
}

function syncRun<T>(st: InternalStatement): D1Result<T> {
  const stmt = st.__raw.prepare(st.__sql);
  const info = stmt.run(...normalize(st.__args));
  return {
    success: true,
    meta: { changes: info.changes, last_row_id: Number(info.lastInsertRowid) },
  };
}

// better-sqlite3 rejects `null` for required positional bindings in some
// builds; also booleans must be 0/1. Normalize here.
function normalize(args: unknown[]): unknown[] {
  return args.map((v) => {
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v === undefined) return null;
    return v;
  });
}
