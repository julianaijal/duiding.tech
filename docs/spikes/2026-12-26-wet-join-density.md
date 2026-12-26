# Spike — wet-join density  (2026-12-26)

> Spike, not production. See the script header for how to re-run.

**Question**: can we join a TK Kamerstukdossier to a Staatsblad publication using KOOP SRU metadata, so that A1 Staatsblad-lifecycle has a build-time key?

**Short answer**: no. The directly-expected key (`w.dossiernummer` in Staatsblad records) is not populated.

## 1. Does `w.dossiernummer` work as a join key?

Five historically-enacted law dossiers queried directly against Staatsblad:

| Dossier | Expected | SRU hits |
|---|---|---|
| 36067 | Wet toekomst pensioenen (Stb. 2023, 216) | **0** |
| 36410 | Rijksbegroting 2024 (Stb. 2023) | **0** |
| 36200 | Rijksbegroting 2023 (Stb. 2022) | **0** |
| 34775 | Rijksbegroting 2018 (Stb. 2017) | **0** |
| 35526 | Tijdelijke wet maatregelen covid-19 (Stb. 2020, 441) | **0** |

All five return 0. The index exists in `operation=explain`, but Staatsblad records do not actually carry a dossiernummer.

## 2. Do any 2024 Stb records contain dossier metadata?

- Sampled: 50 Staatsblad records from 2024.
- Records containing `dossiernummer` in any form: **0 / 50**.
- Document types found: Klein Koninklijk Besluit, Rijkswet, Verbeterblad, Wet.

None of the 50 records carry a dossier-key. The join cannot be made from the Staatsblad side.

## 3. Does TK OData expose a Staatsblad link per dossier?

`Kamerstukdossier` entity of a known-enacted dossier (36067 Wet toekomst pensioenen, Stb. 2023, 216):

```json
{
  "Id": "d91b6c2d-8a96-4fa9-9833-7dbea1fea7e1",
  "Titel": "Wijziging van de Pensioenwet, de Wet inkomstenbelasting 2001 en enige andere wetten in verband met herziening van het pensioenstelsel, standaardisering van het nabestaandenpensioen, aanpassing van de fiscale behandeling van pensioen en enige andere wijzigingen ten aanzien van pensioen (Wet toekomst pensioenen)",
  "Citeertitel": "Wet toekomst pensioenen",
  "Alias": null,
  "Nummer": 36067,
  "Toevoeging": null,
  "HoogsteVolgnummer": 201,
  "Afgesloten": false,
  "Kamer": "Tweede Kamer",
  "GewijzigdOp": "2026-09-25T09:01:36.6+02:00",
  "ApiGewijzigdOp": "2026-09-25T07:01:57.0829166Z",
  "Verwijderd": false
}
```

- No `Soort` / `DocumentSoort` field — the dossier has no marker saying "this is a wetsvoorstel".
- `Afgesloten: false` on a dossier that is in fact enacted (Stb. 2023, 216). The flag is unreliable as a join signal.
- No Staatsblad URL or publicatienummer.

## 4. What remaining join strategies exist?

1. **Fuzzy title match** — Staatsblad `dcterms:title` of a Wet usually contains the same long-form title as `Kamerstukdossier.Titel`. Example: Stb. 2008/565 is literally "Wijziging van enkele belastingwetten en enige andere wetten (Belastingplan 2009)". A full-text match is possible but wankel: short titles alias ("Belastingplan 2025" matches several), and `Citeertitel` on the dossier differs from Stb-title.
2. **BWBR via wetten.overheid.nl** — a third KOOP service, not yet touched. BWBR-nummers tie a *working regulation* to its originating dossier via a separate CentralRelations Register. Needs its own spike.
3. **Inline Stb-reference in motie/document titles** — regex the TK snapshot's `Document.Titel` / `Besluit.BesluitTekst` for "Stb. YYYY/NNN" strings. Density unknown; probably low.

## 5. Recommendation

**Defer A1 Staatsblad-lifecycle.** Not because the data is too thin (the original fear) but because the join itself is not a one-call-per-dossier lookup. Any A1 implementation now needs its own join-strategy spike first, which is itself a multi-day piece of work (BWBR explore, title-match evaluator, false-positive rate).

**New gate for A1**: one of these must hold before design-doc work starts:
- A BWBR-join spike proves `wetten.overheid.nl` carries dossier-identifiers that round-trip to Kamerstukdossier.Nummer, or
- A title-match evaluator on a historical labelled set reaches ≥90% precision at ≥50% recall, or
- A fourth, unidentified source becomes available with an explicit dossier→Stb key.

Until then: the dossier-sidebar (PR #105) remains the best we can tell a reader about a motion's legislative container. The missie-zin "Deze motie werd wet X" is unimplementable today without a bigger investment than Wave 3.A is sized for.

