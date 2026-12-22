# Deploy: Cloudflare Pages + Transip domain

Goal: publish the static app in `apps/politiek` on `politiek.duiding.tech`.
This document describes both routes: DNS at Transip (fast) or DNS at Cloudflare
(more Cloudflare features). For this domain route B (Cloudflare DNS) is used;
route A remains for reference and if you ever roll back.

## Current status (2026-12-17)

The canonical live URL is `https://politiek.duiding.tech` (HTTP 200, Cloudflare).
`https://politiek-duiding.pages.dev` serves a 301 to the custom domain,
including path and querystring. That redirect is in
`apps/politiek/functions/_middleware.js`; it was tested locally with `wrangler pages
dev` and checked live on the root and a detail page.

The DNS of `duiding.tech` is at Cloudflare (`alice.ns.cloudflare.com`,
`konnor.ns.cloudflare.com`); Transip remains registrar. MX `10 duiding.tech`
and SPF `v=spf1 ~all` are in place. The 250-motion snapshot is from 16 December 2026
(67170 motions in the source). Every motion has a detail page at
`/moties/[nummer]/` in the build. The Pages API via the MCP gives 403; via the
Wrangler-oauth-token the project can be read and a deployment retried.

After the recent merges the live site has been checked: the home page has
WebSite/Organization structured data, the detail page `2026Z29096` has the
full title plus CreativeWork/BreadcrumbList, the sitemap has 254 URLs
and robots points to the sitemap. The `site-qa` live check now checks this
automatically once `SITE_URL` is set.

### Status as of 16-12 (historical)

There is already a Cloudflare Pages project `politiek-duiding`:
https://politiek-duiding.pages.dev returns HTTP 200 and is now a short
explanation page on `/`. The 250 most recent real motions are on `/overzicht/`
(A setup, sober/editorial, with the calm of B) and `/actueel/` (simpler
list). `/overzicht.html` redirects to `/overzicht/`, and `/overzicht-v2` and
`/overzicht-v2.html` redirect there. The real data page is at
https://politiek-duiding.pages.dev/actueel. The 250-motion and vote
version is live after commit `0f5df61`; deployment `8fe4a9c3` contains that
version. The real-data version was live earlier after commit `90601b1`.
(250 motions, snapshot 16-12-2026, 67170 in the source.) On that date
`politiek.duiding.tech` did not resolve yet; DNS was not set up.

## Deploy fix (2026-12-16)

The Pages build used `NODE_VERSION=20.20.0`; Astro 7.5.2 requires
`>=22.23.4` and stopped because of that. I set `NODE_VERSION=22.24.0` for
production and preview and retried deployment `871ad79a`. Build and
deploy are green; the live `/overzicht` has the filter fix. In subsequent
builds that Node version must stay.

## Prerequisites

- Repo `julianijal/duiding.tech`, app in `apps/politiek`.
- Node 22.24.0 is required for Astro 7.5.2 (`>=22.23.4`). Set
  `NODE_VERSION=22.24.0` in the Cloudflare Pages production and preview build
  settings; otherwise the platform falls back to an older Node and the build fails with "Node.js v20... is not supported by Astro".
- Cloudflare account with access to the account and, if needed, Pages/WR
  and Zones permissions.
- Access to DNS at Transip (dashboard or API), or someone who can make those
  changes.
- No passwords or tokens in this repo or in chat.

## Route A: DNS stays at Transip (recommended if there is e-mail on the domain)

1. Cloudflare: Workers & Pages -> Create -> Pages -> Connect to Git.
2. Choose repo `julianijal/duiding.tech`, branch `main`.
3. Set:
   - Root directory: `apps/politiek`
   - Build command: `npm run build`
   - Build output: `dist`
   - Framework: Astro
     - Node version: 22
4. The project `politiek-duiding` already exists; the v2 design is at
   https://politiek-duiding.pages.dev/overzicht. Confirm that root `apps/politiek`,
   build `npm run build` and output `dist` are the right deployment.
   `/overzicht.html` and `/overzicht-v2*` redirect to `/overzicht`.
5. Add custom domain: `politiek.duiding.tech`.
   Cloudflare shows the required CNAME (for example to the
   `<project>.pages.dev` host).
6. At Transip: DNS -> CNAME `politiek` -> that target.
   Remove any existing A/AAAA/CNAME records for `politiek`
   that conflict with this target. Set TTL to 300 seconds.
7. Wait until Cloudflare has completed the domain verification/HTTPS.
8. Test: `https://politiek.duiding.tech`, the HTTPS redirect, and a few
   static assets. Check that the preview deployment works.

