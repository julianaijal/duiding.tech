// OData v4 fetcher for the Tweede Kamer gegevensmagazijn.
// Returns the 250 most recently changed motions, with Document and Besluit
// (+ Stemming) expanded, so one HTTP round-trip yields a complete batch.

import type { ODataResponse, ODataZaak } from "./types.js";

const BASE_URL = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak";

const SELECT_FIELDS = [
  "Id", "Nummer", "Soort", "Titel", "Citeertitel", "Onderwerp", "Status",
  "HuidigeBehandelstatus", "Vergaderjaar", "GestartOp", "GewijzigdOp",
  "Afgedaan", "Kabinetsappreciatie",
].join(",");

const EXPAND_CLAUSE =
  "Document($select=Id,DocumentNummer,Soort,Titel,Datum,ContentType,ContentLength)," +
  "Besluit($select=Id,BesluitSoort,StemmingsSoort,BesluitTekst,Opmerking,Status,Agendapunt_Id;" +
  "$expand=Stemming($select=Id,Soort,ActorNaam,ActorFractie,FractieGrootte,Fractie_Id,Vergissing,Verwijderd,Persoon_Id,SidActorLid))";

export interface FetchOptions {
  top?: number;
  timeoutMs?: number;
  maxAttempts?: number;
  /** Override fetch (injected for tests). */
  fetchImpl?: typeof fetch;
  /** Sleep for ms before the next attempt (injected for tests). */
  sleep?: (ms: number) => Promise<void>;
}

export class ODataFetchError extends Error {
  readonly status?: number;
  readonly retryable: boolean;
  constructor(message: string, opts: { status?: number; retryable: boolean }) {
    super(message);
    this.name = "ODataFetchError";
    this.status = opts.status;
    this.retryable = opts.retryable;
  }
}

function buildUrl(args: { top: number; orderby: string; skip?: number }): string {
  const params = new URLSearchParams({
    $filter: "Soort eq 'Motie'",
    $orderby: args.orderby,
    $top: String(args.top),
    $count: "true",
    $select: SELECT_FIELDS,
    $expand: EXPAND_CLAUSE,
  });
  if (args.skip && args.skip > 0) params.set("$skip", String(args.skip));
  return `${BASE_URL}?${params.toString()}`;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    const delta = date - Date.now();
    if (delta > 0) return delta;
  }
  return undefined;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export interface FetchPageOptions extends FetchOptions {
  /** `$orderby` clause; e.g. "GewijzigdOp desc" or "Id asc". */
  orderby?: string;
  /** `$skip` offset for pagination. */
  skip?: number;
}

/**
 * Fetches one OData page of motions with arbitrary orderby + skip.
 * Used both by the delta ingest (`fetchRecentMotions`, default
 * `GewijzigdOp desc`) and by the historical catch-up (`Id asc` with
 * stepping `$skip`). Throws `ODataFetchError` on persistent failure.
 */
export async function fetchMotionsPage(
  opts: FetchPageOptions = {},
): Promise<ODataZaak[]> {
  const top = opts.top ?? 250;
  const orderby = opts.orderby ?? "GewijzigdOp desc";
  const skip = opts.skip ?? 0;
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const maxAttempts = opts.maxAttempts ?? 3;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? defaultSleep;
  const url = buildUrl({ top, orderby, skip });

  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (response.ok) {
        const body = (await response.json()) as ODataResponse;
        return body.value ?? [];
      }

      const retryable = response.status === 429 || response.status >= 500;
      const err = new ODataFetchError(
        `HTTP ${response.status} ${response.statusText}`,
        { status: response.status, retryable },
      );
      if (!retryable || attempt === maxAttempts) throw err;
      const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
      await sleep(retryAfter ?? backoffDelay(attempt));
      lastError = err;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ODataFetchError) {
        if (!err.retryable || attempt === maxAttempts) throw err;
        lastError = err;
        await sleep(backoffDelay(attempt));
        continue;
      }
      const retryable = isAbortError(err) || isNetworkError(err);
      const wrapped = new ODataFetchError(
        err instanceof Error ? err.message : "Unknown fetch error",
        { retryable },
      );
      if (!retryable || attempt === maxAttempts) throw wrapped;
      lastError = wrapped;
      await sleep(backoffDelay(attempt));
    }
  }
  throw lastError ?? new ODataFetchError("Exhausted retries", { retryable: true });
}

/**
 * Fetches the most recently changed Motions (one page, default top=250).
 * Thin wrapper over `fetchMotionsPage` with the delta-ingest defaults.
 * Caller must NOT advance the pipeline watermark on failure.
 */
export async function fetchRecentMotions(
  opts: FetchOptions = {},
): Promise<ODataZaak[]> {
  return fetchMotionsPage({ ...opts, orderby: "GewijzigdOp desc", skip: 0 });
}

function backoffDelay(attempt: number): number {
  // 1s, 2s, 4s — exponential base.
  return 1000 * 2 ** (attempt - 1);
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name: string }).name === "AbortError"
  );
}

function isNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  // Workers runtime surfaces network failures as TypeError with varying messages.
  return err.name === "TypeError" || /network|fetch failed/i.test(err.message);
}
