# Claude migration and agent/skill map

> Purpose: the project and working method can be taken over by Claude (or a Claude-code/agent environment). This document is the handoff. It is also the register of the agents and skills used in this project; not everything belongs in every session.
>
> No secrets are in this document. If Claude asks for a token, password or `.env` value, it must stop and point to GitHub Secrets or a secret store.

## 1. Agent versus skill

An **agent** is a role or orchestrator with a task, access, constraints and an output. An agent does work: it has a goal, scope, tools, permissions, budget and a stop condition.
A **skill** is a reusable procedure, usually a markdown file with a trigger, steps, guards and output. A skill is a tool for one or more agents.
A **project agent** is a role in this project, e.g. ci-review, data-refresh-check or deploy-review.
A **skill** is a Hermes- or Claude-skill, e.g. test-driven-development or usability-testing.
A **project process** is a repo document or workflow, e.g. the OData poll, the Cloudflare deploy or the usability test protocol.

Current practice: **one agent is the default**. In this conversation I worked as one agent and combined roles (reader, implementer, tester, reviewer); no multiple subagents were started. The roster in `docs/agent-swarm.md` and `docs/agent-ops.md` is for genuinely parallel or independent work, broad research layers or planned CI/QA. Not every task deserves a swarm.

## 2. Current working method

- One agent default. A swarm only when the work is genuinely parallel/independent, one context doesn't follow, or diverse critique is needed. Not for intake or a simple fix. No parallel writers on the same files.
- A **task card** for every decision-bearing task: goal, non-goals, file paths, commands, acceptance criteria, evidence rules, budget/stop condition, output schema and prohibited actions.
- Reading and research are read-only by default. Merging, deploying, DNS, payments/subscriptions, analytics/GTM and access to secrets stay human-approved unless there is an explicit workflow with green checks and a separate approval.
- Deterministic checks first (format, lint, tests, build, links, a11y, web vitals, data). Use an LLM agent for review, research or proposals. A workflow that didn't run is a proposal, not proof. A subagent briefing is a self-report, not proof; external effects need a verifiable handle (URL, PR, deploy ID, commit).
- A data-only deploy after deterministic checks is allowed (agreed 22-12-2026). Code or feature changes stay human-approved. No auto-merge. Commits atomic: one reason per commit, commit messages in English, user-facing text in Dutch.
- No secrets in prompts, logs or commits. Secrets in GitHub Secrets or a secret store, least privilege, no Global API Key, don't ask the user for a login or password.
- No invented data, quotes, market figures or interview results. Label desk-based work as hypothesis; cite sources and confidence.
- Don't claim "realtime" or a measured 5-minute latency without a measurement. Five minutes is a design goal; the phase-1 poll is local and has no end-to-end latency to the site.
- Loop and cost guards: idempotency, deduplication, concurrency, cooldown, max runs, path filters, dry-run and bot-event exclusion. A scheduled check without findings must not create noise.
- Separated state vs human policy: generate machine-checkable state (counts, checks, data) automatically; human policy (AGENTS.md, workflows, agent instructions) in a PR with human review. Never change guardrails, workflows or your own instructions automatically.
- Dutch for users, English for code/commits, technical identifiers as-is.

Current status (22-12-2026):

- Route phase 1: `odata-live-poll.mjs` and 6 tests, live 250 items/472 entities, rerun 0/0/472, watermark. This is local; there is no Cloudflare worker/queue/D1 or publication.
- Route phase 2: planned, not implemented. Cloudflare Workers/Queues + D1 (R2 optional), GitHub Actions, build/deploy only on a data change, preview pilot, monitoring, then switch on `/actueel/`.
- Access route A: the user creates two scoped Cloudflare tokens and adds them as GitHub Secrets. The tokens are not in chat or repo.
- Live: data from 18 December 2026. The run of 21 December is on `origin/data/latest` but not merged. No measured end-to-end latency.
- Roadmap and `docs/near-real-time-ingestion.md` updated with phase 1/2, costs and route A. PR #23 is open on `feat/odata-live-poll`.

