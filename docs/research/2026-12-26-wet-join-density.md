# Spike — wet-join density  (2026-12-26)

> Spike, not production. See the script header for how to re-run.

> **CORRECTION — 2026-12-26 (later same day)**: the "Short answer: no" below was wrong. The right SRU index is **`w.behandeldDossier`**, not `w.dossiernummer`. Both exist in `operation=explain` as distinct indexes; the spike tested only the first. Live verification: `(w.publicatienaam=Staatsblad AND w.behandeldDossier=="36067" AND dt.type=Wet)` returns 2 records (`stb-2023-216` Wet toekomst pensioenen + `stb-2022-532` verzamelwet). Four independent deep-research agents and five open-source projects (openkamer, parl-monitor, parlhist, regelrecht, LexScope) converge on this field. See §6 below for the corrected findings and `docs/research/2026-12-26-dossier-wet-join-publieke-bronnen.md` for the full research. The "defer A1" recommendation in §5 is withdrawn.

**Question**: can we join a TK Kamerstukdossier to a Staatsblad publication using KOOP SRU metadata, so that A1 Staatsblad-lifecycle has a build-time key?

**Short answer**: **yes, via `w.behandeldDossier`** (§6). The original "no" in sections 1-5 below holds only for the specific index tested (`w.dossiernummer`), which is the wrong one.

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

## 5. Recommendation ~~(obsolete — see §6)~~

~~Defer A1 Staatsblad-lifecycle.~~ This recommendation is withdrawn. The join turned out to exist via a different index on the same endpoint. The three gates defined here were satisfied before the ink dried; see §6.

## 6. Correction — `w.behandeldDossier` is the right index

Follow-up deep-research (full report at `docs/research/2026-12-26-dossier-wet-join-publieke-bronnen.md`) traced four independent live-verified routes to the dossier→Staatsblad join.

### What the spike got wrong

KOOP SRU's `operation=explain` lists two distinct indexes with similar names:

- `w.dossiernummer` — the *own-dossier field on Kamerstuk-type records*. On Staatsblad records it is empty by design. §1 of this spike confirmed that correctly, then misread the empty result as "the join does not exist in KOOP metadata".
- `w.behandeldDossier` — the *"behandeld in dossier X" field on Staatsblad-type records*. This is the join field. The spike never queried it.

### Live verification (same day)

```
query: (w.publicatienaam=Staatsblad AND w.behandeldDossier=="36067" AND dt.type=Wet)
hits:  2 records
  stb-2023-216  Wet van 3 juni 2023 (Wet toekomst pensioenen)      ← the main law
  stb-2022-532  Verzamelwet die dossier 36067 ook aanraakte        ← secondary mention

query: (w.publicatienaam=Staatsblad AND w.behandeldDossier=="35526" AND dt.type=Wet)
hits:  2 records
  stb-2020-426, stb-2020-441                                       ← Covid-19 maatregelen
```

Reproducible via `apps/politiek/scripts/spikes/wet-join-density.mjs` (correction section was added same day).

### Four access routes, cheapest first

| # | Route | Primary use | Access |
|---|---|---|---|
| A | `metadata.xml` sidecar per Stb-ID | One known Stb-ID → its dossiers | `GET https://zoek.officielebekendmakingen.nl/{stbID}/metadata.xml`, read `OVERHEIDop.behandeldDossier` |
| B | KOOP SRU query | One dossier → its Stb-publicaties | `w.behandeldDossier=="{nr}" AND dt.type==Wet` on `repository.overheid.nl/sru` |
| C | BWB WTI XML | Full dossier↔Stb↔BWBR history of one law in one file | `GET https://repository.officiele-overheidspublicaties.nl/bwb/{BWBR}/{BWBR}.WTI` |
| D | Per-dossier RSS feed | Polling primitive for new events | `zoek.officielebekendmakingen.nl/rss?q=w.behandeldDossier=="{nr}"...` |

### Empirical coverage

LexScope (december 2026, 24-month window): 458/471 Wet-publicaties have `behandeldDossier` populated (97%); 127/128 single-dossier Stb entries agree with the BWB-WTI tiebreaker; 36 wetten list multiple dossiers (verzamelwetten).

### Caveats

- **AMvB `behandeldDossier` is "genoemd Kamerstuk", not dossier-identity.** `stb-2026-338` lists dossier 36761 because of procedural mention, not because that dossier produced the besluit. Filter `dt.type==Wet` before merging.
- **Klein KB (inwerkingtredingsbesluit) has no `behandeldDossier`**. Link indirectly via the Wet publication it activates; WTI file carries that chain.
- **Verzamelwetten list multiple dossiers**. Schema must allow an array, not a scalar.
- **Pre-1995 wetgeving** does not carry dossier links on `wetten.overheid.nl`. Falls back to Staten-Generaal Digitaal (out of scope for recent-snapshot A1).

### Recommendation (replaces §5)

A1 Staatsblad-lifecycle is unblocked. Next concrete steps:

1. Pick **Route A (`metadata.xml` sidecar)** as the primary production implementation — single GET per Stb-ID, well-defined field.
2. Use **Route B (SRU)** for the reverse direction (dossier → Stb) and initial backfill of the snapshot.
3. Use **Route C (WTI)** as tiebreaker for multi-dossier Stb entries and AMvB disambiguation.
4. **Route D (RSS)** stays deferred until A1 needs polling.

Design-doc for smalle A1 can now start.

