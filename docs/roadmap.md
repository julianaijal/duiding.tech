# Roadmap duiding.tech

Doel: betrouwbare publieke tools over politieke en maatschappelijke onderwerpen, beginnend met Tweede Kamer moties.

Huidige fase: 1 — MVP politiek (in uitvoering). Het fundament is grotendeels klaar; de MVP heeft een werkende datapagina maar is nog geen product.

## Huidige status — 22 december 2026

Wat er live staat:

- Cloudflare Pages-project `politiek-duiding`; de canonical live-URL is
  `https://politiek.duiding.tech` (HTTP 200). `politiek-duiding.pages.dev`
  redirect met 301 naar het custom domein, inclusief pad en querystring.
- `/` legt uit welke pagina's er zijn.
- `/overzicht/` toont 250 recente moties uit een snapshot van 18 december 2026 om 11:37, met zoeken, filters op afgedaan/kabinetappreciatie/stemming, stemmingensummen per stemmingbesluit en een link naar het TK-document.
- `/actueel/` heeft twee lijsten van 250 moties: de meest gestarte en de
  laatste gewijzigde. De 250 deelpagines horen bij de gestarte set; moties
  buiten die set krijgen geen detaillink en gaan via het Kamerstuk naar de bron.
- `/privacy/` legt uit dat de site geen accounts, tracking of advertenties gebruikt; Cloudflare kan technische security-logs/cookies hebben.
- Detailpagina's laten per directe stemming zien welke fractie voor, tegen of niet deelnam; de uitslag is fractie-niveau, niet persoonsniveau.
- Bron: Tweede Kamer ODATA. De bron bevat 67170 moties; deze pagina toont de 250 meest recente. Behandeling, uitvoering en volledige versiegeschiedenis staan niet in deze snapshot.

Wat op deze datum gecheckt is:

- `npm run build` slaat aan (Astro 7.5.2, Node 22.24.0).
- `check:data`: 250 items, 227 met één directe stemmingbesluit en 23 zonder; per besluit 17 fracties, 150 zetels en consistente voor/tegen/niet-deelgenomen-tellingen; 67170 moties staan in de bron. Het manifest `recent-moties.manifest.json` wordt op sha256 tegen de snapshot gecontroleerd.
- `check:ui`: zoeken, filters, reset, stemmingfilter en stemmingdialog werken; de focus komt na het sluiten terug op de knop.
- `check:links`: 256 interne en 303 externe links; 254 self-references op het eigen domein worden geïgnoreerd. 429/5xx wordt geretried, blijvende 429/403/5xx is een waarschuwing en een echte 4xx/5xx blijft een failure.
- `check:a11y` (axe): 0 violations en 0 incomplete op `/`, `/actueel`, `/overzicht`, `/privacy` en twee detailpaginas (met en zonder stemming).
- `check:web-vitals`: 5 pagina's in echte Chrome, met LCP/FCP/CLS/TTFB en INP waar beschikbaar; drempels LCP 2500 ms, FCP 1800 ms, CLS 0,1, TTFB 800 ms en INP 500 ms.
- `check:docs`: 6/6 passend, inclusief 250 detailpaginas met BreadcrumbList + CreativeWork en de home met WebSite/Organization.
- Fase 1 OData live-poll: `npm run test:odata-live` groen (6 tests); live
  poll 250 items -> 472 entiteiten, tweede run 0/0/472, watermark
  2026-12-22T10:10+01:00. Nog geen Cloudflare/worker/queue/publicatie.

Wat nog niet klaar is:

- Live: de fixes voor de 52 ontbrekende detaillinks op /actueel/ en de
  18-decemberdata zijn gemerged (commit b6455cf) en live. `npm run check:deploy`
  is groen: 16 checks, 0 waarschuwingen, 0 problemen, inclusief 250 unieke
  detaillinks op /overzicht/ en /actueel/. De deploy zelf blijft een
  menselijke handeling; de volgende deploy gaat opnieuw via check:deploy.