## 3. Agents and roles in this project

### 3.1 Interactive/lead roles

| Role | When | What it does | What it doesn't | Claude card |
|---|---|---|---|---|
| Intake/planner (lead/orchestrator) | Any question or task | Classify the request: one fix, parallel research, broad analysis or diverse critique. Task card, scope, acceptance, evidence, budget, output and prohibitions. One agent default; swarm only if truly needed. | Invent a goal, broadcast to everyone, or swarm a simple fix. | `.claude/agents/intake-planner.md`; `/agents`; or one agent with the task card in the prompt. |
| Researcher/reader | Repo, sources, system behaviour | Read only/investigate: symbols, paths, tests, git, docs. Summary with evidence and confidence. | Write code, concurrent edits or conclusions without a source. | Read-only tools/`Explore`; `.claude/agents/researcher.md` with only Read/research tools. |
| Implementer/worker | One decision-bearing code/docs task | Smallest executable artifact, tests and docs, run deterministic checks, commit atomically and push on a feature branch. | Shared files in parallel, change the goal, or clean up without checks. | `.claude/agents/implementer.md` with write access, but one writer per task. |
| Tester/verifier | After implementation or before acceptance | Reproduce, run tests/lint/build, verify independently against acceptance. Check external side effects. | Accept a subagent report as proof or skip tests. | `.claude/agents/verifier.md`; `/review`; own context after the implementer. |
| Reviewer | Diff, security, quality, compatibility | Analyse the diff, name blocking problems, suggest with evidence. No auto-merge of guardrails. | Blindly approve or change a guardrail. | `.claude/agents/reviewer.md`; `/review` and `/security-review` if available; read-only. |
| Docs-agent | Docs, runbook, status, README | Separated state vs human policy; generate status from checks; human policy in a PR. | Automatically change guardrails, workflows or own instructions; present stale status as active. | `.claude/agents/docs.md`; `software-project-docs`; docs-sync PR. |
| Usability/test-agent | Usability tests, QA, browser | Protocol, tasks, observation, evidence and decisions. Don't test new features beforehand. | Claim measurements without execution; describe a test as a pass that didn't run. | `.claude/agents/usability.md`; `usability-testing`; `dogfood`; browser/Puppeteer. |
| Data/ingest-agent | OData/SyncFeed, schema, idempotency, monitoring | Source, schema, top-250, watermark, checkpoint after successful write, no hard deletions, monitoring, testing. | Publish or claim the pipeline is live without Cloudflare/test; describe old changes as deleted. | `.claude/agents/data-ingest.md`; `odata-live-poll`; `static-data-website`. |
| Deploy/release-agent | Deploy, rollback, release-runbook | Follow the runbook, `check:deploy`, pre-checks, rollback path, human approval. | Deploy or do DNS/payments/analytics without permission; data-only-after-checks as the agreed exception. | `.claude/agents/deploy.md`; `cloudflare-pages-deploy`; `docs/deploy.md`. |
| Cloudflare/MCP/tool-agent | Cloudflare, GitHub, browser, other MCP | Least privilege, secret store, 403/429 handling, no bypass. | Tokens in prompts, Global API Key, force-push, account changes without permission. | MCP configuration + `.claude/agents/tool-agent.md`; `blocked-page-recovery` only if the same goal can be reached safely and authoritatively. |
| Migration/porting-agent | Move to Claude or another environment | Docs, CLAUDE.md/rules/skills/agents, pilot, comparison, prune. | Take secrets, change guardrails, or present a pilot as proof without running it. | This map; `claude-code`; `agent-orchestration`; `hermes-agent` for reference. |

### 3.2 Planned/CI roles

These roles live in the repo docs and are event-driven. They are not an automatic swarm for every question.

