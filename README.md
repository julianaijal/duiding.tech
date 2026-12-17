# duiding.tech

Omgeving voor meerdere onderwerpen. Dit project begint met politieke informatie; zie `docs/roadmap.md`.

## Live

De Cloudflare Pages-site is live op https://politiek-duiding.pages.dev.
De hoofd-URL `/` is een korte uitlegpagina met de pagina's die nu beschikbaar
zijn. De 250 meest recente echte moties staan op `/overzicht/` (A-opzet,
nuchter/editorial, met de rust van B) en `/actueel/` (eenvoudiger lijst).
`/overzicht.html` redirect naar `/overzicht/`; `/overzicht-v2` en
`/overzicht-v2.html` redirecten daarnaar. Het custom domein
`politiek.duiding.tech` is nog niet actief.

## Agents

Lees eerst `AGENTS.md`, `docs/agent-swarm.md` en `docs/agent-ops.md`. Die
definieeren de rosters, triggers, read-only standaard, loopguards en wat een
mens nog moet goedkeuren. `npm --prefix apps/politiek run check:docs` houdt
de belangrijkste invariants bij en schrijft gegenereerde status naar
`docs/status.json`/`.md`.

## Echte data

De 250 meest recente moties staan op `/overzicht` (de hoofdpagina) en op
https://politiek-duiding.pages.dev/actueel. Beide gebruiken een snapshot van
de Tweede Kamer OData (67.150 moties in de bron; 250 meest recente getoond).
`/overzicht` heeft filters, zoeken, stemmingensummen en een detaildialoog;
`/actueel` is de eenvoudigere datapagina met zoeken. Het is een build-time
snapshot, geen live feed.

Herhaal de snapshot met `npm --prefix apps/politiek run data:fetch`, daarna
`npm --prefix apps/politiek run build` en push. De script zet de 250 meest
recente moties en het totale aantal opnieuw op.

Er is ook een scheduled workflow `data-refresh` (dagelijks 04:17 UTC) die de
snapshot ververst en een PR maakt. Merge die PR om de nieuwe snapshot live te
zetten; de workflow deployt niet direct.