- Deploy-review: `npm run check:deploy` na elke deploy vergelijkt live met de
  build, controleert detaillinks, sitemap, redirects en headers en noteert het
  rollbackpad. De deploy zelf blijft menselijk.
- Data-refresh werkt tot PR-creation: `data:fetch` -> `update:data-counts` -> `check:data` -> build -> `check:docs` -> PR. Merge blijft menselijk. De repo moet Actions PR-creation toestaan of een `DATA_REFRESH_TOKEN` hebben. Anders blijft de branch `data/latest` zichtbaar maar wordt er geen PR gemaakt.
- SyncFeed-prototype: `fetch-syncfeed.mjs` is dry-run met checkpoint en resume; `sync-feed-db.mjs` is een lokale SQLite-spiegel met seed, idempotentie en transactie. `npm run test:syncfeed` is groen (12 tests) voor nieuwe entries, herrun, verwijderde placeholders, nieuwe GUIDs, de 250-grens met en zonder `next`, resume zonder `next`, een falende halve feed, 429 (transient en persistent), timeout en malformed XML. Live check: de feed eindigt rond 2021/2022 (standaard 2021-03-04, `category=Zaak` 2022-02-16), niet op 2026. Geen publicatie/monitoring. OData is nodig voor de recente bootstrap en is voor 2026 de incrementale route; daarna eerst idempotent merge.
- Route-fase 2 (Cloudflare Worker/queue/D1, publicatie, monitoring) is in voorbereiding. De gebruiker maakt nu twee scoped API-tokens en voegt ze als GitHub Secrets toe. De lokale OData-polling prototype staat er (route-fase 1, 22-12-2026): `npm run test:odata-live` groen (6 tests), live 250 items/472 entiteiten, herrun 0/0/472. Zie `docs/near-real-time-ingestion.md`.
- Geen Pagefind-zoekindex, geen accounts/alerts; de privacy-/cookie-pagina staat er, maar heeft nog geen juridische review.
- Geen LLM-review via API of auto-PR/auto-merge; alleen deterministische checks en read-only comments. De swarmdocumentatie staat in `docs/agent-swarm.md`.
- Geen gebruikersonderzoek. De marktanalyse is desk-based; dat is geen validatie van vraag of willingness to pay.

## Fase 0 — Fundament (grotendeels klaar)

Klaar:

- Repo-structuur met `apps/`, `packages/` en `docs/`, plus ADR's en architectuurdocs.
- Astro-app in `apps/politiek`, statische build en Cloudflare Pages-deployment.
- Build, datacheck, UI-check, linkcheck en axe in het werkproces.
- Security headers in `public/_headers`; CSP staat nog in report-only modus.

Nog:

- Custom domein en HTTPS voor `politiek.duiding.tech` zijn actief; de Pages-URL
  is een 301-alias. De DNS zit nu bij Cloudflare; Transip-register blijft
  de registrar.

Succes: het subdomein werkt op het eigen domein, een nieuwe build deployt via CI en een deploy-review kan de live versie met de build vergelijken.

## Fase 1 — MVP politiek (in uitvoering)

Kern: een bezoeker moet een motie vinden, zien wat er bekend is en naar de officiële bron gaan. Geen accounts, alerts of full-text in deze fase.

Nu:

- 250-item snapshot met motie-nummer, datum, vergaderjaar, documentnummer, status, afgedaan-vlag, kabinetappreciatie en eventuele stemmingen.
- Lijst met zoeken en filters; sober "niet beschikbaar" in plaats van aannemen dat iets niet gebeurde.
- Dialog met de velden en stemmingensummen; directe link naar het TK-document.
- Detailpagina voor elke motie op `/moties/[nummer]/`, met de volledige velden, het document en per stemming de fractie-uitslag; vanaf `/actueel` en `/overzicht` zijn die pagina's bereikbaar.
- Duidelijke bron- en scope-bijschrift: snapshotdatum, 250 van 67170, wat er niet in zit.

