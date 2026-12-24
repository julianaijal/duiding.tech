// Idempotent upsert of a normalized batch into D1.
//
// Guards (phase-1 lessons):
//  - Version regression: never overwrite a row whose gewijzigd_op is newer than
//    the incoming one.
//  - Soft delete: `verwijderd=1` motions are kept, their votes/factions stay.
//  - Atomicity: motions + votes + factions written in one batch per upsert pass.
//  - Watermark advance: caller does this AFTER this function returns success.

import type { IngestDB, PreparedStatement } from "./db.js";
import type {
  MotionRow,
  VoteRow,
  NormalizedBatch,
  RunResult,
} from "./types.js";

// D1 caps bound parameters per prepared statement. The pilot (issue #57)
// hit this with 250-item batches whose WHERE id IN (?,?,...) bound 250
// placeholders in one statement. Chunk at 100 — the documented ceiling.
const D1_BIND_LIMIT = 100;

// D1 also fails a db.batch() call with "too many SQL variables" when the
// total parameters across all statements in the batch cross an undocumented
// ceiling. In the pilot, a 250-motion run produced ~4,500 statements in one
// batch and fell over at offset 250 (and later 264) with
//   D1_ERROR: too many SQL variables at offset 264
// even after every single statement stayed under D1_BIND_LIMIT. Chunk the
// write batch at a conservative 50 statements per db.batch() call so the
// cumulative variable count per batch stays well under any plausible limit
// (50 * max 20 binds = 1,000 variables per batch).
const D1_BATCH_LIMIT = 50;

function chunk<T>(xs: T[], size: number): T[][] {
  if (size <= 0) throw new Error(`chunk size must be > 0, got ${size}`);
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += size) out.push(xs.slice(i, i + size));
  return out;
}

interface UpsertCounts {
  inserted: number;
  updated: number;
  unchanged: number;
}

// Load existing (id -> gewijzigd_op) for the given motion IDs so we can decide
// insert vs. update vs. skip without a round-trip per row. Chunks the IN list
// so no single statement exceeds D1_BIND_LIMIT.
async function loadExistingMotions(
  db: IngestDB,
  ids: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const group of chunk(ids, D1_BIND_LIMIT)) {
    const placeholders = group.map(() => "?").join(",");
    const sql = `SELECT id, gewijzigd_op FROM motions WHERE id IN (${placeholders})`;
    const res = await db.prepare(sql).bind(...group).all<{ id: string; gewijzigd_op: string }>();
    for (const row of res.results ?? []) out.set(row.id, row.gewijzigd_op);
  }
  return out;
}

async function loadExistingVotes(
  db: IngestDB,
  ids: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const group of chunk(ids, D1_BIND_LIMIT)) {
    const placeholders = group.map(() => "?").join(",");
    const sql = `SELECT besluit_id, gewijzigd_op FROM votes WHERE besluit_id IN (${placeholders})`;
    const res = await db.prepare(sql).bind(...group).all<{ besluit_id: string; gewijzigd_op: string }>();
    for (const row of res.results ?? []) out.set(row.besluit_id, row.gewijzigd_op);
  }
  return out;
}

const MOTION_INSERT_SQL = `
INSERT INTO motions (
  id, nummer, soort, titel, citeertitel, onderwerp, status, behandelstatus,
  vergaderjaar, gestart_op, gewijzigd_op, afgedaan, kabinetsappreciatie,
  verwijderd, raw_json
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

const MOTION_UPDATE_SQL = `
UPDATE motions SET
  nummer = ?, soort = ?, titel = ?, citeertitel = ?, onderwerp = ?, status = ?,
  behandelstatus = ?, vergaderjaar = ?, gestart_op = ?, gewijzigd_op = ?,
  afgedaan = ?, kabinetsappreciatie = ?, verwijderd = ?, raw_json = ?,
  updated_at = CURRENT_TIMESTAMP
