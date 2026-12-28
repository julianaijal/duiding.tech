# apps/politiek

Statische webapp (Astro) die publieke politieke data uit meerdere bronnen
**verzamelt, vergelijkt en verrijkt** — zie [`../docs/mission.md`](../../docs/mission.md)
voor de volledige missie. De eerste laag is Tweede Kamer moties; cross-source
context (Staatsblad, CBS, Open Raadsinformatie, Rechtspraak) staat in Phase 3
van [`../docs/roadmap.md`](../../docs/roadmap.md). Gedeployd naar Cloudflare
Pages als https://politiek.duiding.tech.

## Pagina's

- `/` — uitlegpagina met de pagina's die openbaar zijn.
- `/overzicht/` — lijst met zoeken, filters en detaildialog.
- `/actueel/` — twee lijsten: meest gestart en meest recent gewijzigd.
- `/moties/[nummer]/` — detailpagina per motie, met velden, document en
  fractie-uitslag per direct besluit (voor/tegen/niet deelgenomen, met
  zetels).
- `/privacy/` — privacy- en cookieverklaring.

## Lokaal draaien

Vanuit de repo-root (AGENTS.md §Commands and environment: er is geen root
`package.json`; elke call wordt met `--prefix apps/politiek` of na `cd` gedaan):

```sh
npm --prefix apps/politiek install
npm --prefix apps/politiek run dev
```

Builden:

```sh
npm --prefix apps/politiek run build
```

Uitvoer in `apps/politiek/dist/`. Node 22.23.4 of hoger (project pint
`22.24.0` via `.nvmrc`).

## Data

De site leest twee snapshots:

- `src/data/recent-moties.json` — 250 meest gestarte moties met direct
  besluit en fractie-uitslag. Gevoed door `npm run data:fetch`.
- `src/data/recent-changes.json` — 250 meest recent gewijzigde moties.
  Gevoed door `npm run data:fetch:changes`.

Beide snapshots hebben een `.manifest.json` met datum, bron, tellingen en
een sha256; `check:data` en `check:recent-changes` falen als die niet meer
kloppen.

<!-- counts:start -->
<!-- Automatisch bijgewerkt door scripts/update-data-counts.mjs. Niet handmatig bewerken. -->
- Snapshot: 3.000 moties (van 67.170 in de bron)
- Stemmingen: 2629 moties met één direct stemmingbesluit, 371 zonder
- Fractieregels: 44.693 (17 fracties per besluit, 150 zetels)
- Snapshot-datum: 28 december 2026
<!-- counts:end -->

## Near-real-time pad (phase 2)

Een Cloudflare Worker in `workers/ingest/` pollt elke 5 minuten de OData
en schrijft naar D1. Backt het near-real-time pad voor `/actueel/`; de
dagelijkse snapshot blijft fallback. Zie `workers/ingest/README.md` en
`docs/phase2-cloudflare-ingest.md`. Tot en met deliverable 3 (`/status`)
klaar; deliverable 4 (build-on-change) nog niet.

## Controles

```sh
npm run check:data           # snapshot + manifest + sha256
npm run check:recent-changes # idem voor recent-changes.json
npm run check:ui             # search/filters/dialog in Puppeteer
npm run check:links          # interne en externe links
npm run check:a11y           # axe op key paginas
npm run check:web-vitals     # LCP/FCP/CLS/TTFB/INP, 5 paginas
npm run check:docs           # invariants + README counts + status.json/md
```

`check:ui`, `check:a11y` en `check:web-vitals` draaien op Chrome/Chromium.
Op macOS valt het default-pad op Google Chrome; op Linux/Windows (of een
niet-standaard install) via `CHROME_PATH=... npm --prefix apps/politiek run check:ui`.

`check:docs` schrijft `docs/status.json` en `docs/status.md` (gegenereerde
staat, niet het menselijke beleid) en faalt op drift tussen de counts in
de READMEs en de manifest.

`check:deploy` is handmatig/live en vergelijkt de live site met de lokale
build; draait niet in CI.

Dezelfde scripts draaien in CI: `agent-review` dekt `check:data`/`ui`/`links`/`a11y`/`web-vitals`/`docs`
op elke PR die `apps/politiek/**` of `docs/**` raakt; `site-qa` voegt
`npm audit --omit=dev`, pa11y en een live-smoke toe (PR + nachtelijk 03:17
UTC). Als `check:*` lokaal groen is, bevestigt CI dat; CI voegt alleen audit
en live-smokes toe.

## Secrets

Geen secrets in de repo, logs of commits (AGENTS.md §Human gate and guards).
Tokens leven in GitHub Secrets (scoped, 90 dagen, geen Global API Key — zie
`docs/security.md`). Lokale config staat in `.claude/settings.local.json` of
`.env*`; die zijn gitignored en blijven lokaal. Lijkt iets op een secret
voor je committen? Stop en raadpleeg `AGENTS.md`.

## Referentie en legacy prototypes

Referentie (actief):

- OData live-poll (`scripts/odata-live-poll.mjs` + `npm run test:odata-live`):
  phase-1 Node-prototype van het near-real-time pad; de Cloudflare Worker in
  `workers/ingest/` is een fresh port hiervan. Blijft staan zodat de Worker
  tegen het prototype te verifiëren is.

Legacy (niet gebruiken voor 2026):

- SyncFeed-client (`scripts/fetch-syncfeed.mjs`, `scripts/sync-feed-db.mjs`):
  read-only/dry-run; de feed eindigt rond 2021/2022.

Deploy- en DNS-stappen staan in `docs/deploy.md`. Security headers in
`public/_headers` worden door Cloudflare Pages bij de static output gevoegd.
