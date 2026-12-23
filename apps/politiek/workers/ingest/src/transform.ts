// Transform an OData Zaak list into normalized rows for D1.
// Pure function: no I/O, no side effects.

import { summarizeBesluit } from "./summarize.js";
import type {
  ODataZaak,
  MotionRow,
  VoteRow,
  FactionRow,
  NormalizedBatch,
} from "./types.js";

export function normalizeMotions(zaken: ODataZaak[]): NormalizedBatch {
  const motions: MotionRow[] = [];
  const votes: VoteRow[] = [];
  const factions: FactionRow[] = [];
  let maxGewijzigdOp = "";

  for (const zaak of zaken) {
    const gewijzigd_op = zaak.GewijzigdOp;
    if (gewijzigd_op > maxGewijzigdOp) maxGewijzigdOp = gewijzigd_op;

    motions.push({
      id: zaak.Id,
      nummer: zaak.Nummer,
      soort: zaak.Soort,
      titel: zaak.Titel,
      citeertitel: zaak.Citeertitel,
      onderwerp: zaak.Onderwerp,
      status: zaak.Status,
      behandelstatus: zaak.HuidigeBehandelstatus,
      vergaderjaar: zaak.Vergaderjaar,
      gestart_op: zaak.GestartOp,
      gewijzigd_op,
      afgedaan: zaak.Afgedaan ? 1 : 0,
      kabinetsappreciatie: zaak.Kabinetsappreciatie,
      verwijderd: zaak.Verwijderd === true ? 1 : 0,
      raw_json: JSON.stringify(zaak),
    });

    for (const besluit of zaak.Besluit ?? []) {
      const summary = summarizeBesluit(besluit, besluit.Id);
      if (!summary) continue;

      votes.push({
        besluit_id: besluit.Id,
        motion_id: zaak.Id,
        agendapunt_id: besluit.Agendapunt_Id,
        besluit_soort: besluit.BesluitSoort,
        stemming_soort: besluit.StemmingsSoort,
        besluit_tekst: besluit.BesluitTekst,
        opmerking: besluit.Opmerking,
        status: besluit.Status,
        voor: summary.voteCounts.voor,
        tegen: summary.voteCounts.tegen,
        niet_deelgenomen: summary.voteCounts.nietDeelgenomen,
        overig: summary.voteCounts.overig,
        total: summary.totalVotes,
        zetels_voor: summary.zetelCounts.voor,
        zetels_tegen: summary.zetelCounts.tegen,
        zetels_niet_deelgenomen: summary.zetelCounts.nietDeelgenomen,
        zetels_overig: summary.zetelCounts.overig,
        gewijzigd_op,
        verwijderd: 0,
        raw_json: JSON.stringify(besluit),
      });

      factions.push(...summary.fracties);
    }
  }

  return { motions, votes, factions, maxGewijzigdOp };
}
