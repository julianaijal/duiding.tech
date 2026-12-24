import { describe, expect, it } from "vitest";
import { summarizeBesluit } from "../src/summarize.js";
import { makeBesluit, makeStemming } from "./helpers/fixtures.js";

describe("summarizeBesluit", () => {
  it("returns null for non-Stemmen besluit", () => {
    const b = makeBesluit({ besluit_soort: "Aangehouden" });
    expect(summarizeBesluit(b, "v1")).toBeNull();
  });

  it("returns null when all stemmingen are deleted", () => {
    const b = makeBesluit({
      stemmingen: [makeStemming({ Verwijderd: true })],
    });
    expect(summarizeBesluit(b, "v1")).toBeNull();
  });

  it("groups by fractie for a hand-stemming", () => {
    const b = makeBesluit({
      stemmingen: [
        makeStemming({ Id: "s1", Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 26, Soort: "Voor" }),
        makeStemming({ Id: "s2", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 22, Soort: "Voor" }),
        makeStemming({ Id: "s3", Fractie_Id: "pvv", ActorFractie: "PVV", FractieGrootte: 37, Soort: "Tegen" }),
      ],
    });
    const result = summarizeBesluit(b, "v1");
    expect(result).not.toBeNull();
    expect(result!.fracties).toHaveLength(3);
    expect(result!.voteCounts).toEqual({ voor: 2, tegen: 1, nietDeelgenomen: 0, overig: 0 });
    expect(result!.zetelCounts).toEqual({ voor: 48, tegen: 37, nietDeelgenomen: 0, overig: 0 });
    // Sorted by zetels desc, then name.
    expect(result!.fracties.map((f) => f.fractie_naam)).toEqual(["PVV", "D66", "VVD"]);
  });

  it("marks 'Meerdere' when the same fractie splits", () => {
    const b = makeBesluit({
      stemmingen: [
        makeStemming({ Id: "s1", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 5, Soort: "Voor" }),
        makeStemming({ Id: "s2", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 5, Soort: "Tegen" }),
      ],
    });
    const result = summarizeBesluit(b, "v1")!;
    expect(result.fracties).toHaveLength(1);
    expect(result.fracties[0]!.stem).toBe("Meerdere");
  });

  it("switches to per-member grouping for a persoonsstemming", () => {
    const b = makeBesluit({
      stemmingen: [
        makeStemming({ Id: "s1", Persoon_Id: "p1", ActorFractie: null, ActorNaam: "A", SidActorLid: "lid1", Soort: "Voor" }),
        makeStemming({ Id: "s2", Persoon_Id: "p2", ActorFractie: null, ActorNaam: "B", SidActorLid: "lid2", Soort: "Tegen" }),
      ],
    });
    const result = summarizeBesluit(b, "v1")!;
    expect(result.fracties).toHaveLength(2);
    expect(result.fracties.every((f) => f.persoons === 1)).toBe(true);
    expect(result.zetelCounts).toEqual({ voor: 1, tegen: 1, nietDeelgenomen: 0, overig: 0 });
  });

  it("propagates the vote_id to every faction row", () => {
    const b = makeBesluit({
      stemmingen: [makeStemming({ Soort: "Voor" })],
    });
    const result = summarizeBesluit(b, "besluit-xyz")!;
    expect(result.fracties.every((f) => f.vote_id === "besluit-xyz")).toBe(true);
  });

  // Regression: the OData source reports each member on a hoofdelijke
  // stemming with BOTH ActorFractie and Persoon_Id set, so the existing
  // isPersoonsstemming heuristic (Persoon_Id && !ActorFractie) is false,
  // the rows fall back to faction grouping, and a split faction's
  // 'Meerdere' seats drop out of zetelCounts.
  // See 2026Z28934 (59-86) and 2026Z26856 (72-73) in the current snapshot.
  it("counts one seat per member for a Hoofdelijk roll call with ActorFractie set", () => {
    const b = makeBesluit({
      besluit_soort: "Stemmen - verworpen",
      stemming_soort: "Hoofdelijk",
      stemmingen: [
        // CDA: both members Voor (unanimous).
        makeStemming({
          Id: "s1", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 2,
          Persoon_Id: "cda-1", SidActorLid: "lid-cda-1", ActorNaam: "A", Soort: "Voor",
        }),
        makeStemming({
          Id: "s2", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 2,
          Persoon_Id: "cda-2", SidActorLid: "lid-cda-2", ActorNaam: "B", Soort: "Voor",
        }),
        // VVD: both members Tegen (unanimous).
        makeStemming({
          Id: "s3", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 2,
          Persoon_Id: "vvd-1", SidActorLid: "lid-vvd-1", ActorNaam: "C", Soort: "Tegen",
        }),
        makeStemming({
          Id: "s4", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 2,
          Persoon_Id: "vvd-2", SidActorLid: "lid-vvd-2", ActorNaam: "D", Soort: "Tegen",
        }),
        // D66: 2 Voor, 1 Tegen (split faction, three seats total).
        makeStemming({
          Id: "s5", Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 3,
          Persoon_Id: "d66-1", SidActorLid: "lid-d66-1", ActorNaam: "E", Soort: "Voor",
        }),
        makeStemming({
          Id: "s6", Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 3,
          Persoon_Id: "d66-2", SidActorLid: "lid-d66-2", ActorNaam: "F", Soort: "Voor",
        }),
        makeStemming({
          Id: "s7", Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 3,
          Persoon_Id: "d66-3", SidActorLid: "lid-d66-3", ActorNaam: "G", Soort: "Tegen",
        }),
        // SP: 1 Niet deelgenomen (unanimous, counts towards niet deelgenomen).
        makeStemming({
          Id: "s8", Fractie_Id: "sp", ActorFractie: "SP", FractieGrootte: 1,
          Persoon_Id: "sp-1", SidActorLid: "lid-sp-1", ActorNaam: "H", Soort: "Niet deelgenomen",
        }),
      ],
    });
    const result = summarizeBesluit(b, "v-hoofdelijk")!;

    // Member tallies are counted correctly today; this is the baseline.
    expect(result.voteCounts).toEqual({ voor: 4, tegen: 3, nietDeelgenomen: 1, overig: 0 });

    // The actual bug: for a roll call, one seat per member should land in
    // zetelCounts, split factions included. Today this comes out { voor: 2,
    // tegen: 2, nietDeelgenomen: 1, overig: 0 } because D66 is grouped as
    // 'Meerdere' and the three D66 seats fall out of the totals.
    expect(result.zetelCounts).toEqual({ voor: 4, tegen: 3, nietDeelgenomen: 1, overig: 0 });

    // Seat totals must add up to the total number of members, always.
    const sum =
      result.zetelCounts.voor +
      result.zetelCounts.tegen +
      result.zetelCounts.nietDeelgenomen +
      result.zetelCounts.overig;
    expect(sum).toBe(result.totalVotes);

    // Split faction carries its member-level breakdown.
    const d66 = result.fracties.find((f) => f.fractie_id === "d66");
    expect(d66?.stem).toBe("Meerdere");
    expect(d66?.verdeling).toEqual({ voor: 2, tegen: 1, nietDeelgenomen: 0, overig: 0 });

    // Unanimous faction also carries a verdeling for a roll call, so every
    // consumer can treat the field uniformly.
    const cda = result.fracties.find((f) => f.fractie_id === "cda");
    expect(cda?.stem).toBe("Voor");
    expect(cda?.verdeling).toEqual({ voor: 2, tegen: 0, nietDeelgenomen: 0, overig: 0 });
  });

  it("leaves verdeling null for a show of hands", () => {
    const b = makeBesluit({
      stemming_soort: "Met handopsteken",
      stemmingen: [
        makeStemming({ Id: "s1", Fractie_Id: "d66", ActorFractie: "D66", FractieGrootte: 26, Soort: "Voor" }),
        makeStemming({ Id: "s2", Fractie_Id: "vvd", ActorFractie: "VVD", FractieGrootte: 22, Soort: "Tegen" }),
      ],
    });
    const result = summarizeBesluit(b, "v1")!;
    expect(result.fracties.every((f) => f.verdeling === null)).toBe(true);
  });

  it("handles a unanimous Hoofdelijk roll call", () => {
    const b = makeBesluit({
      stemming_soort: "Hoofdelijk",
      stemmingen: [
        makeStemming({
          Id: "s1", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 2,
          Persoon_Id: "cda-1", SidActorLid: "lid-cda-1", ActorNaam: "A", Soort: "Voor",
        }),
        makeStemming({
          Id: "s2", Fractie_Id: "cda", ActorFractie: "CDA", FractieGrootte: 2,
          Persoon_Id: "cda-2", SidActorLid: "lid-cda-2", ActorNaam: "B", Soort: "Voor",
        }),
      ],
    });
    const result = summarizeBesluit(b, "v1")!;
    expect(result.fracties).toHaveLength(1);
    expect(result.fracties[0]!.stem).toBe("Voor");
    expect(result.zetelCounts).toEqual({ voor: 2, tegen: 0, nietDeelgenomen: 0, overig: 0 });
  });
});
