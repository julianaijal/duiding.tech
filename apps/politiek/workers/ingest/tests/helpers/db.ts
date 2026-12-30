// Wraps a better-sqlite3 database as an IngestDB. Enough surface to run
// the ingest code paths against an in-memory SQLite that mirrors the D1
// schema exactly (migrations/0001_initial.sql).

import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import type { IngestDB, PreparedStatement, D1Result } from "../../src/db.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, "../../migrations");

function readAllMigrations(): string {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(resolve(MIGRATIONS_DIR, f), "utf8"))
    .join("\n");
}

export interface TestHarness {
  db: IngestDB;
  raw: Database.Database;
}

export interface CreateTestDbOptions {
  // Cap on the number of bound parameters per prepared statement. Mirrors
  // Cloudflare D1's documented per-statement limit (100). Unset = no cap.
  maxBindParams?: number;
  // Cap on the number of statements passed to a single db.batch() call.
  // Mirrors D1's per-batch "too many SQL variables" ceiling from issue #57,
  // which fired at offset 250–264 on a ~4,500-statement write batch even
  // when every single statement stayed under maxBindParams. Unset = no cap.
  maxBatchStatements?: number;
  // Cap on the cumulative bound-parameter count across every statement in
  // a single db.batch() call. This is what production actually enforces —
  // the first chunking fix for issue #57 used a per-batch statement count
  // (50 statements) but still hit "too many SQL variables at offset 250"
  // because 50 * 15 binds overflowed the real cap, which is on cumulative
  // binds, not on statement count. Unset = no cap.
  maxBatchBindParams?: number;
}

export function createTestDb(opts: CreateTestDbOptions = {}): TestHarness {
  const raw = new Database(":memory:");
  raw.pragma("foreign_keys = ON");
  raw.exec(readAllMigrations());
  return { db: wrap(raw, opts), raw };
}

function wrap(raw: Database.Database, opts: CreateTestDbOptions): IngestDB {
  return {
    prepare(sql: string): PreparedStatement {
      return makeStatement(raw, sql, [], opts.maxBindParams);
    },
    async batch<T>(statements: PreparedStatement[]): Promise<D1Result<T>[]> {
      if (
        opts.maxBatchStatements !== undefined &&
        statements.length > opts.maxBatchStatements
      ) {
        throw new Error(
          `D1_ERROR: too many SQL variables at offset ${opts.maxBatchStatements}`,
        );
      }
      if (opts.maxBatchBindParams !== undefined) {
        let cumulative = 0;
        for (const st of statements) {
          cumulative += (st as InternalStatement).__args.length;
          if (cumulative > opts.maxBatchBindParams) {
            throw new Error(
              `D1_ERROR: too many SQL variables at offset ${opts.maxBatchBindParams}`,
            );
          }
        }
      }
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
  maxBindParams: number | undefined,
): InternalStatement {
  if (maxBindParams !== undefined && args.length > maxBindParams) {
    throw new Error(
      `D1_ERROR: too many SQL variables at offset ${args.length}`,
    );
  }
  const st: InternalStatement = {
    __sql: sql,
    __args: args,
    __raw: raw,
    bind(...bindArgs: unknown[]) {
      return makeStatement(raw, sql, [...args, ...bindArgs], maxBindParams);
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