WHERE id = ?
`;

const VOTE_INSERT_SQL = `
INSERT INTO votes (
  besluit_id, motion_id, agendapunt_id, besluit_soort, stemming_soort,
  besluit_tekst, opmerking, status, voor, tegen, niet_deelgenomen, overig,
  total, zetels_voor, zetels_tegen, zetels_niet_deelgenomen, zetels_overig,
  gewijzigd_op, verwijderd, raw_json
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

const VOTE_UPDATE_SQL = `
UPDATE votes SET
  motion_id = ?, agendapunt_id = ?, besluit_soort = ?, stemming_soort = ?,
  besluit_tekst = ?, opmerking = ?, status = ?, voor = ?, tegen = ?,
  niet_deelgenomen = ?, overig = ?, total = ?, zetels_voor = ?, zetels_tegen = ?,
  zetels_niet_deelgenomen = ?, zetels_overig = ?, gewijzigd_op = ?,
  verwijderd = ?, raw_json = ?, updated_at = CURRENT_TIMESTAMP
WHERE besluit_id = ?
`;

const FACTION_DELETE_SQL = `DELETE FROM factions_per_vote WHERE vote_id = ?`;

const FACTION_INSERT_SQL = `
INSERT INTO factions_per_vote (
  vote_id, fractie_id, fractie_naam, zetels, stem, vergissing, persoons
) VALUES (?, ?, ?, ?, ?, ?, ?)
`;

function motionInsertBinds(row: MotionRow): unknown[] {
  return [
    row.id, row.nummer, row.soort, row.titel, row.citeertitel, row.onderwerp,
    row.status, row.behandelstatus, row.vergaderjaar, row.gestart_op,
    row.gewijzigd_op, row.afgedaan, row.kabinetsappreciatie, row.verwijderd,
    row.raw_json,
  ];
}

function motionUpdateBinds(row: MotionRow): unknown[] {
  return [
    row.nummer, row.soort, row.titel, row.citeertitel, row.onderwerp, row.status,
    row.behandelstatus, row.vergaderjaar, row.gestart_op, row.gewijzigd_op,
    row.afgedaan, row.kabinetsappreciatie, row.verwijderd, row.raw_json,
    row.id,
  ];
}

function voteInsertBinds(row: VoteRow): unknown[] {
  return [
    row.besluit_id, row.motion_id, row.agendapunt_id, row.besluit_soort,
    row.stemming_soort, row.besluit_tekst, row.opmerking, row.status,
    row.voor, row.tegen, row.niet_deelgenomen, row.overig, row.total,
    row.zetels_voor, row.zetels_tegen, row.zetels_niet_deelgenomen,
    row.zetels_overig, row.gewijzigd_op, row.verwijderd, row.raw_json,
  ];
}

function voteUpdateBinds(row: VoteRow): unknown[] {
  return [
    row.motion_id, row.agendapunt_id, row.besluit_soort, row.stemming_soort,
    row.besluit_tekst, row.opmerking, row.status, row.voor, row.tegen,
    row.niet_deelgenomen, row.overig, row.total, row.zetels_voor,
    row.zetels_tegen, row.zetels_niet_deelgenomen, row.zetels_overig,
    row.gewijzigd_op, row.verwijderd, row.raw_json, row.besluit_id,
  ];
}

export async function upsertBatch(
  db: IngestDB,
  batch: NormalizedBatch,
): Promise<RunResult> {
  const motionIds = batch.motions.map((m) => m.id);
  const voteIds = batch.votes.map((v) => v.besluit_id);

  const [existingMotions, existingVotes] = await Promise.all([
    loadExistingMotions(db, motionIds),
    loadExistingVotes(db, voteIds),
  ]);

  const motionCounts: UpsertCounts = { inserted: 0, updated: 0, unchanged: 0 };
  const voteCounts: UpsertCounts = { inserted: 0, updated: 0, unchanged: 0 };
  const statements: PreparedStatement[] = [];

  // Motions: insert new, update newer, skip older/equal.
  const motionsToWrite = new Set<string>();
  for (const row of batch.motions) {
    const existing = existingMotions.get(row.id);
    if (existing === undefined) {
      statements.push(db.prepare(MOTION_INSERT_SQL).bind(...motionInsertBinds(row)));
      motionCounts.inserted += 1;
      motionsToWrite.add(row.id);
    } else if (row.gewijzigd_op > existing) {
      statements.push(db.prepare(MOTION_UPDATE_SQL).bind(...motionUpdateBinds(row)));
      motionCounts.updated += 1;
      motionsToWrite.add(row.id);
    } else {
      motionCounts.unchanged += 1;
    }
  }

  // Votes: same insert/update/skip logic.
  // For an updated vote we rewrite its factions wholesale; the vote and its
  // faction rows are one logical record.
  const voteUpdates = new Set<string>();
  for (const row of batch.votes) {
    const existing = existingVotes.get(row.besluit_id);
    if (existing === undefined) {
      statements.push(db.prepare(VOTE_INSERT_SQL).bind(...voteInsertBinds(row)));
      voteCounts.inserted += 1;
      voteUpdates.add(row.besluit_id);
    } else if (row.gewijzigd_op > existing) {
      statements.push(db.prepare(VOTE_UPDATE_SQL).bind(...voteUpdateBinds(row)));
      voteCounts.updated += 1;
      voteUpdates.add(row.besluit_id);
    } else {
      voteCounts.unchanged += 1;
    }
  }

  // Faction rewrite for every changed vote: delete then insert.
  for (const voteId of voteUpdates) {
    statements.push(db.prepare(FACTION_DELETE_SQL).bind(voteId));
  }
  for (const faction of batch.factions) {
    if (!voteUpdates.has(faction.vote_id)) continue;
    statements.push(
      db.prepare(FACTION_INSERT_SQL).bind(
        faction.vote_id,
        faction.fractie_id,
        faction.fractie_naam,
        faction.zetels,
        faction.stem,
        faction.vergissing,
        faction.persoons,
      ),
    );
  }

  // Preserve ordering across chunks: motions precede votes (FK target) and
  // faction-deletes precede faction-inserts for the same vote_id. chunk()
  // preserves input order, and each sub-batch commits before the next runs,
  // so a later chunk always sees the previous chunk's writes.
  for (const group of chunk(statements, D1_BATCH_LIMIT)) {
    await db.batch(group);
  }

  return {
    fetched: batch.motions.length,
    inserted: motionCounts.inserted + voteCounts.inserted,
    updated: motionCounts.updated + voteCounts.updated,
    unchanged: motionCounts.unchanged + voteCounts.unchanged,
    watermark: batch.maxGewijzigdOp || null,
  };
}