### Partijuitslag

De fetcher haalt nu de directe `Besluit`/`Stemming`-records per motie, niet de stemmingen van het hele agendapunt. Daardoor zijn er 227 moties met één direct stemmingbesluit en 23 zonder. Elk besluit heeft 17 fractieregels en 150 zetels; de tellingen voor/tegen/niet deelgenomen kloppen. Dat zijn 3859 fractieregels in totaal. De exacte tellingen staan in `recent-moties.manifest.json` met een sha256 van de snapshot; een dagelijkse refresh mag daaraf afwijken, maar dan moet het manifest en de check mee veranderen.

Deze stemmen zijn allemaal hand opsteken. Daarom is de uitslag per fractie bekend, maar niet per lid. Per-liddata bestaat alleen voor hoofdelijke stemmingen; die horen bij wetten en amendementen, niet bij deze moties. De UI zegt dat expliciet en toont geen logo's of individuele leden.

Nog niet: partijlogo's. Die zijn merken en hebben een eigen licentie-/toestemmingsspoor. Start daarna met tekst plus kleur of een kleine, toegestane logo-map; test eerst of de fractie-uitslag meer waard is dan de totalen.

Nog:

- Dagelijkse refresh-PR: `data:fetch` -> `update:data-counts` -> `check:data` -> build -> `check:docs` -> PR. Merge blijft menselijk; data-only wijzigingen mogen automatisch deployen na de deterministische checks (gebruiker, 22-12-2026). Code/feature wijzigingen blijven menselijk. Geen auto-merge van code.
- SyncFeed-prototype: read-only `check:syncfeed` voor categorieën/skiptokens; daarna checkpoint/client en idempotent merge. Bepaal eerst het doel: metadata/stemmingen binnen 5 minuten, documenten/OCR binnen uren-dagen.
- OData live-poll prototype (fase 1): `scripts/odata-live-poll.mjs` + `npm run test:odata-live` (6 tests) staan er; live 250 items/472 entiteiten, herrun 0/0/472. Cloudflare Workers is gekozen; data-only deploy na checks is toegestaan. Route A: de gebruiker maakt twee scoped tokens en zet ze in GitHub Secrets; ik schrijf de workflow en test. Nog: worker/queue, D1/R2, publicatie en monitoring. Zie `docs/near-real-time-ingestion.md`.
- Agentdocumentatie: `AGENTS.md`, `docs/agent-swarm.md`, `check:docs`, `docs/status.json`/`.md` en read-only workflows staan er; LLM-review, auto-PR en continue alerting blijven open.
- Pagefind-zoekindex; daarna juridische review van de privacy-/cookie-pagina, analytics en cookie-context. Sitemap/robots, structured data en de web-vitals-smoke staan er.
- Usability-test met 5–8 mensen op `/`, `/overzicht` en `/actueel` voordat nieuwe features worden gebouwd.
- Daarna, als de tests het rechtvaardigen: alerts als concierge/digest, niet als directe productbeslissing.

Succes: een bezoeker vindt een motie, ziet datum, bron en status, en kan naar de officiële bron. De data staat met datum en bron en de beperkingen zijn zichtbaar.

Let op: de TK-odata levert metadata en bestanden, geen full-text zoeken; 250 records per request; geen Eerste Kamer. Voor deze snapshot zijn alle stemmen hand opsteken: per fractie bekend, per lid niet. Per-liddata bestaat alleen voor hoofdelijke stemmingen, niet voor deze moties. Een "geen stemming gevonden" is niet hetzelfde als "verworpen".

### Nieuwe entries bijna zo snel als de API

Dit is een aparte, gefaseerde route onder de MVP, niet een belofte van realtime:

