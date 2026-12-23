// Narrow DB interface used by the ingest logic. A subset of D1Database so
// production passes `env.INGEST_DB` directly, and tests can plug in a
// better-sqlite3-backed wrapper that implements only these methods.

export interface IngestDB {
  prepare(sql: string): PreparedStatement;
  batch<T = unknown>(statements: PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface PreparedStatement {
  bind(...args: unknown[]): PreparedStatement;
  run(): Promise<D1Result>;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Result<T = unknown> {
  success: boolean;
  results?: T[];
  meta?: { changes?: number; last_row_id?: number; duration?: number };
}
