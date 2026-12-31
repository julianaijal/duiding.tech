# duiding.tech

Een betrouwbare nieuwsbron voor Nederlandse politieke besluitvorming, gebouwd
door publieke data uit meerdere bronnen **te verzamelen, te vergelijken en te
verrijken** — zodat zichtbaar wordt wat je in één losse bron niet ziet. Volledige
missie: [`docs/mission.md`](docs/mission.md).

De eerste laag is de Tweede Kamer: 67 170 moties met de 250 meest recente
doorzoekbaar, en per motie de besluit- en fractie-uitslag met een link naar
de bron. Verder: een `/verkiezing/2025/` referentie-pagina, `/fractie/<slug>/`
archieven met mandaat-balk uit de Kiesraad, volledig doorzoekbare motieteksten
via Pagefind. De volgende lagen (Staatsblad, CBS, Open Raadsinformatie,
Rechtspraak) staan in Phase 3 van [`docs/roadmap.md`](docs/roadmap.md).

Omgeving voor meerdere onderwerpen; dit project begint politiek. Het denken
over waar het heen gaat staat open in [`docs/roadmap.md`](docs/roadmap.md)
(denken-in-uitvoering, geen belofte); actuele, door CI gegenereerde staat in
[`docs/status.md`](docs/status.md).

## Live

De hoofd-URL is https://politiek.duiding.tech. Alle paden:

- `/` — korte uitleg over wat er openbaar is.
- `/overzicht/` — lijst met zoeken, filters (ingetrokken, kabinetsappreciatie,
  stem), stemmingensummen en een detaildialog per motie.
- `/actueel/` — twee lijsten: meest gestart en meest recent gewijzigd.
- `/moties/[nummer]/` — detailpagina per motie met de velden, het document en
  per direct besluit de fractie-uitslag (voor/tegen/niet deelgenomen, met
  zetels). Alleen voor de 250 meest gestarte moties.
- `/privacy/` — privacy- en cookieverklaring.

`https://politiek-duiding.pages.dev` is een 301-alias naar het custom domein,
inclusief pad en querystring. `/overzicht.html`, `/overzicht-v2` en
`/overzicht-v2.html` redirecten naar `/overzicht/`.

## Data

Beide lijsten gebruiken een build-time snapshot van de Tweede Kamer OData
(`$filter=Soort eq 'Motie'`, 250 records per request). Het is geen live feed;
het manifest `apps/politiek/src/data/recent-moties.manifest.json` legt de
exacte tellingen en een sha256 vast.

<!-- counts:start -->
<!-- Automatisch bijgewerkt door scripts/update-data-counts.mjs. Niet handmatig bewerken. -->
- Snapshot: 3.000 moties (van 67.170 in de bron)
- Stemmingen: 2629 moties met één direct stemmingbesluit, 371 zonder
- Fractieregels: 44.693 (17 fracties per besluit, 150 zetels)
- Snapshot-datum: 31 december 2026
<!-- counts:end -->

Een geplande workflow `data-refresh` (dagelijks 04:17 UTC) ververst de
snapshot en opent een PR; `npm --prefix apps/politiek run check:data`
en `check:docs` draaien eerst. Merge blijft menselijk. Lokaal verversen:
`npm --prefix apps/politiek run data:fetch` gevolgd door `build`.

## Near-real-time pad (in opbouw, phase 2)

Naast de dagelijkse snapshot draait een real-time pad met twee halves:

1. **Ingest** — Cloudflare Worker `duiding-politiek-ingest`
   (`apps/politiek/workers/ingest/`) pollt elke 5 min TK OData en schrijft
   idempotent naar D1. State + lag via `/status`.
2. **Build-on-change** — workflow `cf-ingest-build-deploy` (elke 5 min)
   leest `/status`; als de watermark is opgeschoven, exporteert hij D1 naar
   `recent-changes.json`, bouwt de site, en deployt naar Pages
   preview-branch `ingest-preview`. Anders no-op.
3. **Monitor** — `cf-ingest-monitor` (elke 15 min) poll't `/status`,
   opent een `pipeline-alert` issue bij `stale=true` of onbereikbaarheid,
   sluit automatisch bij herstel.

Deliverables 1-5 live op main; D6 (pilot op preview-URL, custom-domein
switch na 1 week meten) wacht. De Worker zelf is nog niet gedeployed —
tot `INGEST_WORKER_URL` + `INGEST_D1_DATABASE_ID` repo-variables gezet
zijn, zijn beide workflows dormant. Ontwerp in
`docs/phase2-cloudflare-ingest.md`.

## Workflows

Zie `.github/workflows/`:

- `agent-review` — PRs die `apps/politiek/**`, `docs/**`, `AGENTS.md` of
  `.github/workflows/**` raken: build + `check:data`/`check:ui`/`check:links`/`check:a11y`/`check:web-vitals`/`check:docs`.
  Blokkeert merge bij rood.
- `site-qa` — PRs + elke push naar main + nachtelijk 03:17 UTC: static audit
  (incl. `npm audit --omit=dev`), a11y, perf en een live-smoke.
- `data-refresh` — dagelijks 04:17 UTC: nieuwe snapshot, deterministische
  checks, PR tegen main; auto-merge wanneer de diff strikt data-only is.
- `odata-sync` — dagelijks 05:17 UTC: bootstrap + incrementele sync van de
  OData-mirror; schrijft een artifact, geen PR.
- `docs-status` — wekelijks maandag 06:17 UTC: regenereert
  `docs/status.json`/`.md`.
- `post-deploy-check` — na elke main-push: wacht op Cloudflare Pages,
  runt `check:deploy`, opent een `deploy-fail` issue bij regressie.
- `cf-ingest-build-deploy` — elke 5 min: vergelijkt Worker `/status` met
  `PIPELINE_WATERMARK` variable, exporteert D1 + deployt op change
  (phase 2, dormant tot Worker deployed).
- `cf-ingest-monitor` — elke 15 min: poll `/status`, opent/sluit
  `pipeline-alert` issue bij stale heartbeat (phase 2, dormant tot
  Worker deployed).

Elke `.yml` noemt zelf permissies, concurrency-group en path-filters.

## Licentie

Code: AGPL-3.0-only. Origineel schrijfwerk en site-text: CC BY 4.0. Tweede Kamer-data
en de snapshot: CC0 1.0. De scopes en attribution-voorbeelden staan in
`LICENSING.md`.

## Agents

Dit project laat LLM-agents en automation meekijken onder strakke read-only +
human-gate regels. Standaard: **één agent**, read-only, met deterministische
checks erna. Swarm alleen wanneer het werk echt parallel is of brede kritiek
nodig heeft (`docs/agent-swarm.md`). Merge, deploy, DNS, secrets en
analytics/GTM blijven mensenwerk; de enige uitzondering is een data-only
deploy na groene checks (`AGENTS.md` §Human gate and guards).

Lees `AGENTS.md` eerst, en daarna de slice die bij de taak past
(`docs/agent-swarm.md`, `docs/agent-ops.md`, `docs/contributing.md`,
`docs/deploy.md`, `docs/security.md`). Die definiëren de rosters,
triggers, read-only standaard, loopguards en de menselijke gates.
`npm --prefix apps/politiek run check:docs` bewaakt de belangrijkste
invariants en schrijft gegenereerde status naar `docs/status.json`/`.md`.
