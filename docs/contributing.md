# Contributing and conventions

## Branches

- `feat/<subject>-short-description` for new functionality
- `fix/<subject>-short-description` for corrections
- `docs/...` for documentation
- `chore/...` for maintenance and configuration

Use the app as scope where applicable, e.g. `feat/politiek-tekstopsommen-toevoegen`.

## Commits

Use Conventional Commits: `type(scope): description`.

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`.

Examples:

- `docs(adr): record the domain and repo structure`
- `feat(politiek): add filtering by date`
- `fix(politiek): correct a motion's wrong date`

Write the description in English, with Dutch user-facing text where needed;
keep it consistent. Explain why in the body, not only what.

### Atomic commits

One commit = one reason. No combination of a fix, a new feature and
dependency updates in the same commit. Tests and docs may go with the
change they cover; a standalone test or documentation is its own commit.
When in doubt: split smaller. If a commit is already pushed and must be
split, history rewrite/force-push only with explicit approval.

## Pull requests

Every PR follows `.github/pull_request_template.md`. Fill every field. The
top block stays ≤10 lines; design, test plan and rationale go inside the
`<details>` block at the bottom. Put the single reviewer action in the
`Required human action before merge` checkbox — never bury it in prose.
Phrase every ask as a concrete yes/no or a named action; "correct me if…"
is not acceptable, since it shifts formulation work onto the reviewer.

Apply labels:

- `risk:low` — docs, config, additive code with no new deploy and no secret changes.
- `risk:med` — new workflow, new dependency, schema change, or new secret required.
- `risk:high` — touches auth, deploy, DNS, payments, analytics or the public domain.
- `agent-authored` — set on every PR opened by an LLM agent.

Keep PRs small and focused; one reason per PR. Link an issue if there is one.
No sensitive data in commits — no subscribers, tokens or personal data.
Update docs when behaviour or architecture changes.

## Review

Deterministic CI is the quality floor. Branch protection on `main` requires
`review` (apps + docs checks), `static` (`npm audit --omit=dev` + pa11y) and
`a11y` (axe) green before merge; no admin bypass. Human approvals are not
required — solo-dev model. Automated help beside CI:

- `agent-review` posts a sticky deterministic summary on every PR (see
  `.github/workflows/agent-review.yml`).
- Sourcery (GitHub App) posts an inline LLM-authored review on every PR; the
  `coderabbit.ai/oss` tier would do the same but silently gates automatic
  review below 10 repo stars, and its 1/hour quota bans workflow-authored
  manual triggers — see `.coderabbit.yaml` (kept dormant for manual
  `@coderabbitai review` fallback from the owner's account).
- Renovate (GitHub App) proposes weekly grouped dependency bumps and
  security-advisory PRs outside the schedule; config in `.github/renovate.json`.
- `data-refresh` auto-merges a data-only snapshot PR once CI is green
  (scope-gated to the allowlist in `data-refresh.yml`).

Still your call, as reviewer-of-record:

- Correctness CI cannot check (business logic, intent, scope mix).
- Whether the diff is actually atomic (one commit = one reason).
- Data: check the source and limitations; do not fill in gaps.
- Every claim in the PR body's `Must be verified by the reviewer` block.

## Settings and secrets

- Formatting, linting and tests live in `apps/politiek` — see the `check:*`
  scripts in `package.json` and `.github/workflows/` for what runs when.
- Secrets live in GitHub Actions or Cloudflare; never commit. See
  `docs/security.md` and the `## Secrets` section of
  `apps/politiek/README.md`.
- Licence: see `LICENSING.md`. Code AGPL-3.0-only; original writing CC BY 4.0;
  Tweede Kamer data and snapshot CC0 1.0. Change the scope only
  deliberately and with a separate commit.

## Language

Documentation is in English. Code and commit types in English or per the
app's existing convention; keep it consistent within an app. Root `README.md`
and `apps/politiek/README.md` are Dutch; all other docs, including this one,
are English.
