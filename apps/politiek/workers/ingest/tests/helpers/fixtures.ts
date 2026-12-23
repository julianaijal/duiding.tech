// Minimal OData Zaak fixtures used across tests.

import type { ODataZaak, ODataBesluit, ODataStemming } from "../../src/types.js";

interface MotionOverride {
  id?: string;
  nummer?: string;
  gewijzigd_op?: string;
  titel?: string;
  verwijderd?: boolean;
  besluiten?: ODataBesluit[];
}

export function makeMotion(override: MotionOverride = {}): ODataZaak {
  const id = override.id ?? "motion-1";
  return {
    Id: id,
    Nummer: override.nummer ?? `NR-${id}`,
    Soort: "Motie",
    Titel: override.titel ?? "Test motie",
    Citeertitel: null,
    Onderwerp: "Onderwerp",
    Status: "Vrijgegeven",
    HuidigeBehandelstatus: null,
    Vergaderjaar: "2026-2027",
    GestartOp: "2026-12-01T00:00:00+01:00",
    GewijzigdOp: override.gewijzigd_op ?? "2026-12-22T10:00:00.000+01:00",
    Afgedaan: true,
    Kabinetsappreciatie: "Oordeel Kamer",
    Verwijderd: override.verwijderd ?? false,
    Document: [],
    Besluit: override.besluiten ?? [],
  };
}

interface BesluitOverride {
  id?: string;
  besluit_soort?: string;
  stemming_soort?: string;
  stemmingen?: ODataStemming[];
}

export function makeBesluit(override: BesluitOverride = {}): ODataBesluit {
  return {
    Id: override.id ?? "besluit-1",
    BesluitSoort: override.besluit_soort ?? "Stemmen - aangenomen",
    StemmingsSoort: override.stemming_soort ?? "Met handopsteken",
    BesluitTekst: "Aangenomen.",
    Opmerking: "",
    Status: "Besluit",
    Agendapunt_Id: "agendapunt-1",
    Stemming: override.stemmingen ?? [],
  };
}

export function makeStemming(
  override: Partial<ODataStemming> = {},
): ODataStemming {
  // Use `in` to distinguish explicit null from omission; null means "really null".
  const pick = <K extends keyof ODataStemming>(key: K, fallback: ODataStemming[K]): ODataStemming[K] =>
    key in override ? (override[key] as ODataStemming[K]) : fallback;
  return {
    Id: pick("Id", "stemming-1"),
    Soort: pick("Soort", "Voor"),
    ActorNaam: pick("ActorNaam", null),
    ActorFractie: pick("ActorFractie", "D66"),
    FractieGrootte: pick("FractieGrootte", 26),
    Fractie_Id: pick("Fractie_Id", "fractie-d66"),
    Vergissing: pick("Vergissing", false),
    Verwijderd: pick("Verwijderd", false),
    Persoon_Id: pick("Persoon_Id", null),
    SidActorLid: pick("SidActorLid", null),
  };
}
