# Agent rules for duiding.tech

This file is the canonical agent policy for the repository. It is a short index:
read only the slices that match the task, and use the linked docs for details.
It is English; user-facing site text stays in its existing language.

## Read what, when

| Task | Read |
|---|---|
| Swarm, intake, task cards, roster, triggers, loop guards | `docs/agent-swarm.md` |
| Work plan, status, workflow inventory, deploy review | `docs/agent-ops.md` |
| Branches, commits, PRs, review, licence | `docs/contributing.md` |
| Deploy, rollback, Cloudflare/DNS, `check:deploy` | `docs/deploy.md` |
| Data schema, manifest, ingest, vote/faction semantics | `docs/data-model.md` |
| Usability protocol/results | `docs/usability-test.md`, `docs/usability-results-self.md`, `docs/usability-retest-2.md` |
| Roadmap/phase status/open decisions | `docs/roadmap.md`; generated `docs/status.json`/`.md` |
| Claude setup, skills/agents/hooks, migration | `docs/claude-migration.md` |
| Security/PII/Cloudflare security baseline | `docs/security.md` |

Read slices, not whole repos or logs. `AGENTS.md`, workflows and guardrails are
human-owned; `docs/status.json`/`.md` is generated output, not human policy.
`.claude/skills/` holds project-specific procedures (OData poll, Cloudflare
route A, data refresh, secrets); `docs/claude-migration.md` covers the
Claude-specific setup and what is intentionally omitted. Do not assume
`CLAUDE.md`, `.claude/rules` or `.claude/agents` exist.

## Commands and environment

There is no root `package.json`. Run from the repo root:

```
npm --prefix apps/politiek run build
npm --prefix apps/politiek run check:data
npm --prefix apps/politiek run check:ui
npm --prefix apps/politiek run check:links
npm --prefix apps/politiek run check:a11y
npm --prefix apps/politiek run check:web-vitals
npm --prefix apps/politiek run check:docs
```

`check:deploy` is manual/live and needs a deployed URL plus a build; it compares
live with the local build. Data/OData: `test:odata-bootstrap`,
`test:odata-sync-check`, `odata-sync`, `check:odata-sync`. SyncFeed:
`test:syncfeed`, `syncfeed:dry-run`, `syncfeed:checkpoint`, `syncfeed:resume`,
`syncfeed:db:dry-run`, `syncfeed:db:commit`, `syncfeed:db:resume`.
`odata-live-poll` and `test:odata-live` exist only on `feat/odata-live-poll`
(PR #23), not on main. There is no lint/typecheck script; do not invent one.

Use Node 22.24.0 (`.nvmrc`/engines minimum 22.23.4 for Astro 7.5.2). Cloudflare
Pages root is `apps/politiek`, build `npm run build`, output `dist`,
`NODE_VERSION=22.24.0`.

## Defaults

- Use one agent by default. Use a swarm only for genuinely parallel/independent
  work, context one agent cannot hold, or diverse critique. Do not swarm intake
  or a simple fix.
- The lead turns a request into one task card per decision-bearing job: goal,
  non-goals, scope, context slice, acceptance, evidence rules, budget/stop,
  output schema and prohibited actions. The full schema and example are in
  `docs/agent-swarm.md`.
- Give each worker only the relevant slice. One writer for shared files; no
  parallel writers.
- Read-only by default. Agents inspect/research/propose.
- Structured, bounded output: status, findings with severity/evidence/confidence,
  files, proposed change, risks, not checked, next step. Stop at acceptance.

## Human gate and guards

- Merge, deploy, DNS, payments/subscriptions, analytics/GTM and production
  secrets need explicit human approval unless an approved workflow says otherwise.
  The agreed exception: a data-only refresh, with no code/feature, may
  auto-merge once the deterministic checks and the PR review are green.
- No secrets in prompts, logs or commits; use GitHub Secrets/secret store. No
  Global API Key. Browser login only via `browser_vault` with permission. If a
  token is needed, stop and point to the secret store.
- No login/2FA bypass. Do not force-push main; the data-refresh bot may
  force-push its own `data/latest` branch.
- No invented data, quotes, market figures or interview results. Label desk-based
  work as hypothesis; cite sources and confidence.
- Do not claim realtime or a latency target without a measurement. Five minutes
  is a design goal, not a measured value.
- Deterministic checks first: build, data, UI, links, a11y, web vitals, docs. No
  lint/typecheck script exists. A workflow that did not run is a proposal; a
  subagent report is a self-report. Verify external effects with a real handle
  (URL, PR, commit, deploy ID or check output).
- Do not auto-edit `AGENTS.md`, workflows, guardrails, `.claude/**` or an agent's
  own instructions; propose a human-approved PR.
- Data PRs must not carry policy edits (`AGENTS.md`, `agent-ops`/`agent-swarm`,
  `contributing`, `claude-migration`, workflows/`.claude`) without explicit human
  approval.
- Loop guards: idempotency, dedupe, concurrency, cooldown, max runs, path filters,
  bot-event exclusion, dry-run for new triggers. No findings means no noise.
  See `docs/security.md` for the full security/privacy baseline.

## Data and deploy

- Counts and checksums live in
  `apps/politiek/src/data/recent-moties.manifest.json` and are checked by
  `check:data`/`check:docs`. A daily refresh may change them; read the manifest
  and do not hardcode counts as constants.
- A data refresh opens a PR with auto-merge enabled; it merges only after the
  deterministic checks and the PR review are green. After a deploy run
  `npm --prefix apps/politiek run check:deploy`; on FAIL restore the previous
  Cloudflare Pages deployment and rerun. DNS/certificate changes stay human.
  Cloudflare Pages MCP may read but return 403 for writes; use a scoped
  token/workflow/dashboard.

## Language and commits

- Code, docs and commit messages: English. `README.md` and
  `apps/politiek/README.md`: Dutch. Chat replies to the repo owner: Dutch. Site
  text: keep the existing language unless asked. Technical identifiers/commands:
  as-is.
- Branches: `feat`/`fix`/`docs`/`chore`. Conventional Commits. Atomic commits:
  one logical reason; do not mix fixes, features and dependency updates. See
  `docs/contributing.md` for PR size, issue links, screenshots and licence.

## Before finishing

Report what changed; what was verified and how (command + result); what was not
run or verified; risks; and the next concrete action. Do not claim a deploy,
merge or external effect without a verifiable handle.

PRs follow `.github/pull_request_template.md`. Fill every field. Put the single
required human action in the `Required human action before merge` checkbox —
never bury it in prose. Apply `agent-authored` on every PR you open plus a
risk label; `risk:low` is only valid when CI is the full quality gate
(deterministic checks cover the change). Keep the top block ≤10 lines;
anything optional goes inside the `<details>` block.

## Maintenance and evaluation

Owner: Julian. Review quarterly or after two repeated corrections on the same
point; remove stale lines. If a new rule needs space, remove an old one. Keep a
rule only if it fixes a recurring failure or is cheaper than the mistake.

Small eval: 3-5 representative tasks, with/without the candidate, 3-5 runs per
condition, same prompt/commit/model. Measure success, steps/tokens, latency,
retries, reviewer time and violations; use median/tail, not one run. Record the
result; a fuller protocol belongs in `docs/agent-ops.md` or a future
`docs/agents-evaluation.md`.
