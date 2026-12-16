# apps/politiek

Eerste statische app voor politieke informatie.

Lokaal draaien:

```sh
npm install
npm run dev
```

Builden:

```sh
npm run build
```

Uitvoer staat in `dist/`. Voor Cloudflare is dit de root directory van het project;
het site-attribuut verwijst naar `https://politiek.duiding.tech`.

Deploy- en DNS-stappen staan in `docs/deploy.md`. De security headers
in `public/_headers` worden door Cloudflare Pages bij de static output
gebracht.