- OData is de incrementale route voor 2026: `$filter=Soort eq 'Motie'`, `$orderby=GewijzigdOp desc` en `$top=250`. SyncFeed 2.0 is historisch de Atom-feed met `<link rel="next">`/`<link rel="resume">`, maar die stopt rond 2021/2022; voor 2026 is hij niet bruikbaar.
- Begin met een OData-bootstrap; daarna is OData-polling met een watermark of top-250-diff de incrementale route. SyncFeed pas als er een actuele feedpositie is gevonden, zodat er geen gat ontstaat tussen snapshot en feed.
- Verwerk idempotent op entiteit + GUID/versie + `tk:bijgewerkt`. Sla raw XML op vóór de write; werk de checkpoint pas vooruit als de write gelukt is. Verwijderde entiteiten blijven als placeholder staan en moeten expliciet als verwijderd worden gemeld.
- Download `enclosure`-bestanden apart en trek tekst eruit pas daarna. Metadata publicatie vooraf; documentextractie/OCR later en label dat verschil.
- Poll 1–5 minuten (tkconv doet 60 seconden), maar er is geen SLA. Reken op minuten end-to-end, niet op seconden. Gebruik een altijd-aan worker of queue; Cloudflare Pages is geen goede plek voor zware ingestie.
- Meet de pipelineheartbeat (`nu - laatste succes`) en de bronlag (`nu - max(updated)`), entries per run, 429/403/5xx, download-/OCR-fouten en herhaalbaarheid. Waarschuw bij dood heartbeat/regressie of twee opeenvolgende falen; een lange bronlag in een rustige periode is geen probleem. De fase-1-poll gebruikt `pollAgeSeconds`, `lagSeconds`, `lagWarning` en `stale`.
- Start met `Zaak`/moties en besluiten. Documenten en stemmingen komen later; eerst metadata, dan links, dan tekst.
- Lees het volledige onderzoek in `docs/near-real-time-ingestion.md`, inclusief precedents (OpenTK/tkconv, nl-parliament-warehouse, tweedekamer-monitor) en testgevallen.

Succes voor deze onderfase: de fase-1-poll verwerkt een nieuwe motie idempotent, zet de checkpoint pas na een geslaagde write en verliest niets bij een herrun of crash. De eind-tot-eind-latentie naar de site is nog niet gemeten en wordt pas beloofd na route-fase 2 en een pilot; daarna mag een nieuwe motie die in de TK-bron verschijnt binnen de afgesproken minuten zonder handmatige stap zichtbaar zijn.

### Status, uitvoering en kosten (22 december 2026)

#### Route-fase 1 — af (lokaal prototype)
- `scripts/odata-live-poll.mjs` en `npm run test:odata-live` (6 tests) staan er. Live: 250 items -> 472 entiteiten; eerste run 472 insert/0/0; tweede run 0/0/472; watermark `2026-12-22T10:10:07.207+01:00`.
- Bewezen: idempotent, checkpoint na geslaagde write, oudere versie niet overschreven, `afgedaan` soft-delete met actieve stemmingen, lag en heartbeat gescheiden, stale heartbeat.
- Nog niet: geen Cloudflare/worker/queue/D1, geen publicatie, geen eind-tot-eind-latentie naar de site. Beperkingen: geen harde verwijderingsplaceholders, top-250-grens, volledige fetch ~30s, geen lock.

