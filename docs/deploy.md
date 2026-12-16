# Deploy: Cloudflare Pages + Transip-domein

Doel: de statische app in `apps/politiek` publiceren op `politiek.duiding.tech`.
Dit document beschrijft beide routes: DNS bij Transip (snel) of DNS bij Cloudflare
(meer Cloudflare-features). Kies op basis van je e-mailopstelling.

## Huidige status (2026-12-16)

Er is al een Cloudflare Pages-project `politiek-duiding`:
https://politiek-duiding.pages.dev geeft HTTP 200 met de Astro-placeholder
(`noindex`). De v2-design staat op https://politiek-duiding.pages.dev/overzicht;
`/overzicht.html`, `/overzicht-v2` en `/overzicht-v2.html` redirecten daarnaar.
De echte datapagina staat op https://politiek-duiding.pages.dev/actueel
(20 moties, snapshot 16-12-2026, 67.130 in de bron). Het custom domein
`politiek.duiding.tech` lost nog niet op; DNS is nog niet ingesteld. De
Pages-API via de MCP geeft 403, dus het project staat al in het dashboard; de
API kan ik hier niet aanpassen.

## Voorwaarden

- Repo `julianijal/duiding.tech`, app in `apps/politiek`.
- Node 22.24.0 is de aanbevolen buildversie. Deze project bouwt ook op
  Node 20.9, dus de engine-floor is `>=20.9.0` voor Cloudflare-compatibiliteit;
  gebruik 22.24.0 voor nieuwer werk.
- Cloudflare-account met toegang tot het account en, indien nodig, Pages/WR
  en Zones-rechten.
- Toegang tot de DNS bij Transip (dashboard of API), of iemand die die
  wijzigingen kunt uitvoeren.
- Geen wachtwoorden of tokens in deze repo of in chat.

## Route A: DNS blijft bij Transip (aanbevolen als er e-mail op het domein staat)

1. Cloudflare: Workers & Pages → Create → Pages → Connect to Git.
2. Kies repo `julianijal/duiding.tech`, branch `main`.
3. Stel in:
   - Root directory: `apps/politiek`
   - Build command: `npm run build`
   - Build output: `dist`
   - Framework: Astro
     - Node-version: 22
4. Het project `politiek-duiding` bestaat al; de v2-design staat op
   https://politiek-duiding.pages.dev/overzicht. Bevestig dat root `apps/politiek`,
   build `npm run build` en output `dist` het juiste deployment zijn.
   `/overzicht.html` en `/overzicht-v2*` redirecten naar `/overzicht`.
5. Voeg custom domain toe: `politiek.duiding.tech`.
   Cloudflare toont de benodigde CNAME (bijvoorbeeld naar de
   `<project>.pages.dev`-host).
6. Bij Transip: DNS → CNAME `politiek` → die target.
   Verwijder eventuele bestaande A/AAAA/CNAME-records voor `politiek`
   die met dit doel conflteren. Stel TTL op 300 seconden.
7. Wachten tot Cloudflare de domeinverificatie/HTTPS rond heeft.
8. Test: `https://politiek.duiding.tech`, HTTPS-redirect, en een paar
   statische assets. Controleer of de preview-deployment werkt.

Let op: met DNS buiten Cloudflare krijg je Pages-hosting, maar niet
automatisch Cloudflare's WAF/rate-limiting/proxy voor dat subdomein.
De security headers in `public/_headers` werken wel; Cloudflare-edge
beleid geldt pas als de DNS in Cloudflare zit (route B).

## Route B: DNS naar Cloudflare (voor Cloudflare-WAF/CDN)

Gebruik dit alleen als je bewust Cloudflare als DNS/CDN wilt en de
e-mailrecords volledig kunt overnemen. Het domein blijft bij Transip
als registrar; je wijzigt alleen de nameservers.

1. Cloudflare: Add a site → `duiding.tech`, plan Free.
   Noteer de twee nameservers die Cloudflare toont.
2. Transip: exporteer/maak een backup van alle DNS-records.
   Verlaag de TTL naar 300 seconden.
3. Transip: vervang de nameservers door die van Cloudflare.
   De registrar en het domein blijven bij Transip.
4. Cloudflare: maak alle records aan, met name:
   - MX-records voor je mail (als die bestaan)
   - TXT voor SPF, en DKIM/DMARC zoals bij jou in gebruik
   - A/AAAA of CNAME voor `www` en eventuele andere subdomeinen
   - `politiek` → CNAME naar de Cloudflare-Pages-target
5. Wachten tot de zone actief is (kan 1–24 uur duren).
6. Cloudflare: Pages-project aanmaken zoals in route A, custom domain
   toevoegen, en de record op proxied (oranje wolk) zetten.
7. Test: site, HTTPS, en vooral e-mail binnen/uit. Bij mailproblemen:
   nameservers terugdraaien naar Transip en records opnieuw instellen.

Belangrijk: Cloudflare Email Routing is voor ontvangen mail. Het is
geen vervanging voor een bestaande mailbox of je MX-instelling.
Gebruik geen Email Routing om bestaande mail "over te nemen" zonder
de originele MX/records eerst te verifiëren.

## Build en milieu

- Build command: `npm run build`
- Output: `dist`
- Root directory: `apps/politiek`
- Geen build-secrets nodig voor de statische site.
- Later bij dynamische onderdelen (aanmelden/e-mail): secrets in
  Cloudflare (Workers/Pages), niet in de repo.
- Node 22.24.0 is aanbevolen; Node 20.9 is hier ook getest en gebouwd.
  Astro 7.5.2 werkt in deze app op beide. De engine-floor is `>=20.9.0` voor
  Cloudflare-compatibiliteit; gebruik 22.24.0 voor nieuwer werk.

## Veilige uitrol

- Eerst een preview-deployment op een niet-productiebranch of
- `noindex` op de placeholderpagina; pas na inhoud en juridische
  teksten (privacy, cookie/beleid) indexeren.
- `_headers` bevat CSP in report-only; start daarna met een strakke
  CSP na testen. Pas HSTS pas in als alle subdomeinen HTTPS kennen.
- Houd de rollback mogelijk: verwijder de custom domain/CNAME of
  deploy terug naar de vorige versie.
- Monitoring: build-status, uptime, HTTPS-fouten, en later e-mail-
  bounces/complaints.

## Troubleshooting

- **Cloudflare API 403 bij Pages:** de gekoppelde Cloudflare-token
  heeft mogelijk alleen leesrechten. Maak een token met
  `Account > Pages > Edit` (en bij route B `Zone > DNS > Edit`/
  `Zone > Security > Edit`) en herconnect de connector.
- **CNAME-conflict:** verwijder bestaande A/AAAA/CNAME voor
  `politiek` die niet naar Pages wijzen.
- **Verkeerde root:** controleer dat de build `apps/politiek` als
  root gebruikt en `dist` als output; anders bouwt Cloudflare de
  repo-root.
- **HTTPS/ cert:** wacht op certificaatverificatie; forceer niet
  door firewall/caching. Controleer `curl -I https://...`.
- **DNS niet zichtbaar:** TTL/propagatie; controleer bij Transip en
  met een DNS-lookup.

## Rollback

- Verwijder de custom domain in Cloudflare of de CNAME bij Transip.
- Maak een eerdere deploy terug in Cloudflare Pages.
- Bij route B: nameservers terugzetten naar Transip en records
  herstellen; dit alleen na het verifiëren dat e-mail en site
  binnen korte tijd weer werken.
