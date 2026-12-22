# Nieuwe entries bijna zo snel als de API

Status: fase 1 — lokale OData-polling prototype, 22 december 2026. Nog geen productieimplementatie, geen Cloudflare-deploy en geen publicatie. De SyncFeed-prototype uit 17 december is historisch; voor 2026 is OData de incrementale bron die we hebben getest.
Doel: nieuwe Tweede Kamer moties, stemmingen en documenten zo snel mogelijk
na de officiële bron, zonder te doen alsof de API realtime is.

## Wat de bron doet en niet doet

- SyncFeed 2.0 is een Atom/XML-feed met wijzigingen over tijd:
  `https://gegevensmagazijn.tweedekamer.nl/SyncFeed/2.0/Feed`.
- Per entiteitsoort kan een feed worden gevraagd met `category=<entiteitsoort>`.
  Er zijn ook `skiptoken=<aantal>` en `content=internal|external`.
- Maximaal 250 entiteiten per feedpagina. Volg `<link rel="next">` naar de
  volgende pagina. Als een query met `skiptoken` leeg is, geeft
  `<link rel="resume">` de huidige feedpagina terug.
- Elk entry heeft een `<id>`, een `<updated>` (wanneer de entiteit zichtbaar is
  geworden in het Gegevensmagazijn) en een `<category>`. De GUID van de entiteit
  is per versie anders. `tk:bijgewerkt` is de wijziging in het bronsysteem;
  `Verwijderd` geeft een placeholder voor een verwijderde entiteit.
- Een `<link rel="enclosure">` verwijst naar het bestand (bijvoorbeeld een PDF).
  Dat moet apart worden gedownload.
- De feed ververst zich niet automatisch. Je moet regelmatig opnieuw de
  `<link rel="next">` van de laatst verwerkte entry bevragen.
- Geen SLA en geen gepubliceerd aantal requests per seconde. De disclaimer
  noemt mogelijk beperkte sessiebandbreedte. De data is CC0, maar de Kamer
  disctlineert goedkeuring en garanties.
- Meetvoorbeeld 17-12-2026: de standaardfeed geeft 250 entries, maar de
  eerste entry is van 2019-04-01 en de laatste ook; de volgende link is
  `skiptoken=32451`. Met `skiptoken=1000000` geeft de feed weer 250 entries,
  nu van 2019-06-29. Dus één feedcall is geen "alles wat er nu is"-snapshot;
  je moet de feed goed onboarden/categoriseren en de `skiptoken`-semantiek
  verifiëren. Gebruik dit als waarschuwing, niet als definitieve conclusie.
- OData is voor gerichte queries, een snapshot én de incrementale route die
  we voor 2026 kunnen gebruiken: `$filter=Soort eq 'Motie'`,
  `$orderby=GewijzigdOp desc` en `$top=250`. SyncFeed is historisch de
  incrementale Atom-feed, maar die stopt rond 2021/2022; voor 2026 is hij
  niet bruikbaar. De OData-versie kan wijzigen (er was o.a. een v4/2.0-
  en een nieuwe versie); pin de versie die de TK op dat moment als current
  vermeldt.

### Live check op 18-12-2026

- OData, `$filter=Soort eq 'Motie'&$orderby=GewijzigdOp desc&$top=3`: de
  nieuwste moties zijn `2026Z27442` (09:37), `2026Z29016` (09:36) en
  `2026Z21827` (09:36). De bron is dus actueel voor 2026.
- SyncFeed met `skiptoken=9.999.000` en `10.000.000` eindigt op `2021-03-04`
  (standaard); met `category=Zaak` tot `2022-02-16`. `skiptoken=100.000.000`
  is leeg. De feed is geen recente-wijzigingenbron voor 2026.
- Bootstrap: `scripts/odata-bootstrap.mjs` maakt 386 entiteiten uit de 250
  recente moties (250 Moties, 119 stemmingen/besluiten, 17 fracties).
  `--commit` schrijft die met `GewijzigdOp` als versie; een herhaalde run is
  0/0/N en een nieuwere versie in de database wordt niet overschreven.
  `npm run test:odata-bootstrap` is groen (5 tests). De `motions`-convenienzetabel
  blijft via `sync-feed-db` gevuld; de bootstrap schrijft de entiteitstabel.