| Role | Trigger/output | Constraint |
|---|---|---|
| `ci-review` | PR/push; deterministic checks and status/next. | No merge; no LLM on every push; durable checks on the right triggers. |
| `data-refresh-check` | Data/workflow/PR; manifest, checksums, counts, checks, PR validation. | No stale status; no data without manifest/checksum; no auto-merge. |
| `docs-sync` | Generated status/docs; PR with human policy. | No auto-edit of guardrails/workflows/own instructions; no standing status as active. |
| `weekly-qa` | Weekly or low-frequency, with cooldown; usability/browser/QA. | No noise without findings; no new features; human decision. |
| `deploy-review` | Release/deploy; plan, checks, rollback, approval. | No deploy without permission; data-only exception only as agreed. |
| `perf-consent` | Performance/consent/privacy change; review and human approval. | No analytics/GTM or tracking without permission; no performance claim without measurement. |
| `triage` | Incoming question/label; classify, task card or next step. | No broad implementation without scope/acceptance. |
| `brainstorm` | Ideas/design; three roles plus synthesizer, with evidence/costs/risks. | Consensus is not proof; no nine people; no cost or impact claim without measurement. |

## 4. Skills across the process

There are 49 skills available. They are an index, not a list Claude must load in every session. Use the relevant skill and its trigger; not all 49.

| Skill | What it does | When to use | Claude card / note |
|---|---|---|---|
| `agent-orchestration` | Design multi-agent workflows, triggers, task cards and guardrails. | When you are considering a swarm, task card or multi-agent workflow. Not for a simple fix. | Project rules + `.claude/agents/`; `/agents`; `--agents` for dynamic agents. |
| `claude-code` | Claude Code CLI, print mode, tmux, worktrees, agents, hooks, MCP, settings and `/init`. | For Claude-specific orchestration, porting or automation. | Primary guide for Claude Code; `claude -p`, `--max-turns`, `--allowedTools`, `--agents`, `--bare`. |
| `hermes-agent` | Hermes configuration, skills, memory, profiles and porting. | Only if you stay on Hermes or understand Hermes skills/memory. | Reference for pure Claude migration; not needed if everything goes to Claude. |
| `codebase-inspection` | Inspect repo, symbols, tests and git; read-only. | For "search the repo", "what does this code do", "which tests". | Read-only tools/Explore; no edits. |
| `test-driven-development` | RED-GREEN-REFACTOR, tests before code, small steps. | For new logic or a bug with a reproducible test. | Tester/implementer; run tests with real commands. |
| `requesting-code-review` | Diff review, blocking problems, no auto-merge. | For PR review, security/quality checks or before a merge. | `/review`, `/security-review`, review subagent; read-only. |
| `software-project-docs` | Project docs, README, runbooks and status; generated state vs human policy. | For docs, runbooks, status or "what is the current state". | Docs-agent; docs-sync PR; no auto-edit of guardrails. |
| `usability-testing` | Facilitated usability tests, protocol, observation and decisions. | For usability, language comprehension, order or "can users find this". | Usability-agent; `dogfood`/browser; don't test features beforehand. |
| `github` | PRs, issues, reviews and merges via `gh`. | For GitHub workflows, PR review or releases. | GitHub MCP or `gh`; write permissions and token in secret store; no secret in prompt. |
| `cloudflare-pages-deploy` | Cloudflare Pages configuration, deploy and rollback. | For Pages deploy, preview or rollback. | Cloudflare MCP/Wrangler; write via workflow/token; no Global API Key; current MCP read for Pages. |
| `static-data-website` | Static data sites from APIs, build and verification. | For data pipeline, manifest/checksum, build and live check. | Data/ingest-agent; `check:data`/`check:docs`; no stale status. |
| `dogfood` | Exploratory QA of webapps in the browser. | For live use, navigation, forms or "try it yourself". | Browser/Puppeteer/Playwright; screenshots/observation; no claims without execution. |
| `systematic-debugging` | Four-phase root-cause debugging. | For a failing test, timeout or unexplained behaviour. | Debugger/subagent; hypothesis first, reproduce, fix, verify. |
| `blocked-page-recovery` | Handle 403/429/paywall/WAF/bot walls without bypassing. | For a blockage during research; only if safe and authorised. | Fetch/browser; no bypass; ask for an alternative or human approval. |
| `spike` | Throwaway experiment to investigate feasibility. | For "can this/does this work?" and no production artifact. | Spike role; result as hypothesis; not production proof. |
| `simplify-code` | Clean up recent changes. | For cleanliness/refactor after a completed task, not as the goal. | Reviewer/implementer; small diff; tests stay green. |
| `grounded-citations` | Research with sources and confidence. | For facts, quotes or market research; not for project code. | Researcher; sources and confidence; no invented figures. |

