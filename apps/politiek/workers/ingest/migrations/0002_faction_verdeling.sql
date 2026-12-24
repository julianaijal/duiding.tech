-- Add the per-faction verdeling split, so a hoofdelijke stemming can keep
-- one row per faction while still carrying the member-level breakdown of
-- a split faction (stem = 'Meerdere'). Set only for a Hoofdelijk vote;
-- null for a show of hands.
--
-- Not applied by the fix(politiek) PR that introduces the feature.
-- Both snapshot producers (scripts/fetch-recent-moties.mjs and
-- scripts/export-d1-snapshot.mjs) compute the verdeling into
-- motions.raw_json and the daily/export JSON files without reading or
-- writing these columns. Applying this migration becomes relevant once a
-- consumer reads factions_per_vote directly (dashboard, external API).
--
-- Apply order on `wrangler d1 migrations apply politiek-ingest`:
--   1. this file
--   2. follow-up change to src/upsert.ts that writes the four new columns
--      and reads them in SELECT paths.

ALTER TABLE factions_per_vote ADD COLUMN verdeling_voor INTEGER;
ALTER TABLE factions_per_vote ADD COLUMN verdeling_tegen INTEGER;
ALTER TABLE factions_per_vote ADD COLUMN verdeling_niet_deelgenomen INTEGER;
ALTER TABLE factions_per_vote ADD COLUMN verdeling_overig INTEGER;