- Continue: `npm run odata-sync` haalt de 250 meest gewijzigde moties
  (`GewijzigdOp desc`) en merged ze idempotent. Live check: 250 items -> 474
  entiteiten, herhaling 0/0/474. `afgedaan` wordt op de Motie soft-deleted;
  de bijbehorende stemmingen/fracties blijven actief. Dit zit in
  `scripts/odata-sync.mjs` + `odata-bootstrap.mjs`.
- Monitoring: `npm run check:odata-sync` controleert dat het manifest niet
  te oud is, de counts opellen, een checksum heeft en de database minstens
  zoveel entiteiten bevat. `.github/workflows/odata-sync.yml` draait dagelijks,
  bootstrapt/mergt/sync en uploadt het manifest en de database als artifact.
  Een mislukte run is de melding.

## Fase 1 — OData live-poll prototype (22 december 2026)

Doel: bewijzen dat een poll van de 250 meest gewijzigde Moties idempotent en
veilig is, zonder de live site of productiepijplijn te raken.

Wat er nu staat:
- `scripts/odata-live-poll.mjs` haalt de 250 moties met `GewijzigdOp desc`,
  schrijft ze via `odata-bootstrap.mjs` naar een lokale SQLite-database en
  schrijft daarna een checkpoint. De checkpoint wordt alleen geschreven na een
  geslaagde write; een herrun is idempotent en een oudere versie wordt niet
  overschreven.
- `npm run test:odata-live` is groen (6 tests): insert/rerun, nieuwere
  versie versus oudere versie, checkpoint bij een mislukte write, `afgedaan`
  met actieve stemmingen, lag versus heartbeat, en een oude heartbeat als
  stale.
- Live check op 22-12-2026: 250 items -> 472 entiteiten; eerste commit
  472 insert/0/0, tweede run 0/0/472. De watermark is
  `2026-12-22T10:10:07.207+01:00` (motie `2026Z24504`). Sinds de refresh van
  21 december zijn er 2 wijzigingen. De volledige fetch duurt ongeveer
  30 seconden; de API-antwoorden in de probe waren 25–1000 ms.
- De checkpoint wordt bij een mislukte fetch/bootstrapp niet vooruitgezet;
  de tests dat. `afgedaan` markeert de Motie als soft-deleted; de
  stemmingen/fracties blijven actief.
- Monitoring: `pollAgeSeconds` is de heartbeat (laatste succes),
  `lagSeconds` is de leeftijd van de nieuwste bronverwijziging. Een lange lag
  in een rustige periode is geen probleem; stale is heartbeat
  >= max(600s, 2x interval) of een regressie van de watermark.
  `--max-lag-seconds` is een informatieve waarschuwing, niet het primaire
  alert.

Wat dit nog niet is:
- Geen Cloudflare Worker/queue, geen D1/R2, geen publicatie en geen
  auto-deploy op productie. De gebruiker heeft Cloudflare Workers gekozen en
  data-only deploy na checks toegestaan; de implementatie volgt in fase 2.
- OData levert geen harde verwijderingsplaceholders; `afgedaan` is een vlag.
  Een volledige reconciliatie of een andere bron is nodig voor echte
  verwijderingen.
- De poll haalt de 250 meest gewijzigde moties; een wijziging aan een oudere
  motie kan pas worden opgepakt als die in de top 250 komt. Voor volledige
  dekking is een datumsgewijze incremental query of een dagelijkse
  reconciliatie nodig; de datumfilter moet even stevig worden getest als de
  top 250.
- De volledige 250-item fetch is zwaar (de dagelijkse refresh duurt ~30s);
  voor een 1–5-minutenpoll is een lichtere metadata-query of een queue met
  uitgestelde details nodig. Dat is een fase-2-optimisatie, geen bewijs dat
  5 minuten end-to-end haalbaar is.