Not in the project index: the remaining skills (e.g. Apple Notes, email, YouTube, Obsidian, maps, price monitor, etc.) belong to other use cases. Don't let Claude load them by default; only for a specific question.

## 5. Project-specific processes (as skills)

These processes live in repo docs/scripts. Make them their own skills in `.claude/skills/` or `skills/` so Claude recognises them by trigger.

| Process | Key files | What Claude must know | Skill name |
|---|---|---|---|
| OData live-poll | `apps/politiek/scripts/odata-live-poll.mjs`, `test-odata-live-poll.mjs`, `docs/near-real-time-ingestion.md`, `package.json` | Top 250 via `$filter=Soort eq 'Motie'`; `$orderby=GewijzigdOp desc`; idempotent; checkpoint after successful write; version regression; `withdrawn` with active votes; lag vs heartbeat; stale on heartbeat; no hard deletions; top-250 limit; full fetch ~30s; no lock; 6 tests green. | `odata-live-poll` |
| Cloudflare route A/deploy | `docs/deploy.md`, `docs/near-real-time-ingestion.md`, `docs/roadmap.md`, `docs/status.json`/`docs/status.md` | Two tokens, GitHub Secrets, Workers/Queues/D1/R2, 90 days, account ID, costs, build/deploy only on change, 403, rollback path, no Global API Key, no token in chat. | `cloudflare-deploy-route-a` |
| Data refresh/PR validation | `apps/politiek/src/data/recent-moties.json`/manifest, `scripts/check-data.mjs`, `check-docs-state.mjs`, workflows | 250 items, 227 with a vote, 3859 faction rules, checksum; manifest as authority; no hard invariants in prose; data-only deploy after checks; 21 Dec run not merged. | `data-refresh-validate` |
| Usability-test | `docs/usability-test.md`, `usability-results-self.md`, `usability-retest-2.md`, `validation-plan-r1-r2.md` | Protocol, tasks, observation, evidence, decisions; don't test new features beforehand; no claims without execution. | `usability-protocol` |
| Docs/status-invariants | `check:docs`, `check-docs-state.mjs`, manifest/checksum, workflow | Separated state vs human policy; no standing status as active; no auto-edit of guardrails. | `docs-status-invariants` |
| Security/guardrails | `AGENTS.md`, `docs/agent-ops.md`, repo docs | No secrets in prompts/logs/commits; no Global API Key; no auto-merge of guardrails; human approval for deploy/DNS/payments/analytics; no bypass. | `security-secrets-guardrails` |
| Testing/commits | `package.json` scripts, Node version, repo docs | `test:odata-bootstrap`, `test:odata-sync-check`, `check:data`, `check:docs`, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`, `check:deploy`; Node 22.24.0 for Astro; atomic commits, one reason, English messages, Dutch user text. | `verify-and-commit` |
| Current phase/roadmap | `docs/roadmap.md`, `docs/near-real-time-ingestion.md`, PR #23 | Route phase 1 prototype; route phase 2 planned; route A; live 18 Dec; 21 Dec not merged; no measured latency; open decisions. | `near-real-time-status` |

## 6. Claude setup

### 6.1 `CLAUDE.md` (project context)

Claude Code loads `./CLAUDE.md` automatically. `/init` can create a skeleton, but review it. The hierarchy: global `~/.claude/CLAUDE.md`, project `./CLAUDE.md`, local `.claude/CLAUDE.local.md` (gitignored).

Suggestion for `CLAUDE.md`:

- Project: political motions tool; Astro 7.5.2 on Cloudflare Pages; data via GitHub PR; route phase 1 prototype, route phase 2 planned; live 18 Dec; no measured latency.
- Commands: `npm --prefix apps/politiek run test:odata-bootstrap`, `test:odata-sync-check`, `check:data`, `check:docs`, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`, `check:deploy`. Use Node 22.24.0 for Astro/build; default Node 20.9.0 is insufficient. `test:odata-live` exists only on PR #23.
- Rules: one agent default; swarm only genuinely parallel/independent; task card; read-only default; one writer; deterministic checks first; data-only deploy after checks; code/feature human; no auto-merge; atomic commits; no secrets; no invented data; no realtime/latency claim without measurement.
- Agent/skill index: the tables in this map, with triggers.
- Current status/open decisions: D1/R2 database, alert route/owner, preview hostname/deploy strategy, usability validation, cost monitor; the 21 Dec data is separate.
- Stop rules: don't ask for token/password; no force-push; no changing guardrails/workflows/own instructions without a human PR; no deploy/merge without permission; no claim without evidence.

