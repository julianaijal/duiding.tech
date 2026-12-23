# Security baseline — public site and email alerts

Scope: public, mostly read-only information site; optionally sign-up and email
alerts; Cloudflare; small team; EU/Dutch users. This is not legal advice.

## Key risks

- Account takeover of admin accounts, leakage of subscriber PII, supply-chain
compromise, email abuse/list bombing, DDoS/application exhaustion, content
defacement, subdomain takeover and a GDPR incident.
- Political preference may be a special category of personal data if derived from
it; consider extra protection.
- The biggest lever is often fewer accounts and less data, not more technical
measures.

## Must-have now

1. **HTTPS and cookies:** HTTPS everywhere; HSTS only after careful rollout;
cookies with `Secure`, `HttpOnly`, `SameSite` and `__Host-` where
appropriate; `X-Content-Type-Options: nosniff`; `Referrer-Policy`;
`frame-ancestors`/`X-Frame-Options`; `Permissions-Policy`; start with CSP in
report-only.
2. **Cloudflare upfront:** proxied DNS, automatic DDoS mitigation, managed WAF
rules, rate limiting on sign-up/subscription, Bot Fight Mode only after
testing, Turnstile on sensitive forms. Origin not directly reachable. Verify
current plan limits; the free plan has limited rules.
3. **Admin and redaction:** no separate host, behind Cloudflare Access;
passkeys/hardware key or strong phishing-resistant MFA; unique accounts,
least privileges, no shared admin accounts, audit log. No public admin panel.
4. **Secrets and CI/CD:** no secrets in the repo; Workers secrets/platform; GitHub
OIDC instead of long-lived tokens; scoped tokens; branch protection and
required reviews; secret scanning/push protection; artifacts derived from
production IDs.
5. **Dependencies:** commit lockfiles, `npm ci`/frozen installs, review of lockfile
diffs, Dependabot/Renovate, dependency review, install scripts off where
possible, monitoring of advisories. Pinning alone is not enough; you must be
able to rotate quickly.
6. **Application:** parameterized queries/prepared statements, allowlists for
sort/filter/identifiers, output encoding, no `innerHTML`/poisoned HTML; CSRF
tokens or double-submit, `SameSite`, no state-changing GET, Origin/Referer as
extra. WAF is no replacement for correct logic.
7. **PII and GDPR:** collect minimally (email, consent, preference), purpose
limitation, double opt-in, proof of consent (text/version/time/source),
retention periods, deletion/DSAR, DPAs and subprocessor list, transfer
mechanism, incident plan. Political preference may be special; legal review.
8. **Backups and recovery:** database, uploads, configuration and lists; 3-2-1;
independent/immutable copy; encryption; separate credentials; monitoring; at
least one real restore test; runbook. D1 Time Travel is limited; KV/R2 have
their own strategies.
9. **Logging and monitoring:** structured logs with event, time, pseudonym/actor,
request ID, route template and status; no secrets, tokens, session IDs or
unnecessary PII; redaction/hashing; retention; alerts on login failures,
WAF/abuse, email bounce/complaint, backup failure and certificates; incident
runbook.
10. **Email authentication and unsubscribe:** SPF, DKIM and DMARC (start with
`p=none` with reporting, then `quarantine`/`reject` after monitoring);
sending domain/subdomain; double opt-in; one-click unsubscribe (RFC 8058);
bounce/complaint webhooks; suppression; no purchased lists; no marketing and
transaction in the same stream.
11. **DNS and subdomains:** inventory; no wildcard unless needed; no wildcard CNAME
to decommissioned services; Certificate Transparency monitoring; CAA/DNSSEC
where appropriate; admin not on an arbitrary subdomain; cookies/CSP not too
broad.

## Should

- Strict CSP after report-only tuning, `object-src` `none`, `base-uri` `none`,
explicit `frame-ancestors`; Trusted Types where supported.
- Passkeys for admins/editors; magic link/OTP for subscriptions if needed, with
recovery design.
- Stronger supply chain: SBOM, artifact attestation, ephemeral runners, dependency
review as a merge blocker.
- Stronger backup/restore with explicit RPO/RTO and regular restore tests.
- Additional WAF/custom rules if the baseline is insufficient; verify plan limits.
- DPIA/privacy impact assessment when the risk calls for it; legal review.

