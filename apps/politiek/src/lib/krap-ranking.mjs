// Pure ranking of snapshot motions by how close their direct vote was.
// Used by the home's "krapste stemming" surface and the /uitslag/krap/
// canonical landing. Zero I/O, zero DOM — hand it `data.items`.
//
// `diff` is the absolute seat margin (|zetelsVoor − zetelsTegen|). A tie
// (diff 0, e.g. 75/75) is possible on paper but usually resolves as
// "zonder stemming" or "verworpen" at the source; we honour whatever
// `besluitSoort` says and sort by seat margin regardless.
//
// Items without a direct vote (no stemming, or voor+tegen === 0) are
// dropped — "krap" only makes sense when both sides have seats.

function outcomeOf(besluitSoort) {
  const s = (besluitSoort || "").toLowerCase();
  if (s.includes("aangenomen")) return "aangenomen";
  if (s.includes("verworpen")) return "verworpen";
  return "overig";
}

function startedMs(item) {
  const raw = item?.gestartOp;
  if (!raw) return 0;
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  const t = d.getTime();
  return Number.isFinite(t) ? t : 0;
}

export function annotateVote(item) {
  const stemming = Array.isArray(item?.stemmingen) ? item.stemmingen[0] : null;
  const voor = stemming?.zetelsVoor ?? 0;
  const tegen = stemming?.zetelsTegen ?? 0;
  const niet = stemming?.zetelsNietDeelgenomen ?? 0;
  const hasVote = Boolean(stemming) && voor + tegen > 0;
  return {
    hasVote,
    voor,
    tegen,
    niet,
    diff: hasVote ? Math.abs(voor - tegen) : Number.POSITIVE_INFINITY,
    outcome: outcomeOf(stemming?.besluitSoort),
    startedMs: startedMs(item),
  };
}

// Returns items annotated with vote stats, filtered to those with a direct
// vote, sorted ascending by diff (smallest margin first). Ties break on
// startedMs desc so the most recent krap-vote wins when margins match.
export function krapRanking(items) {
  const list = Array.isArray(items) ? items : [];
  return list
    .map((item) => ({ item, vote: annotateVote(item) }))
    .filter((row) => row.vote.hasVote)
    .sort((a, b) => {
      if (a.vote.diff !== b.vote.diff) return a.vote.diff - b.vote.diff;
      return b.vote.startedMs - a.vote.startedMs;
    });
}
