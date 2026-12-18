# Usabilitytest: de huidige politiek-sites

Status: protocol klaar; zelf-test/pilot gedaan (n=1, niet representatief);
nog geen sessies met echte gebruikers (18 december 2026). Zie
`docs/usability-results-self.md`.

## Wat dit testet (en wat niet)

- Of een bezoeker op `/`, `/overzicht` en `/actueel` een motie vindt, de betekenis
  van de data begrijpt en naar de officiële bron gaat.
- Of de beperkingen zichtbaar en begrijpelijk zijn: 250 van 67.170 moties,
  de snapshotdatum, fractieniveau niet persoonsniveau, en het ontbreken van
  behandeling/uitvoering en volledige versiegeschiedenis.
- Dit is geen marktvalidatie. Het zegt niets over vraag, willingness-to-pay of
  retentie; die blijven bij de R1/R2-interviews in
  `docs/validation-plan-r1-r2.md`.

## Deelnemers

- 5–8 personen, 30–40 minuten, remote met schermdelen (opname alleen met
  toestemming) of aanwezig.
- Mix: minstens 2 die wekelijks met Tweede Kamer-data werken, minstens 2 die
  zelden zoeken. Als het lukt, 1–2 personen met minder zelfvertrouwen met
  data/techniek.
- Niet alleen eigen volgers. Neem 1–2 kritische of negatieve gevallen op: iemand
  die de officiële site alleen gebruikt of die sceptisch is.
- Niet pitchen tijdens de test. Geen account nodig; de site gebruikt geen
  tracking of advertenties.

## Uitnodiging en screening

Stuur een korte, persoonlijke uitnodiging; geen verkoop of pitch.

> Ik werk aan een publieke site over Tweede Kamer-moties (duiding.tech) en
> wil 5–8 mensen laten testen of de site duidelijk is. Dit is een
> gebruikerstest, geen verkoopgesprek: 30–40 minuten, online of in persoon.
> Ik neem alleen nota's (en eventueel een schermopname met jouw toestemming);
> je kunt op elk moment stoppen. Heb je zin? En als je niet veel Tweede
> Kamer-informatie volgt, dat is ook interessant om te weten.

Screening (3 vragen):

1. Hoe volg je Tweede Kamer-informatie? (nooit / af en toe / wekelijks /
   dagelijks; werk je ermee?)
2. Waar zoek je nu moties of stemmingen? (officiële site, app, nieuws,
   collega's, niets)
3. Hoe comfortabel ben je met het lezen van data of tabellen? (wel / beetje /
   minder)

Zoek een mix: mensen die wekelijks met de data werken en mensen die zelden;
neem één of twee kritische mensen mee. Vraag niet "zou je dit gebruiken?", maar
wat ze nu doen.

## Voor je begint

- Gebruik de live site nadat de fix voor `/actueel` is geactiveerd. Controleer
  vóór de sessie: `/overzicht` toont 250 items, `/actueel` heeft beide schakels,
  en een detailpagina met stemming (bijvoorbeeld `2026Z28567`) toont 17 fracties.
- Heel twee voorbeeldmoties: `2026Z28567` (met stemming) en `2026Z29096` (de
  nieuwste, zonder stemming). Kies ook een motie uit "laatst gewijzigd" zonder
  deelpagina (een van de 52). Op de live site is die fix nog niet op deze datum
  deployed; test dan eerst de lokale build of wacht op de deploy.
- Neem een notitiesheet en, met toestemming, een schermopname. Leg uit dat je
  niet wordt beoordeeld en dat ze uit kunnen staan.

## Opdrachten (think aloud)

Facilitator: "Denk hardop na wat je denkt en doet. Ik help niet voordat je
ongeveer twee minuten vastloopt; dan vraag ik wat je ziet."

1. `/` — "Wat kun je op deze site vinden? Kies één pagina die je zou openen en
   vertel waarom." (Begrip van het aanbod en de verwachtingen.)
2. `/overzicht` — "Vind motie `2026Z28567`. Wat is er bekend, wat zegt de
   stemming, en hoe ga je naar het Kamerstuk?" (Vinden, detail/dialog, stemming,
   bron.)
   - Succes: vindt het item, opent de detail of het dialog, ziet de 17 fracties
     of de tellingen, en gaat naar het TK-document.