## Later or only at higher risk

- Full CMS, comments, profiles or complex accounts: then authz, CSRF, XSS, audit
and DPIA risks rise; decide this deliberately, do not add by default.
- Own mail infrastructure only at large scale or for specific deliverability; a
specialized ESP is usually more practical.

## Cloudflare-specific

- Determine whether `politiek.duiding.tech` belongs in the same zone as
`duiding.tech` or in a separate zone; that affects WAF, routes, certificates,
cookies and billing. An apex route does not automatically catch a subdomain.
- Verify current limits: Pages Free 500 builds/month, 20,000 files/site, 25
MiB/file; Workers Free 100,000 requests/day and 10 ms CPU; D1 Free 5 million
rows read/day, 100,000 writes/day and 500 MB. Use Paid/spending limits as you
grow.
- Set spending limits, budget alerts and alerting; a loop or misconfiguration can
cause costs.
- WAF is not application logic; free-plan rules are limited. Use managed rules,
rate limiting and monitoring; test false positives.
- Admin/staging not open on the internet; use Access, service tokens and separate
domains.
- `Email Routing` is inbound; `Email Sending` is limited/paid and not suitable as
a standard for a large list. For subscribers an ESP is usually more practical.
Verify current limits and data location.

## Email: architecture and deliverability

- Architecture: Workers API + D1/Postgres + Queues + scheduled task. Store one
outbox row per recipient/campaign with a unique idempotency key; claim
atomically, retry with backoff/jitter, DLQ, webhook verification and
idempotent processing. Never loop a cron over a million rows.
- Double opt-in: random, single-use, hashed token with expiry; pending is not
campaign-eligible; confirm atomically.
- Unsubscribe: body link plus `List-Unsubscribe`/one-click POST (RFC 8058), direct
and idempotent.
- Bounces/complaints: suppress hard bounces immediately, limited retries for soft
bounces afterwards, immediate suppression and investigation for complaints;
keep the threshold low.
- Delivery: one SPF per sending domain, DKIM everywhere, DMARC from `p=none` with
reporting to `quarantine`/`reject`; start with low volumes, a subcorpus and
scale up gradually; warm a sending domain/subdomain separately.
- Provider: Postmark (transactional deliverability/streams) or Resend (DX); SES is
cheap at scale but more operational; Brevo is marketing-focused; Cloudflare
Email Sending is possible but limited/paid. Check data location: Resend stores
data in the US, an EU region only checks sending; that matters for a public
service.
- Failure modes: provider outage (queue/retry, status alert, cautious failover),
quota (monitor, increase early, backoff/circuit breaker), ambiguous webhooks
(idempotent), lost webhooks/ordering (event store + reconcile), cron overlap
(locks/leases), DNS/auth breakage (monitoring/pre-send checks), list bombing
(rate limits/CAPTCHA/pending-only).
- GDPR: consent for news/marketing (in NL also the Telecommunications Act),
transactional service messages have a different basis; keep only what is
needed; DPAs; deletion/DSAR; incident plan; legal review.

## What not to do

- No public admin panel and no wildcard DNS without administration.
- No secrets in frontend or repo.
- No WAF as a replacement for correct application logic.
- No marketing without consent and no single-stream mailing for transaction and
marketing.
- No backup without a tested restore.

## Verification (2026-12-16)

- Secret scan over 33 commits and `HEAD`: 0 hits for GitHub/Stripe/Slack tokens,
JWTs, private keys and hardcoded token/secret/password assignments. No `.env`,
key or secret files followed. Only documents mention the principle “no
secrets”, without values.
- `npm audit --omit=dev`: 0 vulnerabilities after Astro 7.5.2 and the overrides
for `css-what` and `esbuild`. The full audit still shows 9 high advisories in
dev-only QA tooling; those are not brought into the static build.
- Build with Node 22.24.0; axe-core 0 violations and 0 incomplete on `/overzicht`
and `/actueel`; pa11y 0 issues on the placeholder, the design and `/actueel`.
- GitHub Actions `site-qa` green: `static`, `a11y`, `live` and `legacy-redirect`.
The live job checks the custom URL; `legacy-redirect` checks the 301 from
`politiek-duiding.pages.dev` to the custom domain.