- Dit prototype heeft geen lock. Draai niet tegelijk twee loops op dezelfde
  database/state; in productie moet een queue/worker één consumer per
  checkpoint serialiseren.

Dit is de eerste uitvoering na de planning. Het is nog geen beweerde
eind-tot-eind-latentie naar de site.

## Wat "nieuw" moet betekenen

- Motie (Zaak met `Soort` = Motie), amendement, stemming/besluit, document of
  kamerstuk, brief/toezegging, en correcties/verwijderingen.
- Begin met metadata van moties en besluiten. Documentinhoud en OCR komen
  later, omdat downloaden en extraheren meer tijd en kosten kosten.
- Een motie kan eerst bestaan zonder document; een stemming kan later bijkomen.
  Presenteer daarom "motie bekend" en "document/stemming beschikbaar" als
  aparte statussen, niet als één "compleet".

## Aanbevolen architectuur

1. **Bootstrap met OData.** Haal een snapshot van de entiteiten die je nodig
   hebt (bijvoorbeeld Zaak, Document, Besluit, Stemming) met
   `Verwijderd eq false`, `$select` zo klein mogelijk, `$top=250` en de
   `@odata.nextLink` pagina's doorlopen. Bewaar een manifest: datum, telling,
   bron, checksum en schema-versie.
2. **SyncFeed starten vóór de bootstrap.** Begin de feed op een positie vóór de
   snapshot, anders mis je wijzigingen tussen snapshot en feedstart. Daarna
   is de checkpoint de `<link rel="next">` van de laatst verwerkte entry (of
   de `resume`-URL als de feed leeg is).
3. **Idempotent verwerken.** Gebruik entiteitstype + GUID (versie) plus
   `tk:bijgewerkt` als versiesleutel. Een nieuwe GUID betekent een nieuwe
   versie; hetzelfde GUID met een nieuwere `updated` betekent een update.
   Sla de raw XML op vóór het schrijven van het gestagede record. Werk
   pas de checkpoint vooruit als de write is gelukt; herrunnen mag dus
   dubbel, maar niet gemiste wijzigingen.
4. **Verwijderingen expliciet behandelen.** Een `Verwijderd=true`-placeholder
   betekent niet "altijd geweest". Markeer de entiteit als verwijderd/gesoft
   verwijderd in je data en verwijder ze niet meteen uit alle indexes.
   Rapporteer het aantal, anders zie je verborgen corruptie.
5. **Bestanden apart.** Download enclosures met een eigen retry/log, bereken
   een checksum, sla het bestand op en trek tekst eruit (PDF; OCR alleen voor
   scans zonder tekst). Publiceer metadata eerder dan geïndexeerde tekst en
   label dat verschil.
6. **Publicatie.** Voor een statische site: bouwen uit de database per run.
   Voor een groter corpus: database + partial build of een dynamische zoekpagina.
   Cloudflare Pages is geen goede plek voor zware ingestie; gebruik een
   worker/VM of een serverless queue met langlopende taken.
7. **Orchestratie.** Een klein Always-on-worker proces met een loop van
   1–5 minuten is het eenvoudigste model. Cloudflare Cron + Queues/D1/R2
   kan ook, maar let op CPU/timeout en de gedeelde free tier. GitHub Actions
   is geschikt voor een uurlijke of dagelijkse refresh, niet voor 1–5 minuten
   zonder een eigen runner.
8. **Monitoring.** Meet heartbeats, laatste succes, entries per run,
   fouten, 429/403/5xx, download- en OCR-fouten, en twee lagmaten: de
   pipelineheartbeat (`nu - laatste succes`) en de bronlag (`nu - max(updated)`).
   Waarschuw bij een dood heartbeat, regressie of twee opeenvolgende falen.
   Een lange bronlag in een rustige periode is geen probleem; log het
   onderscheid tussen "API traag", "bron stil" en "jouw consumer loopt
   achter". Het fase-1-prototype gebruikt `pollAgeSeconds`, `lagSeconds`,
   `lagWarning` en `stale`.
