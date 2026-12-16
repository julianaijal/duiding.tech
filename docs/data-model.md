# Data model — politieke informatie (MVP en groei)

Doel: een bruikbare basis voor moties, amendementen, documenten, stemmingen en zoeken. Dit is een ontwerp, geen code.

## Principes

1. **Zaak ≠ Document ≠ DocumentVersie.** Een Zaak is het dossier/proces; een Document is een publicatie of bestand; DocumentVersie is de versie van dat bestand. Moties en amendementen zijn meestal een Zaak; de PDF is een Document.
2. **Relationele database is de bron van waarheid** voor entiteiten, relaties en beperkingen. Bestanden gaan in object storage; de zoekindex is afgeleid en herbouwd.
3. **Soft deletes/tombstones.** Houd verwijderde of afgeschermde records voor audit en reconcile; filter ze in public views.
4. **Tijdlijn en geldigheid.** Ledappen, fracties en commissies hebben geldig-van/tot. Snapshot namen en rollen op linkrijen, zodat historie leesbaar blijft.
5. **Datum onderscheiden.** Gebruik event-datum, source-updated, warehouse-updated en ingestion-time apart. UTC in de database, Amsterdam tonen. Een vergaderjaar begint op de derde dinsdag van september, niet 1 januari.
6. **Null is geen false.** Maak onderscheid tussen onbekend, niet van toepassing en niet geregistreerd. Coalesce niet naar false/0.
7. **Geen officiële topic-taxonomie in de bron.** Onderwerp is free text; Rubriek is een agenda-categorie. Bouw een kleine curated hiërarchie met provenance; toon automatische labels niet als officieel.
8. **Raw payload bewaren** voor replay en debugging; parse asynchroon naar normale tabellen.
9. **Binaries niet in relaties.** PDFs, DOCX en XML in object storage met immutable, versioned keys en checksums.

## Entiteiten

| Entiteit | Rol | MVP | Kernvelden |
|---|---|---|---|
| `zaak` | Dossier/proces: motie, amendement, wet, vraag, etc. | Ja | id, source_id, number (string), type, titel, onderwerp, citeertitel/alias, kamer, vergaderjaar, datum/start/eind, status/afgedaan, kabinetsappreciatie, vervangt/vervangen door, timestamps, deleted |
| `document` | Publicatie of bestand: motie, amendement, brief, verslag, stenogram, bijlage | Ja | id, source_id, number, type, titel, onderwerp, datum, kamer, content type/length, current_document_version_id, relaties, timestamps, deleted |
| `document_version` | Versie van een document | Ja (huidige) | id, document_id, versienummer, datum, formaat/grootte, storage key/checksum, externe id, is_current |
| `zaak_actor` / `document_actor` | Wie wat deed: indiener, medeindiener, afzender, geadresseerde, rapporteur | Ja | link-id, entiteit, actor-type/id, rol, naam/fractie/functie-snapshot, volgorde |
| `persoon`, `fractie`, `commissie` | Personen en organisatorische eenheden | Ja | id, externe id, namen, functie, actief-van/tot, logo/foto-key |
| `person_fractie`, `commissie_lid` | Ledappen met geldigheid | Later/nodig | persoon/commissie, fractie, rol, van/tot, bron |
| `besluit` | Besluit over een agendapunt of zaak; niet automatisch een stemming | Ja, beperkt | id, agendapunt/zaak, besluittype, stemmethode, besluittekst, status, volgorde |
| `stemming` | Eén stem van één acteur op één besluit | Ja, fractie-niveau | id, besluit-id, actor-type, persoon/fractie-id, naam-snapshot, fractiegrootte, resultaat, correctieflag |
| `agendapunt`, `activiteit` | Agendapunt en vergadering/activiteit | Later | id, activiteit, onderwerp, volgorde, rubriek, tijden, status |
| `vergadering`, `verslag` | Openbare vergadering en XML-verslag | Later | id, vergadering, publicatiefase, correctiestatus, storage key/checksum |
| `topic` | Curated politieke/onderwerpen hiërarchie | Later | id, parent-id, NL/EN-labels, definitie, bron, geldigheid |
| `ingest_run`, `sync_cursor`, `raw_payload`, `quarantine`, `reconciliation` | Operationele tracking | Ja | run/cursor, raw payload, fouten, reconciliatie |

## Relaties

- Zaak 1—* ZaakActor; Zaak *—* Document via dossier of expliciete links.
- Document 1—* DocumentVersie; Document *—* DocumentActor; Document *—* Zaak.
- Agendapunt 1—* Besluit 1—* Stemming.
- Stemming *—1 Persoon of Fractie; een persoonsrij kan ook een fractie hebben. Dit zijn twee weergaven van dezelfde stem, niet optellen.
- Vergadering 1—* Verslag.
- Gebruik associative entiteiten voor rollen: dezelfde persoon kan indiener, rapporteur, geadresseerde of ondertekenaar zijn.

## MVP-scenario

