-- Initial schema for the Cloudflare ingest Worker.
-- Mirrors the shape of apps/politiek/src/data/recent-moties.json so the
-- daily snapshot and the near-real-time path stay comparable during the pilot.
--
-- Version key: `gewijzigd_op` (ISO 8601 string, from OData `GewijzigdOp`).
-- Soft-delete: `verwijderd = 1` for entries the source marks withdrawn;
-- associated votes/factions stay with `verwijderd = 0`. See phase-1 lesson 5.

CREATE TABLE motions (
  id                  TEXT PRIMARY KEY,                   -- OData GUID
  nummer              TEXT NOT NULL UNIQUE,                -- e.g. 2026Z29096
  soort               TEXT NOT NULL,                       -- 'Motie' in current scope
  titel               TEXT,
  citeertitel         TEXT,
  onderwerp           TEXT,
  status              TEXT,
  behandelstatus      TEXT,
  vergaderjaar        TEXT,
  gestart_op          TEXT,                                -- ISO 8601
  gewijzigd_op        TEXT NOT NULL,                       -- ISO 8601, version key
  afgedaan            INTEGER DEFAULT 0,                   -- 0/1
  kabinetsappreciatie TEXT,
  verwijderd          INTEGER NOT NULL DEFAULT 0,          -- soft-delete flag
  raw_json            TEXT NOT NULL,                       -- full OData entity
  inserted_at         TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_motions_gewijzigd_op ON motions (gewijzigd_op DESC);
CREATE INDEX idx_motions_gestart_op   ON motions (gestart_op DESC);

-- A vote decision (Besluit + Stemming merged for the direct vote on one motion).
CREATE TABLE votes (
  besluit_id               TEXT PRIMARY KEY,               -- OData Besluit GUID
  motion_id                TEXT NOT NULL,
  agendapunt_id            TEXT,
  besluit_soort            TEXT,
  stemming_soort           TEXT,                           -- e.g. 'Met handopsteken'
  besluit_tekst            TEXT,
  opmerking                TEXT,
  status                   TEXT,
  voor                     INTEGER,
  tegen                    INTEGER,
  niet_deelgenomen         INTEGER,
  overig                   INTEGER,
  total                    INTEGER,
  zetels_voor              INTEGER,
  zetels_tegen             INTEGER,
  zetels_niet_deelgenomen  INTEGER,
  zetels_overig            INTEGER,
  gewijzigd_op             TEXT NOT NULL,
  verwijderd               INTEGER NOT NULL DEFAULT 0,
  raw_json                 TEXT NOT NULL,
  inserted_at              TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at               TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (motion_id) REFERENCES motions (id) ON DELETE RESTRICT
);

CREATE INDEX idx_votes_motion_id    ON votes (motion_id);
CREATE INDEX idx_votes_gewijzigd_op ON votes (gewijzigd_op DESC);

-- Faction-level breakdown of one vote. 17 factions per decision in the current
-- Tweede Kamer; 3859 faction rows for 227 decisions in the 18-12-2026 snapshot.
CREATE TABLE factions_per_vote (
  vote_id       TEXT NOT NULL,
  fractie_id    TEXT NOT NULL,
  fractie_naam  TEXT NOT NULL,
  zetels        INTEGER NOT NULL,
  stem          TEXT NOT NULL,                             -- 'Voor' / 'Tegen' / 'Niet deelgenomen' / 'Overig'
  vergissing    INTEGER NOT NULL DEFAULT 0,
  persoons      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (vote_id, fractie_id),
  FOREIGN KEY (vote_id) REFERENCES votes (besluit_id) ON DELETE CASCADE
);

-- Singleton row carrying the pipeline's health and watermark.
-- Written only after a successful ingest run; never before.
CREATE TABLE pipeline_state (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  watermark         TEXT,                                  -- newest gewijzigd_op ingested
  last_success_at   TEXT,                                  -- ISO 8601 of last successful run
  last_error_at     TEXT,
  last_error_msg    TEXT,
  last_run_entries  INTEGER,                               -- rows written in last successful run
  runs_count        INTEGER NOT NULL DEFAULT 0
);

INSERT INTO pipeline_state (id, runs_count) VALUES (1, 0);
