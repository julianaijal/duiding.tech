# ADR 0001 — Domein- en repo-structuur voor meerdere onderwerpen

- Status: geaccepteerd
- Datum: 2026-12-16
- Eigenaar: Julian Aijal

## Context

`duiding.tech` is een merkdomein voor meerdere toekomstige onderwerpen. Het eerste project is politieke informatie, mogelijk op `politiek.duiding.tech`; dat subdomein kan later een ander onderwerp krijgen. We willen één plek voor documentatie en conventies, zonder dat één project de anderen blokkeert of omgekeerd.

## Besluit

1. `duiding.tech` is het merk/umbrella. De apex blijft licht: startpunt/portal of redirects, geen grote inhoud.
2. Elk onderwerp krijgt een eigen subdomein en een eigen publicatie, bijvoorbeeld `politiek.duiding.tech`. Een subdomein is een standaard, geen obligatie; bij een eigen merk of publiek kan later een eigen domein komen.
3. Er is één umbrella-repo met `apps/` en `packages/`. Elke app is zelfstandig buildbaar en deploybaar.
4. Cloudflare: één project per app, bijvoorbeeld Pages met root directory op `apps/politiek`, elk met eigen subdomein. Dynamische onderdelen zoals aanmelden en e-mail komen later in een Worker/function binnen die app.
5. Politiek wordt eerst als `apps/politiek`.
6. Data: een klein canoniek vangnet voor "bron, document/bericht, datum, status". App-specifieke modellen blijven toegestaan. Er wordt geen volledig generiek model voor alle onderwerpen gestart.
7. Keuzes die lang meegaan worden als ADR vastgelegd; roadmap en conventies staan in `docs/`.

## Alternatieven

- Eén app op de apex: te smal voor een merk met meerdere onderwerpen; migratie later is duur.
- Apart repo per onderwerp: meer isolatie en minder samenhang, maar meer herhaling van configuratie en conventies.
- Alle onderwerpen in één deploy: schaalt slecht en koppelt levensduur en risico van apps aan elkaar.

## Gevolg

Voordelen: isolatie per onderwerp, gedeelde design/data waar nuttig, één plek voor documentatie.
Kosten: meerdere Cloudflare-projects en DNS-records; gedeelde packages bewust onderhouden; een monorepo kan groeien.
Risico: te veel abstractie te vroeg. Beperken door geen data-model te forceren en apps onafhankelijk te houden.
Herziening: splitsen in aparte repos als twee apps onafhankelijk ontwikkelen en gedeelde packages meer last dan nut bieden.

## Niet doel

- Een generiek platform voor alle mogelijke overheidsdata.
- Alles in één deploy of één database.