3. `/overzicht` — "Filter op moties zonder stemming en zoek 'energie'. Hoeveel
   resultaten blijven over? Wat betekent 'geen stemming'?" (Filters en de
   valkuil dat geen stemming niet hetzelfde is als verworpen.)
   - Succes: filtert en zoekt, leest het aantal, en zegt dat geen stemming niet
     automatisch "verworpen" betekent.
4. `/actueel` — "Zet op 'laatst gewijzigd'. Vind een motie en open de details.
   Waarom zie je bij sommige moties geen 'Open detail'?" (Schakel en de
   detaillijn-scope.)
   - Succes: schakelt, vindt een motie, opent waar een deelpagina bestaat, en
     verklaart dat de deelpagines bij de gestarte set horen; anders gebruikt de
     bezoeker het Kamerstuk.
5. Sluiting — "Leg in je eigen woorden uit wat deze snapshot is en wat je niet
   kunt verwachten. Wat zou je als eerste willen dat deze site doet?" (Begrip van
   250/67.170, de datum, fractieniveau en het ontbreken van behandeling/uitvoering.)

- Loopt iemand vast: waar en hoe lang noteren, "wat zie je?" vragen en pas dan
  een hint geven. Noteer of de hint de opdracht als geholpen maakt.
- Geen correcties tijdens de opdracht; pas na afloop vraag.

## Vragen na afloop (5 minuten)

- Wat was duidelijk, wat was verwarrend?
- Wat verwachtte je dat er stond wat er niet stond?
- Zou je deze site gebruiken? Voor wat, en hoe vaak? (Ga uit gedrag, niet uit
  een leuke feedback.)
- Wat mis je?
- Hoe vertrouw je de data? Wat zou je nodig zien om te vertrouwen (bron, datum,
  stand, versie)?
- Zou je iemand aanraden? Waarom, of waarom niet?

## Meten

Per deelnemer en opdracht: success (volledig/gedeeltelijk/niet), tijd, fouten
of verwarringen, hint nodig ja/nee, begrip van de beperkingen (ja/gedeeltelijk/nee),
citaten.

| Deelnemer | Opdracht 2 | Opdracht 3 | Opdracht 4 | Scope begrepen | Totaal tijd | Notities |
|---|---|---|---|---|---|---|
| 1 |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |

Tel: hoeveel van de 5–8 de kernopdracht 2 en 4 zonder hint volledig af; hoeveel
de scope kunnen uitleggen; waar blijven verwarringen.

Vooraf afgesproken grens: als minder dan 4 van 6 de kernopdracht ongezien
volledig afmaakt of minder dan 4 de scope begrijpen, eerst fixen voordat er
nieuwe features gebouwd worden. Pas deze grens voor je begint aan en schrijf de
keuze op.

## Analyse

- Maak een tabel per deelnemer; zoek patronen, niet uitschieters.
- Onderscheid gebruikelijkheid, begrip, vertrouwen en traagheid/fouten.
- Classificeer bevindingen als blokerend, verwarrend, cosmetisch of gewenst.
- Beslis: fix nu en test opnieuw met 2 personen, of accepteer met een
  beperking. Geen nieuwe features vooraf tenzij de test een concreet probleem
  laat zien.
- Rapport in één pagina: de cijfers, 3 citaten, de top-3 fixes en de volgende
  stap. Anonymiseer; geen quotes zonder toestemming.

## Wat dit niet bewijst

Geen vraagvalidatie, willingness-to-pay, retentie of schaal. Het testet
usability en begrip van de huidige site. De marktvalidatie staat in
`docs/validation-plan-r1-r2.md`.

## Praktisch

- 30–40 minuten per sessie; twee facilitators als mogelijk (een doet, één
  notatie).
- Pilot met één persoon en veeg de opdrachten op.
- Bewaar opname en notes beveiligd; leg een bewaartermijn vast; deel alleen
  samenvattingen.
- Log datum, browser/device en of de deploy met de fix live was.