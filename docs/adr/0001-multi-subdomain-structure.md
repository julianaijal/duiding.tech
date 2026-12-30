# ADR 0001 — Domain and repo structure for multiple subjects

- Status: **SUPERSEDED by DEC-007** (30-12-2026) for the consumer-facing URL only; the repo structure (monorepo, `apps/politiek`, Pages per app) still holds.
- Date: 2026-12-16

> DEC-007 (see `docs/roadmap.md`) moves the consumer-facing URL from
> the `politiek.duiding.tech` subdomain of the umbrella brand to the
> exact-match `politiekeduiding.nl`, because this project has only one
> vertical, the umbrella has no brand equity to spread, and an
> exact-match `.nl` is a stronger signal for Dutch naslag-traffic.
> `duiding.tech` is kept as the engineering identity (repo, CF
> account, CI). The monorepo / `apps/politiek` / Pages-per-app parts
> of this ADR are unaffected; only point 1–2 (umbrella + subdomain
> per subject) are reversed.

## Context

`duiding.tech` is a brand domain for multiple future subjects. The first project is political information, possibly at `politiek.duiding.tech`; that subdomain could later get a different subject. We want one place for documentation and conventions, without one project blocking the others or vice versa.

## Decision

1. `duiding.tech` is the brand/umbrella. The apex stays light: a starting point/portal or redirects, no large content.
2. Each subject gets its own subdomain and its own publication, e.g. `politiek.duiding.tech`. A subdomain is the standard, not an obligation; later a brand or public body may get its own domain.
3. There is one umbrella repo with `apps/` and `packages/`. Each app is independently buildable and deployable.
4. Cloudflare: one project per app, e.g. Pages with root directory at `apps/politiek`, each with its own subdomain. Dynamic parts such as sign-up and email come later in a Worker/function within that app.
5. Politics first as `apps/politiek`.
6. Data: a small canonical catch-all for "source, document/message, date, status". App-specific models remain allowed. Don't start a fully generic model for all subjects.
7. Decisions that last are recorded as ADRs; the roadmap and conventions are in `docs/`.

## Alternatives

- One app on the apex: too narrow for a brand with multiple subjects; migrating later is expensive.
- Separate repo per subject: more isolation and less cohesion, but more repetition of configuration and conventions.
- All subjects in one deploy: scales poorly and ties the lifespan and risk of apps together.

## Consequences

Pros: isolation per subject, shared design/data where useful, one place for documentation.
Costs: multiple Cloudflare projects and DNS records; shared packages deliberately maintained; a monorepo can grow.
Risk: too much abstraction too early. Limit it by not forcing a data model and keeping apps independent.
Revision: split into separate repos if two apps develop independently and shared packages cost more than they're worth.

## Non-goal

- A generic platform for all possible government data.
- Everything in one deploy or one database.