- Inhalen: moties en amendementen als Zaak, bijbehorende Documenten en huidige versies, indieners, fracties en eventuele stemmingen op fractieniveau.
- Weergeven: lijst met zoeken/filteren op datum, indiener, partij, type en status; detailpagina met tekst/bron, versie, indieners en uitslag waar beschikbaar.
- Later: volledige versiegeschiedenis, vergaderlagen/verslagen, topics, persoonsstemmen en dieper indeepthandling.
- Niet in MVP: compleet full-text over alle documenten, accounts en complexe aggregaties. Bouw die pas als het gebruik ze eist.

## Datakwaliteit en valkuilen

- **Titel vaak leeg.** Bij 623.882 Documenten was titel bij 386.922 leeg; Onderwerp was aanwezig. Gebruik Onderwerp, Citeertitel of Alias als fallback.
- **Verwijderde records blijven als placeholder.** Filter publiek op `Verwijderd`, maar bewaar de tombstone.
- **Versiegeschiedenis is zwak.** De API toont vaak alleen de huidige versie; niet aannemen dat alle oude bestanden downloadbaar zijn. Modelleer wijziging/amendement daarom ook als vervangende Zaken met links.
- **Stemming is geen eenvoudige teller.** Een rij is één stem van één acteur op één besluit. Persoons- en fractierijnen zijn twee weergaven; alleen fractierijnen zijn in de gemeten data het grootste deel (963.593 vs 82.056 persoonsrijen). Ontbreekt een rij, dan is dat "niet geregistreerd", niet "tegen".
- **Besluit is niet automatisch een stemming.** Veel besluiten zijn procedureel of registrerend; filter op besluittype/stemmethode en toon meerdere besluiten waar nodig.
- **Huidige public snapshot:** 250 meest recente Moties. Stemming is hier samengevat per `Besluit`, niet per stem of stemgever; de counts zijn Voor, Tegen, Niet deelgenomen en Overig. Eén agendapuntbesluit kan voor meerdere moties gelden, dus een stemming hoort bij het besluit/agendapunt, niet automatisch bij één motie. Behandeling en uitvoering staan niet in de snapshot.
- **Persoonsstemmen schaars.** Toon fractie-uitslag en zeg expliciet dat persoonsstemmen niet beschikbaar zijn, in plaats van nul of afwezigheid te interpreteren.
- **Kabinetsappreciatie** is vóór 2019-04-01 niet beschikbaar; null betekent dan "niet beschikbaar", niet "nee".
- **`Afgedaan` en `Vergissing`** hebben niet volledig gedefinieerde semantiek; review ze en vertaal niet automatisch naar "ingetrokken" of "negeer deze rij".
- **Coverage:** Parlis vanaf 2008-09-01, Sesam vanaf 2012-09-01 (de introductie noemt ook 2021-09-01 voor het systeem), VLOS vanaf 2013-06-25, toezeggingen vanaf 2022-09-01. Oudere data zijn incomplete.
- **API-beperkingen:** 250 records per request (`$top=251` geeft 400), SyncFeed 250 per pagina met skiptoken, geen full-text via de API, near real-time. De documentation wijst v4/2.0 aan, andere bronnen spreken over v5; pin dit vóór integratie. SyncFeed-baselines zijn waargenomen op 2019-07-01 voor Document/Zaak/Activiteit en 2023-08-29 voor Persoon; oudere data via OData backfill.
- **Getallen verschillen.** Public page-counts en API-counts verschillen door filters, definities en verwijderde records. Documenteer welke query je gebruikt.

## Schaalbaarheid in het kort

- **Klein:** 1.000–10.000 documenten, 10.000–100.000 bezoeken/maand, tot ~1.000 abonnees. Pages Free/Pro, statische index, externe mailprovider.
- **Middel:** 10.000–100.000 documenten, 100.000–1.000.000 bezoeken/maand, 1.000–10.000 abonnees. Pro-plan, mogelijk externe zoekindex, D1/KV, Tiered Cache.
- **Groot:** 100.000–1.000.000 documenten, 1.000.000–10.000.000 bezoeken/maand, 10.000–100.000 abonnees. R2, Workers Assets/Platforms, externe zoekservice, gesharde of managed database, Queues/Workflows.
- **Zeergroot:** 1M+ documenten. Cloudflare blijft edge/DNS/WAF/CDN, maar publicatie via R2/Workers Assets en aparte zoek- en mailarchitectuur; zware diensten op containers/managed platform.
- De echte scheidslijn is niet "statisch versus dynamisch", maar wie zoekt, wie mailt, wie gebruikers beheert en hoe vaak/bruikbaar de build is. Zie `docs/architecture.md` en `docs/security.md`.

## Openstaand

- Vastpinnen van OData-versie (v4/2.0 vs v5).
- Exacte betekenis van `Afgedaan` en `Vergissing`.
- Of historische DocumentVersie-bestanden daadwerkelijk downloadbaar zijn.
- Wie de topic-taxonomie beheert en hoe automatische labels worden getoetst.
- Of persoonsstemmen in de MVP horen of pas in een latere fase.