#### Route-fase 2 — gepland (Cloudflare/pilot)
- Cloudflare Workers/Queues + D1 (R2 optioneel voor ruwe data); GitHub Actions voor build/deploy.
- Flow: Cron/worker elke 1–5 min → OData top 250 → idempotent naar D1 → checksum/watermark vergelijken. Alleen bij wijziging: build en data-only deploy naar Pages; geen build als niets verandert. Daarna `check:deploy` en het rollbackpad.
- Monitoring: heartbeat, lag, entries per run, 429/403/5xx, falende runs. Alerts bij dood heartbeat/regressie of twee fouten. Wie alerts krijgt, is nog open.
- Pilot eerst op een preview of parallelle naam, 1 week plus meetperiode; daarna `/actueel/` schakelen naar bijna-realtime metadata. De dagelijkse snapshot blijft fallback.
- Planning: route-fase 2 1–2 weken, pilot 1 week plus meetperiode, publiek schakelen daarna; ongeveer 3–4 weken vanaf start, als de toegang en beslissingen klaar zijn. Dat is een planning, geen garantie. Scope: metadata eerst; documenten/OCR later.
- Succes: een nieuwe motie zichtbaar zonder handmatige stap binnen de afgesproken minuten, herrun/crash verliest niets, monitoring/rollback werken en de kosten blijven binnen de gratis limieten.

