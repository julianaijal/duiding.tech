// Group raw Stemming rows into one row per faction (or per member, for a
// persoonsstemming). Ported from apps/politiek/scripts/fetch-recent-moties.mjs
// so the D1 output matches the daily snapshot's shape exactly.

import type { ODataBesluit, ODataStemming, FactionRow, Verdeling } from "./types.js";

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

function emptyVerdeling(): Verdeling {
  return { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 };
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

  // A hoofdelijke stemming is one row per member, every row carrying both
  // ActorFractie and Persoon_Id. We cannot rely on `!ActorFractie` to tell
  // us that: StemmingsSoort is the only stable signal.
  const isRollCall = besluit.StemmingsSoort === "Hoofdelijk";

  // Pre-existing per-member grouping path, for sources that genuinely have
  // no faction on a vote (older persoonsstemming rows). Suppressed for a
  // roll call so the fraction-level verdeling can carry the split instead.
  const isPersoonsstemming =
    !isRollCall && votes.some((s) => Boolean(s.Persoon_Id) && !s.ActorFractie);

  interface Group {
    id: string;
    naam: string;
    zetels: number;
    stem: string;
    vergissing: boolean;
    persoons: boolean;
    verdeling: Verdeling | null;
  }

  const groups = new Map<string, Group>();

  for (const vote of votes) {
    const key = isPersoonsstemming
      ? vote.SidActorLid ?? vote.Persoon_Id ?? vote.Id
      : vote.Fractie_Id ?? vote.ActorFractie ?? vote.Id;

    const existing = groups.get(key);
    if (!existing) {
      const group: Group = {
        id: vote.Fractie_Id ?? vote.Persoon_Id ?? vote.Id ?? "",
        naam: isPersoonsstemming
          ? (vote.ActorNaam ?? vote.ActorFractie ?? "Onbekend")
          : (vote.ActorFractie ?? vote.ActorNaam ?? "Onbekend"),
        zetels: isPersoonsstemming ? 1 : (vote.FractieGrootte ?? 0),
        stem: vote.Soort ?? "Overig",
        vergissing: vote.Vergissing === true,
        persoons: isPersoonsstemming,
        verdeling: isRollCall ? emptyVerdeling() : null,
      };
      if (group.verdeling) group.verdeling[stemToKey(vote.Soort)] += 1;
      groups.set(key, group);
    } else {
      if (existing.stem !== (vote.Soort ?? "Overig")) existing.stem = "Meerdere";
      existing.vergissing = existing.vergissing || vote.Vergissing === true;
      existing.persoons = existing.persoons || isPersoonsstemming;
      if (existing.verdeling) existing.verdeling[stemToKey(vote.Soort)] += 1;
    }
  }

  const sortedGroups = [...groups.values()].sort(
    (a, b) => b.zetels - a.zetels || a.naam.localeCompare(b.naam, "nl-NL"),
  );

  const voteCounts = { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 };
  for (const v of votes) {
    voteCounts[stemToKey(v.Soort)] += 1;
  }

  const zetelCounts = { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 };
  for (const g of sortedGroups) {
    if (g.verdeling) {
      // Roll call: one seat per member, from the per-faction verdeling.
      // Works for unanimous and split factions alike and always sums to
      // totalVotes.
      zetelCounts.voor += g.verdeling.voor;
      zetelCounts.tegen += g.verdeling.tegen;
      zetelCounts.nietDeelgenomen += g.verdeling.nietDeelgenomen;
      zetelCounts.overig += g.verdeling.overig;
    } else {
      const key = stemToKey(g.stem);
      zetelCounts[key] += g.persoons ? 1 : g.zetels;
    }
  }

  const fracties: FactionRow[] = sortedGroups.map((g) => ({
    vote_id: voteId,
    fractie_id: g.id,
    fractie_naam: g.naam,
    zetels: g.zetels,
    stem: g.stem,
    vergissing: g.vergissing ? 1 : 0,
    persoons: g.persoons ? 1 : 0,
    verdeling: g.verdeling,
  }));

  return {
    fracties,
    voteCounts,
    zetelCounts,
    totalVotes: votes.length,
  };
}
