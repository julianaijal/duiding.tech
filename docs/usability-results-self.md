# Zelf-test usability — pilot (geen echte deelnemers)

Datum: 18 december 2026.
Gebouwd: lokale build met de fixes; de live site zit nog op de oude versie.
Testpersoon: ik (de bouwer/facilitator), als pilot. Dit is **geen**
representatieve usabilitydata en geen onderzoek met echte gebruikers. Het is
een eerste-persoonscontrole om duidelijke copy- en UX-fouten te vangen, zoals
je vroeg. De echte test met 5–8 mensen blijft voor later.

## Opdrachten en resultaten

| Opdracht | Resultaat | Hints/tijd | Begrip van scope | Notities |
|---|---|---|---|---|
| 1. Thuis: wat kun je? Kies een pagina. | Overzicht gekozen; site duidelijk. | Tijd niet betrouwbaar (agent-mediated). | Ja, na fix. | De copy zei eerst “beide pagina's dezelfde 16 december 2026” en “dezelfde 250 moties”, terwijl /actueel twee lijsten heeft (start 17 dec, wijziging 18 dec). Dat is verkeerd en zou een echte bezoeker kunnen verwarren. Gefixeerd met dynamische data. |
| 2. /overzicht: vind 2026Z28567, lees de stemming, ga naar het TK-document. | Gevonden via zoeken; dialog toonde 77 voor, 73 tegen, 0 niet deelgenomen, 17 fracties, 150 zetels; TK-link werkte. | Tijd niet betrouwbaar. | Ja. | “Afgedaan: Ja” leek als “afgerond/aangenomen”; er stond geen uitleg. De dialog had geen link naar de detailpagina met de 17 fracties. Gefixeerd: “Naar de detailpagina” en een toelichting dat “afgedaan” een vlag is, niet “aangenomen/verworpen”. |
| 3. /overzicht: filter op “zonder stemming” en zoek “energie”; wat betekent dat? | 26 resultaten; items toonden “Geen stemming gevonden”. De pagina legde het niet uit. | Tijd niet betrouwbaar. | Deelbaar. | “Geen stemming” kan als “verworpen” worden gelezen. Toegevoegd aan de scope-nota: het betekent niet “verworpen”; de stemming staat niet in de snapshot. |
| 4. /actueel: zet op “laatst gewijzigd”, vind een motie, leg uit waarom soms geen “Open detail”. | Schakel werkte. Eerste item had een deelpagina; motie 2026Z26856 had alleen “Bekijk Kamerstuk”. De notice was zichtbaar en legde de scope uit. | Tijd niet betrouwbaar. | Ja, na de notice. | Dit gedrag is correct: de 250 deelpagines horen bij de gestarte set. Een echte gebruiker kan de notice missen; dat is de grootste resterende risico. Test dit met mensen. |
| 5. Leg in eigen woorden uit wat de snapshot is en wat niet. | Na de fix: 250 van 67.170, datum, fractieniveau, geen behandeling/uitvoering. Voor de fix: verouderde datums op home/overzicht. | Tijd niet betrouwbaar. | Ja, na fix. | De detailpagina en de dialog noemden vóór de fix 16 december 2026 21:22, de hoofdpagina 17 december 20:40. Gefixeerd door dezelfde dynamic label te gebruiken. |

## Mobiel (390 px breed)

- `/overzicht` en `/actueel` (schakel “laatst gewijzigd” aan): geen
  horizontale overflow; de kernregels en controls blijven binnen het scherm.
- De dialog op /overzicht is 350 px breed (x=20–370) en de acties 290 px;
  de dialog is hoog en wordt gescrold, wat op een telefoon normaal is.
- De /actueel-notice is op mobiel zichtbaar.
- Visionanalyse was niet beschikbaar (tekencrediten), dus dit is een
  DOM-meting, geen visuele review door een mens.

## Detailpagina (2026Z28567)

- 17 regels in de stemmingtabel, kopjes “Fractie / persoon | Zetels | Stem”,
  en de samenvatting 77 van 150 zetels voor · 73 tegen · 0 niet deelgenomen.
- Documentpanel met documentnummer, type, omvang, datum en “Open TK-document”;
  teruglinks naar /actueel/ zijn aanwezig.
- “Afgedaan: Ja” stond er zonder uitleg; zelfde verwarring als in de dialog.
  Toegevoegd: “Afgedaan is een vlag uit de bron; het zegt niet of de motie
  aangenomen of verworpen.”

## Toetsenbord (Puppeteer, vertrouwde key events)

- `/actueel`: Enter op “Laatst gewijzigd” laat de changes-list zien en
  verbergt de started-list; Enter op “Meest gestart” switcht terug.
- `/overzicht`: Enter op de eerste “Details openen”-knop opent de dialog;
  twee Tabstappen brengen focus naar “Naar de detailpagina”; Enter navigeert
  naar de detailpagina van het eerste item. De dialog heeft voor
  2026Z28567 17 stemregels (uit de vorige pass).

## Wat ik niet heb getest

- Echte eerste gebruikers, mobiel, screen readers (axe is apart 0 violations)
  en time-on-task.
- Of iemand de /actueel-notice opmerkt zonder dat iemand er op wijst.
- Of de nieuwe “Naar de detailpagina”-link gevonden wordt.
- De live site: deze fixes zijn sinds commit b6455cf live;
  `check:deploy` is 16/16 groen.

## Beslissing

- Vier copy/UX-fixes zijn aangepast en getest met de lokale build:
  1. homepage: datums en de twee /actueel-lijsten accurate;
  2. dialog: dynamische snapshotdatum;
  3. dialog: link naar de detailpagina met de 17 fracties;
  4. uitleg bij “afgedaan” en bij “geen stemming”;
  5. check:ui die die nieuwe teksten/links controleert.
- Dit is een pilot, geen bewijs voor echte gebruikers. De beslissing voor de
  volgende stap blijft: eerst 2 personen op de fixed build testen, daarna
  5–8 mensen volgens `docs/usability-test.md`. Geen nieuwe features vooraf.
- De fixes zijn live (commit b6455cf). `npm run check:deploy` is groen:
  16 checks, 0 waarschuwingen, 0 problemen, inclusief 250 unieke detaillinks
  op /actueel/. Volgende stap: de 2-personen retest op de live site.

## Vervolg met mensen

Gebruik het protocol in `docs/usability-test.md`: 5–8 personen, mix met
kritische gevallen, 30–40 minuten, vooraf afgesproken criteria. Test eerst
deze fixes met 2 personen; als die de copy en de dialog-link begrijpen, ga
door naar de grotere groep. Leg vast of de notice bij “laatst gewijzigd”
gevonden wordt en of “afgedaan” nog verkeerd wordt geïnterpreteerd.