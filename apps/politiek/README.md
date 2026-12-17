# apps/politiek

Statische webapp voor politieke informatie, beginnend met Tweede Kamer moties.

Pagina's:

- `/` legt uit wat er openbaar is.
- `/actueel/` lijst met zoeken.
- `/overzicht/` lijst met filters en een dialog met details.
- `/privacy/` privacy- en cookieverklaring.
- `/moties/[nummer]/` detailpagina per motie, met de velden, het document en per stemming de fractie-uitslag (voor/tegen/niet deelgenomen, met zetels).

Lokaal draaien:

```sh
npm install
npm run dev
```

Builden:

```sh
npm run build
```

Data bijwerken:

```sh
npm run data:fetch
```

Die schrijft `src/data/recent-moties.json` en `recent-moties.manifest.json`. Het manifest bevat datum, bron, tellingen en een sha256 van de snapshot; `check:data` falert als die niet meer kloppen.

SyncFeed-prototype (read-only/dry-run):

```sh
npm run syncfeed:dry-run
npm run syncfeed:checkpoint
npm run syncfeed:resume
```

Die client schrijft standaard geen checkpoint; `--commit` schrijft
`syncfeed/checkpoint.json` (lokaal, niet gecommit) en `--resume` begint op die
positie. Er is nog geen database, publicatie of automatische build.

Uitvoer staat in `dist/`. Voor Cloudflare is dit de root directory van het project;
het site-attribuut verwijst naar `https://politiek.duiding.tech`.

Controleren:

```sh
npm run check:data
npm run check:ui
npm run check:links
npm run check:a11y
npm run check:docs
```

`check:docs` controleert data/manifest, 254 buildpagina's, indexerbaarheid,
canonicals, sitemap/robots en een detailpagina met stemming. Het schrijft
`docs/status.json` en `docs/status.md` (gegenereerde staat, niet het menselijke
beleid).

De build en controles vereisen Node 22.23.4 of hoger. Op deze machine werkt
Node 26.12.1.

Deploy- en DNS-stappen staan in `docs/deploy.md`. De security headers in
`public/_headers` worden door Cloudflare Pages bij de static output gebracht.