# Architectuur — uitgangspunten

Doel: statische, snel te onderhouden publicatie, met kleine dynamische onderdelen waar nodig.

## Frontend

- Statische HTML/CSS/JS, gegenereerd door een statische generator. Bij de eerste app een keuze maken (bijvoorbeeld Astro of Eleventy); een SPA alleen waar die echt nodig is.
- Mobiel eerst, toegankelijk vanaf dag één, en snelle load times belangrijker dan effecten.

## Inhoud en data

- Bron → raw opslaan → normaliseren → interne datastore → statische build plus zoekindex.
- Elk item laat zien waar hij vandaan komt, wanneer hij laatst bijgewerkt is en welke beperkingen gelden.
- De officiële bron is nooit vervangen; de site is een laag ernaast.

## Hosting

- Cloudflare. Eén project per app; de apex blijft licht.
- Statische assets en pages via Pages of Workers met static assets.
- Dynamische endpoints zoals aanmelden en e-mail via een Worker/function in de betreffende app.

## Zoeken

- Begin met een build-time statische index (bijvoorbeeld Pagefind).
- Faceted search, typo-tolerance of real-time updates pas introduceren als de data en het gebruik dat eisen; dan een echte searchservice overwegen.

## Schaalbaarheid

- **Klein:** 1.000–10.000 documenten, 10.000–100.000 bezoeken/maand, tot ~1.000 abonnees: Pages Free/Pro, statische index, externe mailprovider.
- **Middel:** 10.000–100.000 documenten, 100.000–1.000.000 bezoeken/maand, 1.000–10.000 abonnees: Pro, mogelijk externe zoekindex, D1/KV, Tiered Cache.
- **Groot:** 100.000–1.000.000 documenten, 1.000.000–10.000.000 bezoeken/maand, 10.000–100.000 abonnees: R2, Workers Assets/Platforms, externe zoekservice, gesharde of managed database, Queues/Workflows.
- **Zeergroot:** 1M+ documenten: Cloudflare als edge/DNS/WAF/CDN, maar publicatie via R2/Workers Assets en aparte zoek- en mailarchitectuur.
- Verifieer actuele limieten vóór uitrol: Pages Free 500 builds/maand en 20.000 bestanden/site; Workers Free 100.000 requests/dag; D1 Free 5 miljoen rows read/dag en 100.000 writes/dag. Zet spending limits en alerts in.
- Zoekindex is afgeleid data; houd de bron en een herbouwroute vast. Split de index of ga naar een externe zoekservice bij echte behoefte aan facetten, ranking of frisheid.

## E-mail

- Transactional mailprovider via een edge-function.
- Abonnees in een kleine database; digest via een geplande taak.
- Gebruik een outbox met idempotency, webhooks, suppression en retry; behandelt "200 OK" niet als levering.
- Toestemming, doel, bewaartermijn en eenvoudige uitcheck vooraf regelen.
- Cloudflare Email Routing is inbound; Email Sending is beperkt/beta. Voor een grote lijst is een gespecialiseerde ESP meestal praktischer; verifieer data-locatie en leveringskenmerken.

## Betrouwbaarheid en beheer

- Build- en deploy-status bewaken; data-freshness en fouten loggen.
- Raw data en database back-uppen; herhaalbare builds.
- Secrets alleen via GitHub Actions/Cloudflare, nooit in de repo.
- Privacy en security headers vanaf dag één; minimaal verzamelen.
