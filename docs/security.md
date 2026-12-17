# Security baseline — publieke site en e-mailalerts

Scope: publieke, vooral read-only informatiesite; eventueel aanmelden en e-mailalerts; Cloudflare; klein team; EU/Nederlandse gebruikers. Dit is geen juridisch advies.

## Belangrijkste risico's

- Admin-account takeover, lekkage van abonnee-PII, supply-chain-compromis, e-mail-abuse/list bombing, DDoS/app-uitputting, content-defacement, subdomain takeover en een GDPR-incident.
- Politieke voorkeur kan een bijzondere categorie persoonsgegevens zijn als die wordt afgeleid; overweeg extra bescherming.
- De grootste hefboom is vaak minder accounts en minder data, niet meer technische maatregelen.

## Must-have nu

1. **HTTPS en cookies:** HTTPS overal; HSTS pas na zorgvuldige uitrol; cookies met `Secure`, `HttpOnly`, `SameSite` en waar passend `__Host-`; `X-Content-Type-Options: nosniff`; `Referrer-Policy`; `frame-ancestors`/`X-Frame-Options`; `Permissions-Policy`; begin met CSP in report-only.
2. **Cloudflare vooraf:** proxied DNS, automatische DDoS-mitigatie, managed WAF-rules, rate limiting op aanmelden/abonneren, Bot Fight Mode alleen na test, Turnstile op gevoelige formulieren. Origin niet direct bereikbaar. Verifieer de actuele planlimieten; gratis plan heeft beperkte rules.
3. **Admin en redactie:** apart hostniet, achter Cloudflare Access; passkeys/hardware-sleutel of sterke phishing-resistant MFA; unieke accounts, minimale rechten, geen gedeelde adminaccounts, auditlog. Geen publiek adminpanel.
4. **Secrets en CI/CD:** geen secrets in de repo; Workers secrets/platform; GitHub OIDC in plaats van lange tokens; scoped tokens; branch protection en required reviews; secret scanning/push protection; artefacten uit productie-ID's leiden.
5. **Afhankelijkheden:** lockfiles committen, `npm ci`/frozen installs, review van lockfile-diffs, Dependabot/Renovate, dependency review, install scripts waar mogelijk uit, monitoring van advisories. Pinning alleen is onvoldoende; je moet snel kunnen roteren.
6. **Applicatie:** parameterized queries/prepared statements, allowlists voor sort/filter/identifiers, output encoding, geen `innerHTML`/vergiftigde HTML; CSRF-tokens of double-submit, `SameSite`, geen state-changing GET, Origin/Referer als extra. WAF is geen vervanging voor correcte logica.
7. **PII en GDPR:** minimaal verzamelen (e-mail, consent, voorkeur), doelbinding, double opt-in, bewijs van toestemming (tekst/version/tijd/bron), bewaartermijnen, verwijdering/DSAR, DPA's en subprocessorlijst, transfer-mechanisme, incidentplan. Politieke voorkeur mogelijk bijzonder; juridische toets.
8. **Back-ups en herstel:** database, uploads, configuratie en lijsten; 3-2-1; onafhankelijke/immutable kop; versleuteling; aparte credentials; monitoring; minstens één echte restore-test; runbook. D1 Time Travel is beperkt; KV/R2 hebben eigen strategieën.
9. **Logging en monitoring:** gestructureerde logs met event, tijd, pseudoniem/actor, request-id, route-template en status; geen secrets, tokens, sessie-ID's of onnodige PII; redactie/hash; bewaartermijn; alerts op login-falen, WAF/abuse, e-mail-bounce/complaint, back-upfalen en certificaten; incidentrunbook.
10. **E-mailauthenticatie en uitcheck:** SPF, DKIM en DMARC (begin `p=none` met reporting, daarna `quarantine`/`reject` na monitoring); verzenddomein/subdomein; double opt-in; one-click unsubscribe (RFC 8058); bounce/complaint-webhooks; suppression; geen gekochte lijsten; geen marketing en transactie in dezelfde stream.
11. **DNS en subdomeinen:** inventaris; geen wildcard tenzij nodig; geen wildcard CNAME naar weggevallen diensten; Certificate-Transparency-monitoring; CAA/DNSSEC waar passend; admin niet op een willekeurig subdomein; cookies/CSP niet te breed.

## Should

- Stricte CSP na report-only-tuning, object-src `none`, base-uri `none`, frame-ancestors expliciet; Trusted Types waar ondersteund.
- Passkeys voor admins/redacteurs; magic link/OTP voor abonnementen als dat nodig is, met recovery-design.
- Sterkere supply chain: SBOM, artifact attestatie, ephemeral runners, dependency review als merge-block.
- Sterkere backup/restore met expliciete RPO/RTO en regelmatige restore-testen.
- Aanvullende WAF/custom rules als de basis niet volstaat; planlimieten verifiëren.
- DPIA/privacy-impactassessment als het risico het vraagt; juridische review.

