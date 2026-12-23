// Group raw Stemming rows into one row per faction (or per member, for a
// persoonsstemming). Ported from apps/politiek/scripts/fetch-recent-moties.mjs
// so the D1 output matches the daily snapshot's shape exactly.

import type { ODataBesluit, ODataStemming, FactionRow } from "./types.js";

export interface SummarizedVote {
  fracties: FactionRow[];
  voteCounts: { voor: number; tegen: number; nietDeelgenomen: number; overig: number };
  zetelCounts: { voor: number; tegen: number; nietDeelgenomen: number; overig: number };
  totalVotes: number;
}

const STEM_KEY = {
  Voor: "voor",
  Tegen: "tegen",
  "Niet deelgenomen": "nietDeelgenomen",
} as const;

type StemKey = (typeof STEM_KEY)[keyof typeof STEM_KEY] | "overig";

function stemToKey(stem: string | null): StemKey {
  if (!stem) return "overig";
  if (stem in STEM_KEY) return STEM_KEY[stem as keyof typeof STEM_KEY];
  return "overig";
}

/**
 * Returns null when the besluit is not a "stemmen" decision or has no
 * non-deleted votes. In those cases the caller should skip this besluit.
 */
export function summarizeBesluit(
  besluit: ODataBesluit,
  voteId: string,
): SummarizedVote | null {
  if (!/^Stemmen/i.test(besluit.BesluitSoort ?? "")) return null;

  const votes: ODataStemming[] = (besluit.Stemming ?? []).filter(
    (s) => s.Verwijderd !== true,
  );
  if (votes.length === 0) return null;

  const isPersoonsstemming = votes.some(
    (s) => Boolean(s.Persoon_Id) && !s.ActorFractie,
  );

  interface Group {
    id: string;
    naam: string;
    zetels: number;
    stem: string;
    vergissing: boolean;
    persoons: boolean;
  }

  const groups = new Map<string, Group>();

  for (const vote of votes) {
    const key = isPersoonsstemming
      ? vote.SidActorLid ?? vote.Persoon_Id ?? vote.Id
      : vote.Fractie_Id ?? vote.ActorFractie ?? vote.Id;

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        id: vote.Fractie_Id ?? vote.Persoon_Id ?? vote.Id ?? "",
        naam: isPersoonsstemming
          ? (vote.ActorNaam ?? vote.ActorFractie ?? "Onbekend")
          : (vote.ActorFractie ?? vote.ActorNaam ?? "Onbekend"),
        zetels: isPersoonsstemming ? 1 : (vote.FractieGrootte ?? 0),
        stem: vote.Soort ?? "Overig",
        vergissing: vote.Vergissing === true,
        persoons: isPersoonsstemming,
      });
    } else {
      if (existing.stem !== (vote.Soort ?? "Overig")) existing.stem = "Meerdere";
      existing.vergissing = existing.vergissing || vote.Vergissing === true;
      existing.persoons = existing.persoons || isPersoonsstemming;
    }
  }

  const sortedGroups = [...groups.values()].sort(
    (a, b) => b.zetels - a.zetels || a.naam.localeCompare(b.naam, "nl-NL"),
  );

  const voteCounts = { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 };
  for (const v of votes) {
    const key = stemToKey(v.Soort);
    voteCounts[key] += 1;
  }

  const zetelCounts = { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 };
  for (const g of sortedGroups) {
    const key = stemToKey(g.stem);
    zetelCounts[key] += g.persoons ? 1 : g.zetels;
  }

  const fracties: FactionRow[] = sortedGroups.map((g) => ({
    vote_id: voteId,
    fractie_id: g.id,
    fractie_naam: g.naam,
    zetels: g.zetels,
    stem: g.stem,
    vergissing: g.vergissing ? 1 : 0,
    persoons: g.persoons ? 1 : 0,
  }));

  return {
    fracties,
    voteCounts,
    zetelCounts,
    totalVotes: votes.length,
  };
}
