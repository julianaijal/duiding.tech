# Hertest met 2 personen — na de copy/UX-fixes

Doel: toetsen of de gevonden en gefixeerde punten nu begrijpelijk zijn, vóór de
grote groep van 5–8. Dit is nog steeds een kleine test (n=2), geen
representatieve validatie; het is een beslismoment: doorgaan of bijstellen.

Wanneer: na deploy van de latest main op productie. Gebruik de live site;
test niet op de oude versie. Log de URL en de deployment/commit.

Geregistreerd: de fixes zijn live op commit b6455cf (22 december 2026);
`npm run check:deploy` is groen (16 ok, 0 waarschuwingen, 0 problemen). De
sessie kan starten.

## Technische live-check (22 december 2026)

Vooraf gezegd: een automatische browsercheck op de live site heeft de
kernopdrachten uit dit protocol nagelopen. 12 van 12 checks groen: zoeken op
2026Z28567, dialoog met 17 fracties en 77/73/0, link naar de detailpagina,
uitleg bij “afgedaan”, de rij 2026Z26856 met “Geen deelpagina” zonder
detaillink, en filter “zonder stemming” + “energie” (31 van 250).

Dit is geen gebruikersonderzoek en geen vervanging van de 2-personen retest:
het vangt deploy- en JS-fouten af, niet begrip of voorkeur.

Wie: 2 personen, bij voorkeur één die wekelijks met Tweede Kamer-data werkt en
een die dat zeldzaam doet. Geen twee power users. 20–30 minuten per persoon,
online met screen sharing (opname alleen met toestemming) of aanwezig.

## Vóór de sessie

- De fix moet live zijn; controleer met `npm run check:deploy` (moet groen zijn).
- Heel twee moties klaar: `2026Z28567` (met stemming) en `2026Z29096` (nieuwste).
- Een motie uit “laatst gewijzigd” zonder deelpagina kiezen, bijvoorbeeld
  `2026Z26856` (toont “Geen deelpagina” en “Bekijk Kamerstuk”).
- Notitiesheet en, met toestemming, schermopname. Leg uit dat je niet wordt
  beoordeeld en dat ze kunnen stoppen.

## Opdrachten (denk hardop)

Facilitator: “Denk hardop na wat je ziet en doet. Ik help niet voordat je
ongeveer twee minuten vastloopt; dan vraag ik wat je ziet.”

1. Thuis — “Wat kun je op deze site vinden? Kies één pagina die je zou openen
   en vertel waarom.” Kijk of de twee `/actueel`-lijsten en de datums kloppen
   met wat ze zeggen.
2. `/overzicht` — “Vind motie 2026Z28567. Wat zegt de stemming, en hoe kom je
   bij de 17 fracties en het TK-document?” Succes: vindt het item, opent de
   dialog, leest 77/73/0 (of de telling), gebruikt “Naar de detailpagina” (of
   sluit en gebruikt “Detailpagina”), opent het TK-document, en op de
   detailpagina begrijpt “afgedaan” als een vlag, niet als “aangenomen”.
3. `/overzicht` — “Filter op moties zonder stemming en zoek ‘energie’. Hoeveel
   blijven over? Wat betekent ‘geen stemming’?” Succes: filtert en zoekt,
   leest het aantal, en zegt dat geen stemming niet “verworpen” betekent.
4. `/actueel` — “Zet op ‘laatst gewijzigd’. Vind een motie met en een zonder
   ‘Open detail’. Waarom missen sommigen de link?” Succes: schakelt, vindt
   beide, en verklaart dat de 250 deelpagines bij de gestarte set horen; voor
   de andere moties gebruikt men het Kamerstuk.
5. Sluiting — “Leg in je eigen woorden uit wat deze snapshot is en wat je niet
   kunt verwachten.” Succes: noemt 250 van 67.170, de datum, fractieniveau
   (niet persoonsniveau) en het ontbreken van behandeling/uitvoering.

- Loopt iemand vast: waar/hoe lang noteren, “wat zie je?”, pas dan één hint.
  Noteer of de hint de opdracht als geholpen maakt.
- Geen correcties tijdens de opdracht; pas na afloop vragen.

## Vooraf afgesproken grens

Beide personen moeten:

- opdracht 2 en 4 ongezien of met één hint voltooien;
- “afgedaan” als vlag begrijpen, niet als “aangenomen/verworpen”;
- “geen stemming” niet als “verworpen” zien;
- de `/actueel`-notice begrijpen of, bij een neutrale vraag, uitleggen waarom
  sommige moties geen “Open detail” hebben.

Als één persoon hier struikelt: de specifieke copy/positie fixen en met dezelfde
2 opnieuw testen, vóór de grote groep. Niet doorgaan naar 5–8 met een bekende
misverstand.

## Vragen na afloop

- Wat was duidelijk, wat verwarrend?
- Wat verwachtte je dat er stond wat er niet stond?
- Hoe vertrouw je de data? Wat mis je?
- Zou je gebruiken? Voor wat, en hoe vaak? (Ga uit gedrag, niet uit beleefdheid.)
- Zou je iemand aanraden? Waarom/waarom niet?

## Resultsheet

| Deelnemer | Opdracht 1 | 2 | 3 | 4 | 5 | Hints | Notities/citaten |
|---|---|---|---|---|---|---|---|
| P1 |  |  |  |  |  |  |  |
| P2 |  |  |  |  |  |  |  |

Tel: ongezien volledig / met hint / niet; hoeveel begrijpen “afgedaan” en
“geen stemming”; de `/actueel`-notice gevonden of alleen na prompt.

## Beslissing

- Groen: beide personen halen de grens → door naar 5–8 mensen
  (`docs/usability-test.md`).
- Oranje: één struikelbaar punt → fix, hertest met dezelfde 2, daarna grote
  groep.
- Rood: meerdere personen begrijpen de scope niet → eerst de informatie/architectuur
  aanpassen; geen nieuwe features.

## Wat dit niet bewijst

Geen vraag, willingness-to-pay, retentie of schaal. n=2 is een beslismoment
voor de volgende stap, niet het eindbewijs.