9. **Herstel.** Ben je kwijt met de checkpoint? Begin opnieuw vanaf een
   bekende feedpositie of herhaal de OData-bootstrap. Omdat het idempotent
   is, is een herrun veilig. Bewaar raw data voor reproducerbare builds en
   voor het geval de feed later anders is georganiseerd.

## Frequentie en latentie

- Poll 1–5 minuten. `tkconv` doet een 60-seconden loop; voor moties en
  besluiten is 1 minuut haalbaar, voor documenten en brieven is 5 minuten
  vaak genoeg. Gebruik eventueel prioriteiten per categorie.
- Reken op minuten, niet op seconden: API → feed → parse → database → build.
  Documentextractie en OCR kunnen uren of dagen duren. Publiceer eerst de
  metadata en label "document beschikbaar" versus "tekst geïndexeerd".
- Belofte: "binnen X minuten nadat de API de entry zichtbaar heeft", niet
  "zo snel als de API". Zet X op basis van gemeten lag, niet op hoop.

## Precedenten

- **OpenTK/tkconv (Bert Hubert):** eenpersoonsproject dat SyncFeed gebruikt,
  elke bijlage ophaalt, tekst en OCR extraheert en alles in één zoekindex
  zet; zoekresultaten worden rond 200–900 ms genoemd. Bewijs dat het kan,
  maar het is persoonlijke infrastructuur: kopieer het patroon, niet de
  organisatie.
- **nl-parliament-warehouse:** SyncFeed plus eenmalige OData-bootstrap,
  een checkpoint, rows schrijven vóór de checkpoint, staging met één rij per
  versie en de bronveranderings tijd als versiesleutel. Precies het
  "exactly-once in effect"-patroon dat je wilt.
- **tweedekamer-monitor:** `dlt` met incremental `skiptoken`, DuckDB en XSD-
  validatie in een medallion-lay-out. Goed voor schema-controle en lokale
  analyse.
- **tweedekamer_opendata:** Python-client met `SyncFeedClient` en
  `skip_token`; nuttig als bibliotheek, niet als volledig product.

## Risico's en guardrails

- **Geen SLA.** De API kan traag of offline zijn. Retry met backoff, respecteer
  `resume`, log 429/403/5xx apart en blijf niet in een drukke lus.
- **Rate limiting.** Er is geen gepubliceerd aantal. Gebruik 1–5 minuten,
  cache, batch en geen parallelle storm. Vraag niet agressiever dan nodig.
- **Licentie en attribution.** CC0, maar vermeld de bron, de snapshotdatum en
  dat het een onafhankelijke verwerking is. Geen impliciete goedkeuring door
  de Tweede Kamer.
- **Reproduceerbaarheid.** Bewaar raw XML/PDF, checksums, fetch-tijden en
  schema-versies. Voor citaten gebruik je een bevroren snapshot, niet de
  levende feed.
- **Data quality.** Controleer tellingen, duplicaten, halfledige pagina's,
  GUID-wijzigingen en correcties. Valideer de feed tegen het XSD/schema als
  dat beschikbaar is. Waarschuw bij afwijkingen in telling of types.
- **Privacy.** Alleen openbare functionarissen en openbare stukken. Geen
  profiling, contactverzameling of meer persoonsdata dan nodig.
- **Security.** De API is keyless, maar je eigen infrastructuur en logs kunnen
  secrets/URLs bevatten. Voeg als je een proxy inzet rate limiting en auth toe.
- **Kosten.** De API is gratis; opslag, downloaden, OCR en e-mail zijn de
  kosten. Een volledige mirror is groot (honderden GB aan documenten) en OCR
  is duur. Start met metadata en een kleine document-subset.

## MVP-volgorde

1. SyncFeed-client en checkpoint voor `Zaak`, met logging van counts en
   fouten, nog zonder publicatie.
2. OData-bootstrap van recente moties en idempotent merge, met controles
   voor 250 items en het totaal in de bron.