#### Toegang — route A (22-12-2026)
- De gebruiker maakt twee scoped Cloudflare API-tokens: `duiding-politiek-ingest` (Workers Scripts, Queues, D1 en eventueel R2: Edit; Account Settings: Read) en `duiding-politiek-pages` (Pages: Edit), 90 dagen, account `5aef37b3d97ead7e2b2449f53faa7afc`.
- Die voegt ze toe als GitHub repository secrets: `CLOUDFLARE_INGEST_TOKEN`, `CLOUDFLARE_DEPLOY_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Tokenwaarden staan niet in chat, repo of docs; de workflow gebruikt de secrets.
- De bestaande Cloudflare MCP ziet het account, maar Queues/D1 geven 403; schrijfwerk gaat via de GitHub workflow. De MCP blijft eventueel leesbaar.
- Als een token lekt: direct verwijderen in Cloudflare en een nieuw maken. Geen Global API Key.
- De gebruiker voert nu dit stapje uit; daarna schrijf ik de workflow/Worker-code en doe ik een kleine test.

#### Kosten (prijzen gecontroleerd 22-12-2026)
- In principe €0 op het gratis plan: Workers Free 100k requests/dag en 10 ms CPU; D1 Free 5M rows gelezen/100k rows geschreven per dag en 5 GB; Queues Free 10k operations/dag; Pages Free 500 builds per maand en gratis statisch verkeer; GitHub Free privé 2.000 Linux-minuten per maand (dan $0,006/min). Domein/OData/tokens: geen nieuwe kosten.
- Alleen bij overschrijding: Workers Paid $5 per maand (als 10 ms CPU te weinig is), D1 $1 per miljoen rows geschreven boven 100k per dag, Queues $0,40 per miljoen operations boven gratis, GitHub $0,006 per minuut boven 2.000. Daarom: alleen bij data-wijziging bouwen/deployen, niet elke 5 minuten; monitoring van gebruik.
- De limieten zijn gedeeld met het bestaande account en eventuele andere privé-repos; check het gebruik. Documenten/OCR/e-mail komen later en kunnen kosten; die zitten niet in deze pilot.

#### Besluiten
- Bron: OData incrementeel; SyncFeed historisch/2021-2022.
- Cloudflare Workers/Queues + D1 (R2 optioneel); GitHub Actions voor build/deploy.
- Data-only deploy na deterministische checks; code/feature wijzigingen blijven menselijk; geen auto-merge.
- Metadata eerst; documenten/OCR later.
- Route A met scoped tokens/secrets; geen tokenwaarden in chat.
- Monitoring: heartbeat versus bronlag; stale bij dood heartbeat/regressie.

#### Risico's
- 10 ms CPU gratis kan tekort schieten → $5/maand Workers Paid of ontwerpen/opsplitsen.
- D1 100k writes per dag: alleen wijzigingen schrijven.
- Pages 500 builds per maand en GitHub 2.000 minuten: deploy op wijziging; een drukke Kamerdag kan het plafond nadren.
- Top-250-grens: oudere wijzigingen kunnen later worden opgepakt; datum-delta/reconciliatie toevoegen.
- Geen harde verwijderingen; `afgedaan` is een vlag; reconciliatie/alternatieve bron nodig.
- Geen lock in het prototype; productie via queue/worker serialiseren.
- Bron geen SLA; retry/backoff, 429/timeout en monitoring.
- Secrets: scoped, 90 dagen, nooit in chat/repo; revocatie bij lek.

#### Volgende acties
1. Gebruiker: twee tokens maken, drie GitHub Secrets toevoegen en "tokens klaar" zeggen (zonder waarden).
2. Ik: route-fase-2 Worker/queue/D1-schema en GitHub Actions workflow (ingest, change-detection, build/deploy alleen bij wijziging, monitoring) als PR.
3. Test: kleine run, rechten/403, kosten/gebruik; preview/parallelle deploy; `check:deploy`; rollback.
4. Pilot: 1 week plus meetperiode; vergelijken met de dagelijkse snapshot; daarna beslissen over live schakelen.
5. Usability/validation: de bestaande tests doorlopen; publicatie pas als dat de afspraak is.

## Fase 2 — Diepere laag (na de MVP)

- Tijdlijn per motie waar de data dat ondersteunt: ingediend, amendement, debat, stemming, eventueel volgbevel.
- Versies en amendementen, plus wat aangenomen/verworpen is, met bron.
- Full-text zoeken in documenten en verslagen (OCR waar nodig), met snippets.
- Succes: de gebruiker ziet wat er is gebeurd, niet alleen "ingediend".

Deze fase hangt af van betrouwbare versie- en besluitdata. Die zijn in de API niet altijd eenduidig; eerst de datakwaliteit en de semantiek van "afgedaan" en "vergissing" uitzoeken.

## Fase 3 — Alerts (na validatie)

- Abonneren op curated topics of gebruikerszoekopdrachten; digest dagelijks of wekelijks.
- E-mail via een transactional provider; aanmelden en uitchecken via een edge-function; abonnees in een kleine database.
- Privacy: toestemming, doel, bewaartermijn en eenvoudige uitcheck; geen meer data dan nodig.
- Succes: gebruikers krijgen updates zonder account; uitchecken werkt direct.
- Start pas na R1/R2 en een kleine concierge-pilot. Meet activation, retentie, false alarms en uitchecken; een firehose van alle moties is niet bruikbaar.

## Fase 4 — Uitbreiding

- Tweede onderwerp met eigen bronnen; hergebruik van design en, waar zinvol, datapackages.
- Eventueel eigen merk of domein als het publiek daar om vraagt.
- Succes: tweede app zelfstandig, met eigen bronnen en onderhoud.

## Volgende stappen (voorlopige volgorde)

1. **SyncFeed-pilot.** De client, checkpoint en logging bestaan; `npm run test:syncfeed` is groen (12 tests). Live check toont een feed die rond 2021/2022 eindigt, dus geen "nieuwe wijzigingen" voor 2026; OData is daarentegen actueel (laatste Motie `2026Z27442`, 2026-12-18T09:37). Monitoring is geimplementeerd: een dagelijkse GitHub-Actions-run bootstrapt/mergt/sync en `check:odata-sync` controleert versheid, counts, checksum en database; het manifest en de database worden als artifact geuploaded. De publicatie van "nieuwe moties" is geimplementeerd: `/actueel/` heeft een schakel naar de 250 meest gewijzigde moties (datum, bron, laatste extract), en de dagelijkse refresh haalt en controleert beide snapshots. Nog alleen de usability tests; categorieën/filters op de SyncFeed-feed zijn gecheckt en eindigen rond 2021/2022. Test nog een feed met exact 250 en zonder `next`, een `resume` zonder `next`, en een feed die halverwege faalt — die tests staan nu erbij (12/12).
1b. **OData live-poll prototype (fase 1).** `scripts/odata-live-poll.mjs` en `npm run test:odata-live` (6 tests) staan er; live 250/472, herrun 0/0/472, watermark 2026-12-22T10:10+01:00. Nog: Cloudflare Worker/queue, D1/R2, publicatie en monitoring. De gebruiker heeft Cloudflare Workers gekozen en data-only deploy na checks toegestaan.
2. **Gebruikerstesten.** De zelf-test/pilot (n=1, niet
   representatief) is gedaan en vier copy/UX-fixes zijn gefixt. Die fixes
   zijn gemerged en live (commit b6455cf); `check:deploy` is groen. Nu de
   2-personen retest volgens `docs/usability-retest-2.md`, daarna 5–8 mensen
   testen `/`, `/overzicht` en `/actueel` met een echte opdracht: vind een
   motie, open details, ga naar de TK-bron. Het protocol staat in
   `docs/usability-test.md`, de uitkomsten in `docs/usability-results-self.md`.
   Meet of ze de beperkingen begrijpen. Geen nieuwe features vooraf.
3. **Data.** De dagelijkse refresh-PR werkt; houd `check:data` en `check:docs` groen, lees de samenvatting en merg bewust. Voeg daarna eventueel een aparte bron-versie-check toe als de refresh vaak draaien.
4. **Verdieping.** Pagefind en de juridische/privacy-pagina's; sitemap/robots en structured data staan er. De detailpagina's bestaan nu; test ze met gebruikers en vereenvoudig eventueel de modal. Dit pas na de usability-test, tenzij de test een concreet probleem laat zien.
5. **Domein en monitoring.** Het custom domein `politiek.duiding.tech` is actief
   en `politiek-duiding.pages.dev` redirect 301 naar het. Voer na elke deploy
   `npm run check:deploy` uit en controleer het rollbackpad. Dit blijft
   menselijk goedgekeurd.
6. **Validatie.** Start R1-interviews volgens `docs/validation-plan-r1-r2.md` zodra er gerecruteerd kan worden. Mix organisaties en inclusief 2–4 negatieve/non-adopter gevallen; niet alleen eigen volgers.
7. **Alerts.** Eerst een concierge-pilot of digest voor een klein groepje, met afgesproken criteria voor doorgaan/stoppen. Pas daarna een productbeslissing.

## Openstaande beslissingen

- Wie recruitt interviewees en betaalt ze? (jij, ik of een budget)
- Analytics: geen, privacy-vriendelijk, of GA4/GTM met consent?
- De GitHub-workflow voert de Cloudflare-deploy uit; de gebruiker voegt de scoped tokens als Secrets toe. Transip-DNS alleen als nodig; wie voert dat uit?
- Wie houdt kosten/gebruik en alerts in de gaten, en wie beslist bij overschrijding of een falende run?
- Wanneer start je echte interviews, en met welke 5–8 organisaties?
- Cloudflare Workers/Queues is gekozen (22-12-2026); database D1 (R2 optioneel), de alertroute/eigenaar, de preview-hostname en de deploystrategie zijn nog open. Route A met scoped tokens/secrets is afgesproken.
- Eerste Kamer, full-text of lifecycle later of nu? Aanbevolen: eerst MVP en validatie, dan deze vragen.

## Wat deze roadmap niet bewijst

Dit is een bouw- en validatieplan, geen marktvalidatie. Er zijn nog geen gebruikers geïnterviewd, er is geen betaalde piloot en er zijn geen retention- of conversiecijfers. De 250 moties zijn een snapshot, niet een volledig dossiersysteem. De SyncFeed-pilot is een ontwerp en testplan; de OData fase-1-poll is een lokale prototype zonder gemeten eind-tot-eind-latentie naar de site. Route-fase 2 is nog een plan: de Cloudflare-worker/queue/D1, publicatie en monitoring zijn niet geïmplementeerd. De kosteninschatting is gebaseerd op gepubliceerde prijzen op 22-12-2026; werkelijk gebruik en facturering kunnen afwijken.