## Later of alleen bij hogere risico's

- Volledig CMS, comments, profielen of complexe accounts: dan stijgen authz, CSRF, XSS, audit en DPIA-risico's; dit bewust beslissen, niet standaard toevoegen.
- Eigen mailinfrastructuur alleen bij grote schaal of specifieke deliverability; een gespecialiseerde ESP is meestal praktischer.

## Cloudflare-specifiek

- Bepaal of `politiek.duiding.tech` in dezelfde zone als `duiding.tech` hoort of een aparte zone; dat beïnvloedt WAF, routes, certificaten, cookies en billing. Een apex-route vangt een subdomein niet automatisch af.
- Verifieer actuele limieten: Pages Free 500 builds/maand, 20.000 bestanden/site, 25 MiB/bestand; Workers Free 100.000 requests/dag en 10 ms CPU; D1 Free 5 miljoen rows read/dag, 100.000 writes/dag en 500 MB. Gebruik Paid/spending limits bij groei.
- Zet spending limits, budget alerts en alerting in; een loop of misconfiguratie kan kosten veroorzaken.
- WAF is geen applicatielogica; free-planregels zijn beperkt. Gebruik managed rules, rate limiting en monitoring; test false positives.
- Admin/staging niet open op het internet; gebruik Access, service tokens en aparte domeinen.
- `Email Routing` is inbound; `Email Sending` is beperkt/beta en niet geschikt als standaard voor een grote lijst. Voor abonnees is een ESP meestal praktischer. Verifieer current limits en data-locatie.

## E-mail: architectuur en deliverability

- Architectuur: Workers API + D1/Postgres + Queues + geplande taak. Bewaar een outboxrij per ontvanger/campagne met unieke idempotency-key; claim atomair, retry met backoff/jitter, DLQ, webhookverificatie en idempotent verwerking. Een cron nooit over een miljoen rijen lussen.
- Double opt-in: toevallige, single-use, gehashte token met expiry; pending is niet campaign-eligible; bevestiging atomair.
- Uitcheck: bodylink plus `List-Unsubscribe`/one-click POST (RFC 8058), direct en idempotent.
- Bounces/complaints: hard bounce meteen suppressie, soft bounce beperkt retries daarna, complaint direct suppressie en onderzoek; houd drempel laag.
- Levering: één SPF per verzenddomein, DKIM overal, DMARC vanaf `p=none` met reporting naar `quarantine`/`reject`; warm beginnen met lage volumes, subcorpus en pas opschalen; warm een verzenddomein/subdomein apart.
- Provider: Postmark (transactional deliverability/streams) of Resend (DX); SES is goedkoop op schaal maar meer operatie; Brevo is marketinggericht; Cloudflare Email Sending is mogelijk maar beperkt/beta. Check data-locatie: Resend slaat data in de VS op, een EU-regio controleert alleen het verzenden; dat is relevant voor een publieke dienst.
- Faalmoden: provider-outage (queue/retry, statusalert, voorzichtige failover), quota (monitor, vroeg verhogen, backoff/circuit breaker), dubbelzinnige webhooks (idempotent), verloren/webhook-orde (event store + reconcile), cron-overlapt (locks/leases), DNS/auth-brekage (monitoring/pre-send checks), list bombing (rate limits/CAPTCHA/pending-only).
- GDPR: toestemming voor nieuws/ marketing (in NL ook Telecommunicatiewet), transitorische serviceberichten hebben een andere grondslag; bewaar alleen wat nodig is; DPAs; verwijdering/DSAR; incidentplan; juridische review.

## Wat je niet doet

- Geen publiek adminpanel en geen wildcard DNS zonder beheer.
- Geen secrets in frontend of repo.
- Geen WAF als vervanging voor correcte applicatielogica.
- Geen marketing zonder toestemming en geen éénstream mailing voor transactie en marketing.
- Geen back-up zonder geteste restore.

## Verificatie (2026-12-16)

- Secret scan over 33 commits en `HEAD`: 0 hits voor GitHub/Stripe/Slack tokens,
  JWT's, private keys en hardcoded token/secret/password-toewijzingen. Geen
  `.env`, key- of secret-bestanden gevolgd. Alleen documenten noemen het
  principe "geen secrets", zonder waarden.
- `npm audit --omit=dev`: 0 vulnerabilities na Astro 7.5.2 en de overrides voor
  `css-what` en `esbuild`. Volledige audit toont nog 9 high advisories in
  dev-only QA-tooling; die worden niet in de statische build gebracht.
- Build met Node 22.24.0; axe-core 0 violations en 0 incomplete op `/overzicht`
  en `/actueel`; pa11y 0 issues op de placeholder, het design en `/actueel`.
- GitHub Actions `site-qa` groen: `static`, `a11y`, `live` en
  `legacy-redirect`. De live-job controleert de custom URL;
  `legacy-redirect` controleert de 301 van `politiek-duiding.pages.dev` naar
  het custom domein.