2b. OData live-poll prototype (fase 1, 22-12-2026): 250 items/472 entiteiten,
    herrun 0/0/472, checkpoint na write, 6/6 tests. Nog: Cloudflare
    Worker/queue, D1/R2, publicatie en monitoring.
3. Publicatie van "nieuwe moties" op `/actueel` met datum, bron en
   "laatst gecontroleerd".
4. Documenten/enclosures en tekst voor een subset; indexeren pas daarna.
5. Monitoring en alerts op lag en failures.
6. Dan overwegen: stemmingen, brieven, full-text en gebruikersalerts.

## Testen

Voor de OData-poll: `npm run test:odata-live` (6 tests) dekt insert/rerun,
nieuwere versus oudere versies, checkpoint bij mislukte write, `afgedaan`,
lag versus heartbeat en een stale heartbeat. Test de rest met een fake feed
op: nieuwe entry, update met nieuwe GUID, verwijderde placeholder, duplicate,
pagina met exact 250 en zonder `next`, `resume`,
429, timeout en malformeerde XML. Meet daarna: tijd van API-publicatie tot
jouw pagina (als je dat kunt reproduceren), entries per run, idempotente
herhaling en gedrag bij een gestopte run.

## Checking de feed

```sh
npm run check:syncfeed
SKIPTOKEN=1000000 npm run check:syncfeed
```

Deze check print het aantal entries, het aantal enclosures, het eerste/lastste
`updated`, de leeftijd en de feed-links (`self`, `next`). Gebruik het als
meetpunt, niet als productiecontrole: de feed kan paginated zijn en de
`skiptoken`-semantiek moet nog worden geverifieerd.

## Prototype: checkpoint client

`scripts/fetch-syncfeed.mjs` is een dry-run-client met checkpoint. Hij leest
de feed, volgt `next` binnen `max-pages`, telt entries/deleted/enclosures en
schrijft alleen metadata naar `syncfeed/last-run.json`. Met `--commit` schrijft
hij `syncfeed/checkpoint.json`; met `--resume` begint hij op die `next`-URL.
Standaard wordt geen checkpoint geschreven.

```sh
npm run syncfeed:dry-run
npm run syncfeed:checkpoint
npm run syncfeed:resume
```

Deze client is nog niet in de productiepijplijn: er is geen database, geen
publicatie en geen automatische build. De feed-pagina's die hij hier levert,
zijn op 17-12-2026 nog van 2019-04-01; gebruik daarom eerst `--category` en
`--content` of een expliciete `skiptoken` om de juiste huidige positie te
verifiëren. Dit is een prototype, niet een bewijs dat de standaardfeed nu
alle recente wijzigingen bevat.

## Teststatus (18 december 2026)

`npm run test:syncfeed` is groen (12 tests, Node 22+ omdat de client `node:sqlite`
gebruikt). De tests dekken:

- nieuwe entry; een herrun verandert 0/0/N en maakt geen dubbelen;
- verwijderde placeholder: zelfde entiteit wordt op `deleted` gezet, geen nieuwe row;
- nieuwe GUID: nieuwe version row, oude raw blijft bewaard;
- 250-grens met `next`: stopt met `next`, resume voltooit zonder duplicaten;
- exact 250 zonder `next`: wordt compleet;
- resume zonder `next`: herhaalt vanaf de start maar maakt geen duplicaten;
- faal halverwege: geen checkpoint en geen rows;
- OData-bootstrap: 250 moties -> 386 entiteiten; herhaalde run 0/0/N; een
  nieuwere DB-versie wordt niet overschreven (5 tests, inclusief `afgedaan`);
- continue OData-sync: 250 meest gewijzigde moties -> 474 entiteiten,
  herhaling 0/0/474; `afgedaan` markeert de Motie soft-deleted;
- OData-sync-check: 5 tests voor versheid, counts, checksum en database;
- 429: transient wordt geretried, persistent faalt zonder checkpoint of rows;
- timeout: faalt zonder checkpoint;
- malformed XML: faalt in plaats van als leeg/compleet feed te worden behandeld;
- `fetch-syncfeed`: schrijft een checkpoint alleen met `--commit` en resumeert daarvan.

