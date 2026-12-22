# Agent rules for this repository

Read `docs/agent-swarm.md` and `docs/agent-ops.md` before starting. They define
the operating model, triggers and limits.

## Defaults

- Use one agent by default. Use a swarm only for genuinely parallel/independent
  work, context that one agent cannot hold, or diverse critique. Do not swarm a
  simple fix or the intake itself.
- The lead/orchestrator turns a request into one task card per decision-bearing
  job. Include goal, non-goals, scope, context slice, acceptance, evidence
  rules, budget/stop condition, output schema and prohibited actions.
- Give each worker only the relevant slice: exact paths, line ranges, commands
  and expected output. Avoid whole repos, whole logs and repeated exploration.
- Read-only by default. Agents inspect/research/propose. Merge, deploy, DNS,
  payments/subscriptions, analytics/GTM and production secrets need explicit
  human approval unless an approved workflow says otherwise.
- One writer for shared files. Do not run parallel writers on the same file.
- Structured, bounded output: status, findings with evidence/confidence, files,
  proposed change, risks, not-checked, next step. Stop when acceptance is met.

## Guards

- No secrets in prompts, logs or commits. Use GitHub Secrets/secret stores.
- No invented data, quotes, market figures or interview results. Label
  desk-based work as hypothesis; cite sources and confidence.
- Deterministic hooks first: format, lint, tests, build, links. Reserve LLM
  agents for review, research or proposals, not every save/keystroke.
- Loop guards: idempotency, dedupe, concurrency, cooldown, max runs, path
  filters, bot-event exclusion, dry-run for new triggers.
- Do not edit guardrails, workflows, `AGENTS.md` or an agent's own instructions
  automatically; those need a human-approved diff.
- Docs: generated state (`docs/status.json`, `docs/status.md`) may be generated
  from checks. Human policy (`AGENTS.md`, `docs/agent-ops.md`, workflows) needs
  a PR and human review. No auto-merge of guardrail changes.

## Language and commits

- Code and commit messages: English.
- Documentation: English. Keep `README.md` and `apps/politiek/README.md` in Dutch. Reply to the user in Dutch.
- User-facing site text: keep the existing site language unless the user asks for a change.
- Keep technical identifiers/commands as-is.
- Atomic commits: one logical reason per commit. Do not mix fixes, features and
  dependency updates.

## Before finishing

Run the relevant checks and report: what changed, what was verified and how,
what remains unverified, and the next concrete action. Do not claim a deploy,
merge or external effect without a verifiable handle.