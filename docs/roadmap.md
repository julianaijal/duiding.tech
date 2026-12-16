# Roadmap duiding.tech

Doel: betrouwbare publieke tools over politieke en maatschappelijke onderwerpen, beginnend met Tweede Kamer moties.

Huidige fase: 0 — fundament.

## Fase 0 — Fundament (nu)

- ADR's en docs opstellen (dit repository).
- Repo-structuur: `apps/`, `packages/`, `docs/`.
- Cloudflare: apex en eerste app; DNS voor het subdomein; HTTPS.
- Keuzes vastleggen: statisch-first, data in repo/database, zoekindex.
- Succes: de eerste app bouwt en deployt via CI; het subdomein werkt.

## Fase 1 — MVP politiek

- Inhoud: Tweede Kamer data via OData v5/SyncFeed; normaliseren naar een intern model; documenten en verslagen downloaden waar nodig.
- Frontend: lijst met zoeken en filteren (datum, indieners/partij, type, status), detailpagina met tekst/PDF, bronlink, "laatst bijgewerkt", en duidelijke beperkingen.
- Statisch uitgepakt, zoekindex bij de build (begin Pagefind), toegankelijk en mobiel.
- Laat: accounts, e-mailalerts, tijdlijn en vergelijken (Fase 2/3).
- Succes: een bezoeker vindt een motie en kan naar de officiële bron; data staat met datum en bron.
- Let op: de TK API levert metadata en bestanden, geen full-text zoeken; 250 records per request; geen Eerste Kamer; stemgegevens op persoonsniveau zijn beperkt.

## Fase 2 — Diepere laag

- Tijdlijn per motie waar de data dat ondersteunt (ingediend, amendement, debat, stemming, eventueel volgbevel).
- Versies en amendementen, plus wat aangenomen/verworpen is, met bron.
- Full-text zoeken in documenten en verslagen (OCR waar nodig), met snippets.
- Succes: de gebruiker ziet wat er is gebeurd, niet alleen "ingediend".

## Fase 3 — Alerts

- Abonneren op curated topics of gebruikerszoekopdrachten; digest dagelijks of wekelijks.
- E-mail via een transactional provider; aanmelden en uitchecken via een edge-function; abonnees in een kleine database.
- Privacy: toestemming, doel, bewaartermijn en eenvoudige uitcheck; geen meer data dan nodig.
- Succes: gebruikers krijgen updates zonder account; uitchecken werkt direct.

## Fase 4 — Uitbreiding

- Tweede onderwerp met eigen bronnen; hergebruik van design en, waar zinvol, datapackages.
- Eventueel eigen merk of domein als het publiek daar om vraagt.
- Succes: tweede app zelfstandig, met eigen bronnen en onderhoud.

## Openstaand

- Welke andere onderwerpen en doelgroepen?
- Taal: alleen Nederlands of ook Engels, met de Nederlandse original als autoriteit?
- Wie beheert topics en terminologie?
- Licenties voor code en content; e-mailprovider en Cloudflare-plan.
- Hoeveel gewicht aan uitkomsten en follow-up versus alleen "wat is ingediend"?