De client ondersteunt nu `SYNC_DIR`, `SYNC_FEED_TIMEOUT_MS` en
`SYNC_FEED_RETRIES`; `sync-feed-db` heeft `--no-seed` voor tests. Dit is nog geen publicatie of monitoring.

### Fase 1 — OData live poll (22 december 2026)

`npm run test:odata-live` is groen (6 tests, Node 22+):
- insert/rerun idempotent (0/0/N);
- nieuwere versie wordt opgeslagen, oudere versie niet;
- mislukte write/broken input laat het checkpoint staan;
- `afgedaan` markeert de Motie soft-deleted en houdt stemmingen actief;
- lag en heartbeat zijn apart: een oude bron zonder fout is niet automatisch
  stale, een oude heartbeat is dat wel;
- een oude heartbeat (11 min) zet stale.

Live: 250 items -> 472 entiteiten; eerste run 472 insert/0/0; tweede run
0/0/472; watermark `2026-12-22T10:10:07.207+01:00`.

## Live check (18 december 2026)

`check:syncfeed` met `SKIPTOKEN=1000000` geeft 250 entries, alle
`2019-06-29`, met `next` op `skiptoken=1000368`. De categorie-filter
`category=Zaak&content=external` geeft 250 entries met de nieuwste
`2020-05-26`; zonder `content=external` zijn alle 250 verwijderde
placeholders. Verdergereken: `skiptoken=9.999.000` en `10.000.000` geven nog
`2021-03-04` (standaard), terwijl `category=Zaak` tot `2022-02-16` loopt;
`skiptoken=100.000.000` is leeg. De feed lijkt dus te eindigen rond 2022, niet
op 2026. Gebruik hem dus nog niet als "nieuwste feed": eerst de
ordening/scope en de juiste startpositie uitzoeken, en voor de recente
bootstrap OData gebruiken met SyncFeed vanaf een bekende positie.

## Prototype: lokale SQLite

`scripts/sync-feed-db.mjs` is een eerste lokale spiegel. Hij leest de feed
volgens een checkpoint, seedt de huidige 250-motie snapshot, slaat raw XML en
entiteiten op in `syncfeed/syncfeed.sqlite` en werkt de checkpoint pas vooruit
naar buiten de transactie. Hij is idempotent: dezelfde pagina mag opnieuw
draaien.

```sh
npm run syncfeed:db:dry-run
npm run syncfeed:db:commit -- --max-pages=1 --max-entries=250
npm run syncfeed:db:resume -- --max-pages=1 --max-entries=250
```

Op 17-12-2026: de eerste commit seedde 250 moties met 2.346 fractieregels en
250 entiteiten; een herhaling veranderde 0/0/250 (geen dubbele inserts).
Resume vanaf `skiptoken=32451` voegde 250 entiteiten toe (500 totaal) maar
bleef op 250 moties/2.346 fractieregels. Dat laat zien dat een feedpagina
niet automatisch “nieuwe moties” is: een entiteitsoverzicht kan dezelfde
moties als meerrijige items bevatten. Daarom eerst categorieën/filters en
de checkpoint/versie-logica verifiëren. Dit is nog geen productie-sync: geen
publicatie, geen monitoring en geen bewijs dat de standaardfeed de nieuwste
wijzigingen levert.

## Beslissingen

- Waar draait de worker: Cloudflare Workers/Queues (gekozen 22-12-2026) of
  een VPS? Database: SQLite nu, Cloudflare D1/R2 in fase 2 (nog open).
- Wie bewaakt de lag en wie krijgt de alerts? De gebruiker heeft data-only
  deploy na checks toegestaan; de alertroute en eigenaar zijn nog open.
- Welke eventtypes eerst: alleen moties, of ook stemmingen en brieven?
  Aanbevolen: eerst moties/besluiten en metadata; stemmingen/brieven later.
- Documenten downloaden en indexeren (inclusief OCR), of eerst alleen
  metadata en linkjes? Aanbevolen: eerst metadata en linkjes.