# Colofon

duiding.tech is an open-source project that collects, compares and enriches
public Dutch political data — Tweede Kamer motions, Kiesraad election
results, Staatsblad legislation, and others listed in `docs/roadmap.md` — so
that readers can see context that no single underlying source makes
visible. The full mission is in `docs/mission.md`.

## Source and methodology

The complete source code, data snapshots and automation workflows are
available in the repository. The code is licensed under AGPL-3.0-only; see
`LICENSING.md` for the full matrix (code, prose and data are each under
their own license).

Every derived figure on the site is anchored to a source URL and a
snapshot date; this is enforced at CI level by `check:traceability`. If a
number on the site is ever unclear, the originating data file under
`apps/politiek/src/data/` carries the exact timestamp of when the source
was last read.

## No endorsement

duiding.tech is independent. It is not operated by, affiliated with or
endorsed by the Tweede Kamer, any political party, any news organisation
or any government body. The Tweede Kamer data it ingests is public data
redistributed under its own terms.

## Transparency about how this site is built

A substantial part of the engineering work in this repository is produced
through AI-assisted development. The project discipline in `AGENTS.md`
requires human approval for any merge, deploy, DNS, secrets or analytics
change, and for any edit to policy files. Agent-authored pull requests
are labelled `agent-authored` and go through the same review as human
pull requests. The repository's commit history, PR trail and review
comments are public; readers who want to verify how a particular piece
of the site was built can trace it there.

## Corrections

If you find a factual error on the site — a claim that doesn't match the
underlying data, a broken link to a source document, a political actor
misattributed — open an issue in the repository with the URL of the page
and what you believe is wrong. Corrections go through the same review
discipline as any other change.
