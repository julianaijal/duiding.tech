# Deploy: Cloudflare Pages + Transip-domein

Doel: de statische app in `apps/politiek` publiceren op `politiek.duiding.tech`.
Dit document beschrijft beide routes: DNS bij Transip (snel) of DNS bij Cloudflare
(meer Cloudflare-features). Kies op basis van je e-mailopstelling.

## Huidige status (2026-12-17)

De publieke snapshot staat op `https://politiek-duiding.pages.dev` (HTTP 200).
Het custom domein `politiek.duiding.tech` is nog niet geactiveerd: er is geen
bekende CNAME/A-record naar de Pages-project en de Cloudflare-domeininstelling
is niet geverifieerd. De DNS van `duiding.tech` zit nog bij Transip
(`ns1.transip.nl`, `ns2.transip.eu`); MX `10 duiding.tech` en SPF
`v=spf1 ~all` staan er. Voeg daar een `politiek`-record toe en configureer het
domein in Cloudflare Pages; certificaat en redirecten zijn dan nog niet
bewezen.

De 250-motie snapshot is van 16 december 2026 (67170 moties in de bron). Elke
motie heeft een detailpagina op `/moties/[nummer]/` in de build. De
Pages-API via de MCP geeft 403; via de Wrangler-oauth-token kan het project
lezen en een deployment opnieuw geprobeerd worden. Deployment `871ad79a` is
de laatste bekende buildvolgorde; daarna volgden de v3 en de root-redirect.

Na de recente merges is de Pages-preview gecontroleerd: de home heeft
WebSite/Organization structured data, de detailpagina `2026Z29096` heeft de
volledige titel plus CreativeWork/BreadcrumbList, de sitemap heeft 254 URLs
en robots wijst naar de sitemap. De `site-qa`-live-check controleert dit nu
automatisch zodra `SITE_URL` is ingesteld.

Het custom domein blijft de openstaande publiceerstap: geen CNAME/A-record
naar de Pages-project is bekend en de Cloudflare-domeininstelling is niet
geverifieerd. De DNS van `duiding.tech` zit nog bij Transip
(`ns1.transip.nl`, `ns2.transip.eu`); MX `10 duiding.tech` en SPF
`v=spf1 ~all` staan er.

## Vervolgacties voor het custom domein (menselijk)

1. Cloudflare: Pages → `politiek-duiding` → Custom domains → Add a domain →
   `politiek.duiding.tech`. Cloudflare toont de benodigde CNAME-target.
2. Transip: DNS → voeg een CNAME `politiek` toe naar die target. Verwijder
   eventuele bestaande A/AAAA/CNAME voor `politiek` die met dit doel conflteren.
   TTL 300 seconden.
3. Wachten tot Cloudflare het domein en certificaat verifieert. Dit kan
   enkele minuten tot een paar uur duren; forceer niet.
4. Test: `curl -I https://politiek.duiding.tech/`, een detailpagina en
   `/sitemap.xml`. Verwacht HTTP 200 en de gestructureerde data/sitemap uit
   de live-check.
5. Blijf de custom domain in Cloudflare zetten als het niet direct werkt;
   verwijder hem niet voordat e-mail en andere subdomeinen gecontroleerd zijn.

Let op: met DNS buiten Cloudflare krijg je Pages-hosting, maar niet
automatisch Cloudflare's WAF/rate-limiting/proxy voor dat subdomein. De
security headers in `public/_headers` werken wel; Cloudflare-edge beleid
geldt pas als de DNS in Cloudflare zit (route B).

### Status per 16-12 (historisch)

Er is al een Cloudflare Pages-project `politiek-duiding`:
https://politiek-duiding.pages.dev geeft HTTP 200 en is nu een korte
uitlegpagina op `/`. De 250 meest recente echte moties staan op `/overzicht/`
(A-opzet, nuchter/editorial, met de rust van B) en `/actueel/` (eenvoudiger
lijst). `/overzicht.html` redirect naar `/overzicht/`, en `/overzicht-v2` en
`/overzicht-v2.html` redirecten daarnaar. De echte datapagina staat op
https://politiek-duiding.pages.dev/actueel. De 250-motie- en
stemmingversie is live na commit `0f5df61`; deployment `8fe4a9c3` bevat die
versie. De real-data versie was eerder live na commit `90601b1`.
(250 moties, snapshot 16-12-2026, 67170 in de bron). Op die datum
`politiek.duiding.tech` loste nog niet op; DNS was nog niet ingesteld.

## Deploy-fix (2026-12-16)

De Pages-build gebruikte `NODE_VERSION=20.20.0`; Astro 7.5.2 vereist
`>=22.23.4` en stopte daardoor. Ik heb `NODE_VERSION=22.24.0` ingesteld voor
production en preview en deployment `871ad79a` opnieuw geprobeerd. Build en
deploy zijn groen; de live `/overzicht` heeft de filterfix. Bij volgende
builds moet die Node-versie blijven staan.

## Voorwaarden

- Repo `julianijal/duiding.tech`, app in `apps/politiek`.
- Node 22.24.0 is vereist voor Astro 7.5.2 (`>=22.23.4`). Zet
  `NODE_VERSION=22.24.0` in de Cloudflare Pages production- en preview-build
  instellingen; anders valt het platform terug naar een oude Node en faalt de
  build met "Node.js v20... is not supported by Astro".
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
- Node 22.24.0 is vereist voor Astro 7.5.2 (`>=22.23.4`). Zet
  `NODE_VERSION=22.24.0` in de Cloudflare Pages production- en preview-build
  instellingen; anders valt het platform terug naar een oude Node en faalt de
  build met "Node.js v20... is not supported by Astro".

## Veilige uitrol

- Eerst een preview-deployment op een niet-productiebranch;
- daarna de live pagina's indexeren zodra inhoud en juridische teksten
  (privacy, cookie/beleid) klaar zijn. Geen `noindex` op productiepagina's.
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
