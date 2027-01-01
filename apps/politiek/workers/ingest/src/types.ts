// Shared types for the ingest Worker.
// The OData shape mirrors what the Tweede Kamer API returns for
//   /OData/v4/2.0/Zaak?$filter=Soort eq 'Motie'
//   &$expand=Document($select=…),Besluit($select=…;$expand=Stemming($select=…))
// The normalized shape is what we write to D1.

// --- OData response (subset of fields we read) ---

export interface ODataResponse {
  "@odata.count"?: number;
  value: ODataZaak[];
}

export interface ODataZaak {
  Id: string;
  Nummer: string;
  Soort: string;
  Titel: string | null;
  Citeertitel: string | null;
  Onderwerp: string | null;
  Status: string | null;
  HuidigeBehandelstatus: string | null;
  Vergaderjaar: string | null;
  GestartOp: string | null;
  GewijzigdOp: string;
  Afgedaan: boolean | null;
  Kabinetsappreciatie: string | null;
  Verwijderd?: boolean;
  Document?: ODataDocument[];
  Besluit?: ODataBesluit[];
}

export interface ODataDocument {
  Id: string;
  DocumentNummer: string;
  Soort: string | null;
  Titel: string | null;
  Datum: string | null;
  ContentType: string | null;
  ContentLength: number | null;
}

export interface ODataBesluit {
  Id: string;
  BesluitSoort: string | null;
  StemmingsSoort: string | null;
  BesluitTekst: string | null;
  Opmerking: string | null;
  Status: string | null;
  Agendapunt_Id: string | null;
  Stemming?: ODataStemming[];
}

export interface ODataStemming {
  Id: string;
  Soort: string | null; // 'Voor' | 'Tegen' | 'Niet deelgenomen' | 'Overig'
  ActorNaam: string | null;
  ActorFractie: string | null;
  FractieGrootte: number | null;
  Fractie_Id: string | null;
  Vergissing: boolean | null;
  Verwijderd: boolean | null;
  Persoon_Id: string | null;
  SidActorLid: string | null;
}

// --- Normalized shape written to D1 ---

export interface MotionRow {
  id: string;
  nummer: string;
  soort: string;
  titel: string | null;
  citeertitel: string | null;
  onderwerp: string | null;
  status: string | null;
  behandelstatus: string | null;
  vergaderjaar: string | null;
  gestart_op: string | null;
  gewijzigd_op: string;
  afgedaan: number; // 0/1
  kabinetsappreciatie: string | null;
  verwijderd: number; // 0/1
  raw_json: string;
}

export interface VoteRow {
  besluit_id: string;
  motion_id: string;
  agendapunt_id: string | null;
  besluit_soort: string | null;
  stemming_soort: string | null;
  besluit_tekst: string | null;
  opmerking: string | null;
  status: string | null;
  voor: number;
  tegen: number;
  niet_deelgenomen: number;
  overig: number;
  total: number;
  zetels_voor: number;
  zetels_tegen: number;
  zetels_niet_deelgenomen: number;
  zetels_overig: number;
  gewijzigd_op: string; // propagated from parent motion for version checks
  verwijderd: number;
  raw_json: string;
}

export interface FactionRow {
  vote_id: string;
  fractie_id: string;
  fractie_naam: string;
  zetels: number;
  stem: string;
  vergissing: number;
  persoons: number;
  // Member-level split. Set for a Hoofdelijk roll call, null for a show of
  // hands where each faction casts one vote. For a split faction (stem =
  // 'Meerdere') this is the only way the four seat totals add up to 150.
  verdeling: Verdeling | null;
}

export interface Verdeling {
  voor: number;
  tegen: number;
  nietDeelgenomen: number;
  overig: number;
}

export interface NormalizedBatch {
  motions: MotionRow[];
  votes: VoteRow[];
  factions: FactionRow[];
  /** Newest gewijzigd_op across all motions in the batch (ISO 8601). */
  maxGewijzigdOp: string;
}

// --- Pipeline state ---

export interface PipelineState {
  watermark: string | null;
  last_success_at: string | null;
  last_error_at: string | null;
  last_error_msg: string | null;
  last_run_entries: number | null;
  runs_count: number;
  // Catch-up fields (migration 0003). Columns are NOT NULL for the three
  // counters (default 0), nullable for the ISO timestamps. Missing when
  // the migration has not been applied yet.
  catchup_started_at?: string | null;
  catchup_completed_at?: string | null;
  catchup_next_skip?: number;
  catchup_pages_fetched?: number;
  catchup_motions_written?: number;
  // Wall-clock of the most recent catch-up page write (migration 0004).
  // NULL means either (a) no progress yet under this schema, or (b) the
  // current catch-up started before 0004 was applied. Watchdog callers
  // fall back to catchup_started_at in both cases.
  catchup_last_progress_at?: string | null;
}

export interface CatchupResult {
  /** Pages fetched during this invocation (one page = one OData request). */
  pagesFetched: number;
  /** Motions written during this invocation (insert + update, not skipped). */
  motionsWritten: number;
  /** Catch-up finished (last page was empty). */
  completed: boolean;
  /** $skip offset the next invocation should resume at. */
  nextSkip: number;
}

/**
 * One queue message describing one page of catch-up work.
 * The consumer picks up a message, fetches the page at `skip`, upserts,
 * and enqueues the next skip unless the source is exhausted.
 */
export interface CatchupMessage {
  skip: number;
}

/**
 * Result of processing a single catch-up page. Mirrors `CatchupResult`
 * for the per-page scope: counts are for this message only.
 */
export interface CatchupPageResult {
  motionsWritten: number;
  /** Rows returned by OData on this page. A short page (< pageSize) means
   *  source is exhausted and the consumer should NOT enqueue a next skip. */
  rowsOnPage: number;
  completed: boolean;
  nextSkip: number;
}

export interface RunResult {
  fetched: number;
  inserted: number;
  updated: number;
  unchanged: number;
  watermark: string | null;
}
