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
});