Note: with DNS outside Cloudflare you get Pages hosting, but not
automatically Cloudflare's WAF/rate-limiting/proxy for that subdomain.
The security headers in `public/_headers` still work; Cloudflare edge
policy applies only when DNS is in Cloudflare (route B).

## Route B: DNS to Cloudflare (for Cloudflare WAF/CDN)

Use this only if you deliberately want Cloudflare as DNS/CDN and can take
over the e-mail records completely. The domain stays at Transip
as registrar; you only change the nameservers.

1. Cloudflare: Add a site -> `duiding.tech`, plan Free.
   Note the two nameservers Cloudflare shows.
2. Transip: export/make a backup of all DNS records.
   Lower the TTL to 300 seconds.
3. Transip: replace the nameservers with those of Cloudflare.
   The registrar and the domain stay at Transip.
4. Cloudflare: create all records, in particular:
   - MX records for your mail (if they exist)
   - TXT for SPF, and DKIM/DMARC as in use at your end
   - A/AAAA or CNAME for `www` and any other subdomains
   - `politiek` -> CNAME to the Cloudflare Pages target
5. Wait until the zone is active (can take 1–24 hours).
6. Cloudflare: create the Pages project as in route A, add the custom domain
   and set the record to proxied (orange cloud).
7. Test: site, HTTPS, and especially e-mail within/without. If there are
   mail problems: roll the nameservers back to Transip and set the
   records up again.

Important: Cloudflare Email Routing is for receiving mail. It is
not a replacement for an existing mailbox or your MX setup.
Do not use Email Routing to "take over" existing mail without first
verifying the original MX/records.

## Build and environment

- Build command: `npm run build`
- Output: `dist`
- Root directory: `apps/politiek`
- No build secrets needed for the static site.
- Later for dynamic parts (sign-up/e-mail): secrets in
  Cloudflare (Workers/Pages), not in the repo.
- Node 22.24.0 is required for Astro 7.5.2 (`>=22.23.4`). Set
  `NODE_VERSION=22.24.0` in the Cloudflare Pages production and preview build
  settings; otherwise the platform falls back to an older Node and the build fails with "Node.js v20... is not supported by Astro".

## Safe rollout

- First a preview deployment on a non-production branch;
- then index the live pages once the content and legal texts
  (privacy, cookie/policy) are ready. No `noindex` on production pages.
- `_headers` contains CSP in report-only; then start with a strict
  CSP after testing. Only enable HSTS once all subdomains have HTTPS.
- Keep rollback possible: remove the custom domain/CNAME or
  deploy back to the previous version.
- Monitoring: build status, uptime, HTTPS errors, and later e-mail
  bounces/complaints.

## Deploy review after a deploy

After deploying a commit and running `npm run build` in `apps/politiek`:

```bash
npm --prefix apps/politiek run check:deploy
```

The check compares the live site with the local build:

- HTTP 200 and the expected texts on `/`, `/overzicht/`, `/actueel/`, `/privacy/`
  and a detail page.
- All `/moties/...` links on `/overzicht/` and `/actueel/` exist as pages.
  This catches the previous regression: 52 links to motions without a
  detail page.
- Sitemap and robots rules, the 301 from `politiek-duiding.pages.dev` to the
  custom domain, and the security headers (CSP is in report-only).
- Exit 1 on a problem. On a plain local server headers and the
  pages.dev redirect do not apply; those are then WARN and not a problem.

Before deploying, note the deployment ID or main hash of the current live
version. On FAIL: roll back via Cloudflare dashboard -> Workers & Pages ->
politiek-duiding -> Deployments -> the previous deployment -> Restore deployment
or Rollback. Then run `check:deploy` again.

Current status: the live site is still the old version without the `/actueel`
fix. `check:deploy` therefore reports 52 links to motions without a
detail page. After deploying `028dfd1` the check must be green on production.

## Troubleshooting

- **Cloudflare API 403 on Pages:** the linked Cloudflare token may only
  have read permissions. Create a token with
  `Account > Pages > Edit` (and on route B `Zone > DNS > Edit` /
  `Zone > Security > Edit`) and reconnect the connector.
- **CNAME conflict:** remove existing A/AAAA/CNAME for
  `politiek` that do not point to Pages.
- **Wrong root:** check that the build uses `apps/politiek` as
  root and `dist` as output; otherwise Cloudflare builds the repo root.
- **HTTPS/cert:** wait for certificate verification; do not force
  through firewall/caching. Check `curl -I https://...`.
- **DNS not visible:** TTL/propagation; check at Transip and
  with a DNS lookup.

## Rollback

- Remove the custom domain in Cloudflare or the CNAME at Transip.
- Roll back an earlier deployment in Cloudflare Pages.
- On route B: set the nameservers back to Transip and restore the
  records; only after verifying that e-mail and the site work again
  within a short time.