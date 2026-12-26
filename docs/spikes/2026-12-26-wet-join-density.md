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

## Update — alternative route exploration (same day)

Follow-up on §4 recommendations, driven by the question "which of the three routes is cheapest to validate?".

### Route 1 — BWBR via wetten.overheid.nl: closed

- `https://wetten.overheid.nl/<BWBR>/0/xml` returns HTML, not XML, and the `<head>` carries `dcterms:*` metadata but no `dossier`, `kamerstuk`, `stb-` or `wetgevingstraject` field (0 matches on all four).
- `https://linkeddata.overheid.nl/sparql` accepts queries but returns **504 Gateway Time-out** on any regex-over-predicates or DESCRIBE-by-URI call. A ping SELECT works; non-trivial queries do not. Production-unsuitable even if a hidden triple exists.
- `https://wetten.overheid.nl/zoeken/zoekresultaat?zoekterm=36067` returns 0 BWBR-IDs in the HTML — the search frontend does not index on dossier number either.

Conclusion: BWBR-route is not viable as an automated join.

### Route 2 — title match via `dt.title`: viable, needs an evaluator

Concrete demonstration on dossier 36067 (Wet toekomst pensioenen, Stb. 2023, 216):

```
query: (w.publicatienaam=Staatsblad AND dt.title="toekomst pensioenen")
hits:  5 records
  stb-2023-216  [Wet]       Wet van 3 juni 2023 tot wijziging van de Pensioenwet...  ← the law
  stb-2023-217  [AMvB]      Besluit tot wijziging van het Besluit uitvoering Pensioenwet
  stb-2023-218  [Klein KB]  Besluit tot vaststelling van het tijdstip van inwerkingtreding
  stb-2023-219  [AMvB]      Besluit tot wijziging van het Besluit financieel toetsingskader
  stb-2025-245  [AMvB]      Latere wijziging (2025)
```

Narrowing with `dt.type=Wet` isolates the law itself; the AMvB + KKB + wijziging records are the *lifecycle* downstream artefacts — exactly what the lifecycle-band would want to show.

Downsides of the route:
- `dcterms:alternative` (which carries the citeertitel) is populated on older Stb records (2008, 2009 sampled) but **not on modern ones**: 0/20 2024 Wet records carry it. So the `Citeertitel`-exact-match shortcut does not work; we fall back to `dt.title` word-conjunction.
- Short citeertitels alias ("Belastingplan 2025" matches multiple lifecycle-artefacts and years); a labelled evaluation set is needed to measure how often distinct dossiers produce false positives.
- Dossier 36067's long `Titel` ("Wijziging van de Pensioenwet, de Wet inkomstenbelasting 2001 ... toekomst pensioenen") is a bad search term as-is; we'd need to extract the informative tokens (`Citeertitel` or the parenthesised short form).

### Route 3 — regex on TK Document.Titel / Besluit.BesluitTekst: deferred

Not yet investigated this session. Below title-match in priority; density is likely low on recent moties.

### Updated recommendation

The right next spike for A1 is a **title-match evaluator**:

1. Build a labelled set of ~20 historically-enacted law dossiers with their verified Stb-identifiers (manual or scraped from Rijksoverheid's wetgevingskalender).
2. Run a word-conjunction matcher from `Kamerstukdossier.Citeertitel` (if present) else informative tokens from `Titel`, filtered to `dt.type=Wet`.
3. Measure: precision (of matches, how many are correct?) and recall (of labelled dossiers, how many produce a correct top-1 match?).
4. Report: if ≥90% precision at ≥50% recall, Gate 2 of the Backlog A1 entry clears and design-doc work can start.

Estimated effort: ~2 hours for the evaluator spike, including the labelled set.