### 6.2 Rules (`.claude/rules/*.md`)

Split the rules into small, reloadable files, for example:

- `00-project.md`: project, status, commands, language.
- `10-agents.md`: one agent default, swarm triggers, task card, one writer, output.
- `20-security-secrets.md`: no secrets, least privilege, no Global API Key, no bypass, guardrails.
- `30-data-ingestie.md`: OData/SyncFeed, top-250, idempotency, checkpoint, no hard deletions, monitoring.
- `40-deploy-release.md`: runbook, checks, rollback, data-only exception, human approval.
- `50-docs-status.md`: generated state vs human policy, no stale status.
- `60-testing-commits.md`: tests/build/links/a11y, atomic commits, English/Dutch.

### 6.3 Skills (`.claude/skills/<name>.md` or `<name>/SKILL.md`)

Don't make all 49. Start with the core and the project processes:

- Core: `agent-orchestration`, `claude-code`, `codebase-inspection`, `test-driven-development`, `requesting-code-review`, `software-project-docs`.
- Project: `odata-live-poll`, `cloudflare-deploy-route-a`, `data-refresh-validate`, `usability-protocol`, `security-secrets-guardrails`.
- Later/optional: `usability-testing`, `github`, `cloudflare-pages-deploy`, `static-data-website`, `dogfood`, `systematic-debugging`, `blocked-page-recovery`, `spike`, `simplify-code`, `grounded-citations`.

Template per skill:

```markdown
---
name: odata-live-poll
description: Applying the OData live-poll: top 250, idempotent writes, checkpoint after successful write, monitoring and tests.
---

# OData live-poll

## When to use
On a new data pull, a change in the poll, or a question about idempotency/monitoring.

## Steps
1. Read the source and the current implementation...
2. Check top 250, watermark and checkpoint...
3. Run `npm --prefix apps/politiek run test:odata-bootstrap` or
   `test:odata-sync-check`; `test:odata-live` exists only on PR #23.
4. Report what was checked and what wasn't...

## Guards
- No hard deletions; `withdrawn` is a flag.
- No claim of live/Cloudflare publication without execution.
- No secrets in the output.

## Output
Status, changes, commands/results, evidence, risks, next step.
```

Set the trigger and the prohibited actions explicitly; that is what Claude needs to recognise the skill.

### 6.4 Agents (`.claude/agents/<name>.md`)

Role prompts with `name`, `description`, `model`, `tools` and a task contract. Example:

```markdown
---
name: data-ingest
description: Research and validate the OData/SyncFeed pipeline; read-only proposal until implementation.
model: sonnet
tools: [Read, WebSearch, WebFetch]
---

You are a data-ingest specialist. Work read-only unless the lead asks for a small, focused edit.
- Read the source, schema, current script and tests.
- Discuss idempotency, checkpoint after successful write, top-250, `withdrawn` and monitoring.
- Give a task card, risks and a minimal implementation.
- No claims of live/publication without Cloudflare/test execution.
- No secrets in the output.
```

Use `/agents` to manage them or `--agents` for dynamic agents. A subagent is not automatically better; one agent plus checks is the default. A subagent briefing is a self-report; verify external effects.

### 6.5 Settings, hooks and MCP

- `.claude/settings.json`: `permissions.allow/ask/deny`, e.g. allow Read/research tools; write/commit/push ask; `.env`, secrets, force-push and guardrails deny. Review this file; it's project configuration.
- Hooks: `PostToolUse` for format/lint/test after writes; `PreToolUse` to block secrets, force-push and guardrail edits; `Stop` for logging/closure. Hooks are deterministic; no LLM on every save.
- MCP: GitHub, Cloudflare and browser/Puppeteer where needed. Least privilege; secrets in the client/secret store, not in prompts. The current Cloudflare MCP reads the account but returns 403 for Queues/D1; write work goes through the GitHub workflow/tokens. Don't ask the user for a password/login.
- Memory: `CLAUDE.md` for durable project rules; Claude's own memory for session learning. No secrets in memory; update project rules via a PR.

### 6.6 Handoff prompt for Claude

Use this as the first message or in `CLAUDE.md`:

```text
You are taking over the duiding.tech project. First read, in this order:
AGENTS.md, docs/agent-swarm.md, docs/agent-ops.md, docs/roadmap.md,
docs/near-real-time-ingestion.md, docs/deploy.md, docs/usability-test.md,
docs/usability-results-self.md, docs/usability-retest-2.md and
docs/validation-plan-r1-r2.md. Then read docs/claude-migration.md for the agent/skill map.

Working method:
- One agent default. Swarm only for genuinely parallel/independent work, too much context or diverse critique. No swarm for intake or a simple fix.
- Make a task card: goal, non-goals, file paths, commands, acceptance, evidence, budget/stop, output and prohibitions.
- Read first; write only after scope. Read-only default, one writer per shared file.
- Run deterministic checks (format, lint, tests, build, links, a11y, web vitals, data) and report what actually ran.
- Data-only deploy after checks is allowed; code/feature changes stay human-approved. No auto-merge. Commits atomic, one reason, English; user text Dutch.
- No secrets in prompts/logs/commits. No Global API Key, no force-push, no bypass of login/2FA. If you need a token, stop and refer to GitHub Secrets/secret store.
- No invented data/quotes/interviews. Label desk-based work as hypothesis. Don't claim realtime or 5-minute latency without measurement.
- Don't change guardrails/workflows/own instructions without a human PR. No deploy/merge/DNS/payments/analytics without permission, except the agreed data-only exception.
- If you can't or don't know: check the official source and report it; don't assume a feature is missing.

Report: what changed, what was checked and with which command/result, what wasn't checked, risks and the next concrete action.
```

## 7. Migration checklist

1. Read the files in the order from the handoff prompt; note ambiguities.
2. Create `CLAUDE.md` and `.claude/rules/` with the rules above. No secrets.
3. Create the core skills plus the four project skills (`odata-live-poll`, `cloudflare-deploy-route-a`, `data-refresh-validate`, `security-secrets-guardrails`). Add `usability-protocol` and `verify-and-commit` if needed.
4. Define the agents/roles in `.claude/agents/`; default one agent, swarm only on the triggers in the table.
5. Set permissions/hooks/MCP in `.claude/settings.json`; review them. Don't automatically change guardrails/workflows/own instructions.
6. Do a pilot on a small, non-production change (e.g. a docs error or roadmap text). Run Claude end to end: read, plan, execute, checks, commit atomically, push feature branch/PR. Compare the execution with the Hermes practice.
7. Migrate the active workflow (route phase 2 workflow/Worker) on a branch; keep Hermes as reference. No live deploy or merge before checks and human approval.
8. Update status/roadmap if the outcome calls for it; commit atomically and open a PR. Never present an unrun workflow as proof.

