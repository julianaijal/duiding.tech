# duiding.tech

Omgeving voor meerdere onderwerpen. Dit project begint met politieke informatie; zie `docs/roadmap.md`.

## Live

De Cloudflare Pages-site is live op https://politiek-duiding.pages.dev.
De hoofd-URL leidt nu naar `/overzicht`. De v3-design (A, nuchter/editorial,
met de rust van B) staat op https://politiek-duiding.pages.dev/overzicht;
`/overzicht.html` toont hetzelfde bestand. `/overzicht-v2` en
`/overzicht-v2.html` redirecten naar `/overzicht`. Het custom domein
`politiek.duiding.tech` is nog niet actief.

## Echte data

De meest recente moties zijn live op
https://politiek-duiding.pages.dev/actueel. Die pagina gebruikt een snapshot van
de Tweede Kamer OData (67.130 moties in de bron; 20 meest recente getoond).
Het is een build-time snapshot, geen live feed.

Herhaal de snapshot met `npm --prefix apps/politiek run data:fetch`, daarna
`npm --prefix apps/politiek run build` en push. De script zet de 20 meest
recente moties en het totale aantal opnieuw op.

Er is ook een scheduled workflow `data-refresh` (dagelijks 04:17 UTC) die de
snapshot ververst en een PR maakt. Merge die PR om de nieuwe snapshot live te
zetten; de workflow deployt niet direct.
