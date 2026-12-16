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

## E-mail

- Transactional mailprovider via een edge-function.
- Abonnees in een kleine database; digest via een geplande taak.
- Toestemming, doel, bewaartermijn en eenvoudige uitcheck vooraf regelen.

## Betrouwbaarheid en beheer

- Build- en deploy-status bewaken; data-freshness en fouten loggen.
- Raw data en database back-uppen; herhaalbare builds.
- Secrets alleen via GitHub Actions/Cloudflare, nooit in de repo.
- Privacy en security headers vanaf dag één; minimaal verzamelen.