## 8. What not to include

- Secrets, tokens, `.env`, passwords, API keys or personal data.
- Auto-edit of `AGENTS.md`, guardrails, workflows or an agent's own instructions; those need a human PR/approval.
- Auto-merge or auto-deploy without permission; the data-only exception only after deterministic checks and as agreed.
- Claims of realtime, 5 minutes or measured latency without measurement.
- Invented data, quotes, market figures or interview results.
- Swarm for simple fixes; a subagent report as proof; stale status as active; a workflow that didn't run.
- All 49 skills or a whole repo in one context; give each agent only the relevant slice.

## 9. Current status and open decisions

- Route phase 1: local OData-poll prototype, 6/6 tests, 250/472, rerun 0/0/472. No Cloudflare worker/queue/D1/publication.
- Route phase 2: planned; Cloudflare Workers/Queues + D1 (R2 optional), GitHub Actions, only-on-change deploy, preview pilot, monitoring.
- Access: route A with two scoped tokens and three GitHub Secrets. The user still has to add them; the tokens are not in chat/repo.
- Live: data from 18 December 2026; 21 December is on `origin/data/latest` but not merged. No end-to-end latency measured.
- Open: D1/R2 database, alert route/owner, preview hostname/deploy strategy, usability validation, cost monitor, and separately the 21 Dec data.
- PR #23 is open on `feat/odata-live-poll`. The migration is a separate docs PR; combine them if you like, but keep commits atomic.

## 10. Quick lookup

| Word/request in a prompt | What Claude should do | File/skill |
|---|---|---|
| "swarm", "subagents", "agent team" | Determine whether it is genuinely parallel/independent; default one agent; task card and one writer. | `agent-orchestration`, `docs/agent-swarm.md`, `.claude/agents/` |
| "inspect the repo", "what does this code do" | Read-only research, paths/symbols/tests, evidence and confidence. | `codebase-inspection` |
| "write tests", "fix the bug" | Reproduce, RED-GREEN, tests before/after the fix, run commands. | `test-driven-development`, `verify-and-commit` |
| "review the PR" | Diff review, blocking problems, no auto-merge. | `requesting-code-review`, `github`, `/review` |
| "docs/status/runbook" | Generated state vs human policy; no stale status. | `software-project-docs`, `docs-status-invariants` |
| "usability" | Protocol, tasks, observation, evidence, decisions; don't test features beforehand. | `usability-testing`, `usability-protocol`, `dogfood` |
| "Cloudflare deploy/rollback" | Runbook, checks, rollback, human approval; no Global API Key. | `cloudflare-pages-deploy`, `cloudflare-deploy-route-a`, `docs/deploy.md` |
| "static data/refresh" | Manifest/checksum/counts, build, checks, data-only deploy; no stale status. | `static-data-website`, `data-refresh-validate` |
| "live site/browser QA" | Browser/Puppeteer/Playwright, observation, screenshots, no claims without execution. | `dogfood`, `blocked-page-recovery` |
| "403/bot/paywall" | Recognise the blockage, safe alternative, no bypass; ask for an alternative. | `blocked-page-recovery` |
| "Claude Code/CLI/agents" | CLI flags, print mode, worktrees, agents, hooks, MCP, settings. | `claude-code` |
| "Hermes/skills/memory" | Hermes configuration/skills/memory as reference; not needed for pure Claude. | `hermes-agent` |
| "research with sources" | Sources, confidence, no invented figures. | `grounded-citations` |

If Claude asks for a token, password or `.env` value: stop. Use GitHub Secrets or a secret store; never paste into chat, repo or docs.