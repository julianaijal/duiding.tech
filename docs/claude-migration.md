# Claude-migratie en agent/skill-map

> Doel: het project en de werkwijze kunnen worden overgenomen door Claude (of een Claude-code/agent-omgeving). Dit document is de handoff. Het is ook het register van de agents en skills die in dit project worden gebruikt; niet alles hoort in elke sessie.
>
> Geen secrets staan in dit document. Als Claude een token, wachtwoord of `.env`-waarde vraagt, moet hij stoppen en naar de GitHub Secrets of een secret store verwijzen.

## 1. Agent versus skill

Een **agent** is een rol of orchestrator met een taak, toegang, beperkingen en een output. Een agent doet werk: hij heeft een doel, scope, tools, permissies, budget en een stopconditie.
Een **skill** is een herbruikbare procedure, meestal een markdown-bestand met trigger, stappen, guards en output. Een skill is een hulpmiddel voor een of meerdere agents.
Een **projectagent** is een rol in dit project, bijvoorbeeld ci-review, data-refresh-check of deploy-review.
Een **skill** is een Hermes- of Claude-skill, bijvoorbeeld test-driven-development of usability-testing.
Een **projectproces** is een repo-document of workflow, bijvoorbeeld de OData-poll, de Cloudflare-deploy of de usability-testprotocol.

De huidige praktijk: **één agent is standaard**. In dit gesprek heb ik als één agent gewerkt en rollen gecombineerd (lezer, implementer, tester, reviewer); er zijn geen meerdere subagents gestart. De roster in `docs/agent-swarm.md` en `docs/agent-ops.md` is voor echt parallel of onafhankelijk werk, voor brede onderzoekslagen of voor geplande CI/QA. Niet elke taak verdient een swarm.

## 2. Huidige werkwijze

- Eén agent standaard. Een swarm alleen als het werk echt parallel/onafhankelijk is, één context niet volgt, of diverse kritiek nodig is. Niet voor intake of een eenvoudige fix. Geen parallelle schrijvers op dezelfde bestanden.
- Per beslissende taak een **taakkaart**: doel, niet-doelen, bestandspaden, commando's, acceptatiecriteria, bewijsregels, budget/stopconditie, outputschema en verboden acties.
- Lezen en onderzoeken staat standaard readonly. Mergen, deployen, DNS, betalingen/abonnementen, analytics/GTM en toegang tot secrets blijven menselijk goedgekeurd, tenzij er een expliciete workflow met groene checks en een aparte goedkeuring is.
- Deterministische checks eerst (formaat, lint, tests, build, links, a11y, web vitals, data). Een LLM-agent gebruik je voor review, onderzoek of voorstellen. Een workflow die niet is gedraaid is een voorstel, geen bewijs. Een subagent-briefing is een self-report, geen bewijs; externe effecten hebben een verifieerbare handle nodig (URL, PR, deploy-ID, commit).
- Data-only deploy na deterministische checks is toegestaan (afgesproken 22-12-2026). Code- of featurewijzigingen blijven menselijk goedgekeurd. Geen auto-merge. Commits atomair: één reden per commit, commitmessages in het Engels, gebruiksteksten in het Nederlands.
- Geen secrets in prompts, logs of commits. Secrets in GitHub Secrets of een secret store, minimaal privilege, geen Global API Key, geen login of wachtwoord vragen aan de gebruiker.
- Geen verzonnen data, citaten, marktcijfers of interviewresultaten. Desk-based werk als hypothesis labelen; bronnen en zekerheid vermelden.
- Geen claim "realtime" of een gemeten 5-minutenlatentie zonder meting. Vijf minuten is een ontwerpdoel; de fase-1-poll is lokaal en heeft geen eind-tot-eind-latentie naar de site.
- Loop- en kostenguards: idempotentie, deduplicatie, concurrentie, cooldown, max runs, path filters, dry-run en uitsluiting van bot-events. Een geplande check zonder bevindingen mag geen ruis maken.
- Geparateerde toestand versus menselijke policy: machine-checkbare staat (aantallen, checks, data) automatisch genereren; menselijke policy (AGENTS.md, workflows, agent-instructies) in een PR met menselijke review. Nooit guardrails, workflows of de eigen instructies automatisch aanpassen.
- Nederlandstalig voor gebruikers, Engels voor code/commits, technische identifiers als-is.

Huidige status (22-12-2026):

- Route-fase 1: `odata-live-poll.mjs` en 6 tests, live 250 items/472 entiteiten, herrun 0/0/472, watermark. Dit is lokaal; er is geen Cloudflare-worker/queue/D1 of publicatie.
- Route-fase 2: gepland, niet geïmplementeerd. Cloudflare Workers/Queues + D1 (R2 optioneel), GitHub Actions, bouwen/deployen alleen bij data-wijziging, preview-pilot, monitoring, daarna `/actueel/` schakelen.
- Toegang route A: de gebruiker maakt twee scoped Cloudflare-tokens en voegt ze als GitHub Secrets toe. De tokens staan niet in chat of repo.
- Live: data van 18 december 2026. De run van 21 december staat op `origin/data/latest` maar is niet gemerged. Er is geen gemeten eind-tot-eind-latentie.
- Roadmap en `docs/near-real-time-ingestion.md` zijn bijgewerkt met fase 1/2, kosten en route A. PR #23 is open op `feat/odata-live-poll`.

## 3. Agents en rollen in dit project

### 3.1 Interactieve/lead-rollen

| Rol | Wanneer | Wat doet het | Wat het niet doet | Claude-kaart |
|---|---|---|---|---|
| Intake/planner (lead/orchestrator) | Elke vraag of taak | Vraag classificeren: één fix, parallel onderzoek, brede analyse of diverse kritiek. Taakkaart, scope, acceptatie, bewijs, budget, output en verboden. Eén agent standaard; swarm alleen echt nodig. | Doel verzinnen, breed voor iedereen opschudden, of een eenvoudige fix swarmen. | `.claude/agents/intake-planner.md`; `/agents`; of één agent met de taakkaart in de prompt. |
| Researcher/reader | Repo, bronnen, systeemgedrag | Alleen lezen/onzoeken: symbols, paden, tests, git, docs. Samenvatting met bewijs en zekerheid. | Code schrijven, concurrerende edits of conclusies zonder bron. | Read-only tools/`Explore`; `.claude/agents/researcher.md` met alleen Read/onderzoeksgereedschap. |
| Implementer/worker | Eén beslissende code-/docs-taak | Kleinst uitvoerbaar artefact, tests en docs, deterministische checks draaien, committen atomair en push op feature-branch. | Gedeelde bestanden in parallel, doel veranderen, of zonder checks opschonen. | `.claude/agents/implementer.md` met schrijftoegang, maar één schrijver per taak. |
| Tester/verifier | Na implementatie of vóór acceptatie | Reproduceren, tests/lint/build draaien, onafhankelijk verifiëren tegen acceptatie. External side effects controleren. | Een subagentrapport als bewijs accepteren of tests overslaan. | `.claude/agents/verifier.md`; `/review`; eigen context na de implementator. |
| Reviewer | Diff, security, kwaliteit, compatibiliteit | Diff analyseren, blokkerende problemen benoemen, suggesties met bewijs. Geen auto-merge van guardrails. | Blind goedgekeuren of een guardrail wijzigen. | `.claude/agents/reviewer.md`; `/review` en `/security-review` als ze beschikbaar zijn; read-only. |
| Docs-agent | Docs, runbook, status, README | Geparateerde toestand versus menselijke policy; status uit checks genereren; menselijke policy in PR. | Guardrails, workflows of eigen instructies automatisch aanpassen; verouderde status als actief presenteren. | `.claude/agents/docs.md`; `software-project-docs`; docs-sync PR. |
| Usability/test-agent | Usability-tests, QA, browser | Protocol, taken, observatie, bewijs en besluiten. Geen nieuwe functies vooraf testen. | Metingen claimen zonder uitvoering; een test als slaag beschrijven die niet is gedraaid. | `.claude/agents/usability.md`; `usability-testing`; `dogfood`; browser/Puppeteer. |
| Data/ingest-agent | OData/SyncFeed, schema, idempotentie, monitoring | Bron, schema, top-250, watermark, checkpoint na geslaagde write, geen harde verwijderingen, monitoring, testen. | Publiceren of claimen dat de pipeline live is zonder Cloudflare/test; oude wijzigingen als verwijderd beschrijven. | `.claude/agents/data-ingest.md`; `odata-live-poll`; `static-data-website`. |
| Deploy/release-agent | Deploy, rollback, release-runbook | Runbook volgen, `check:deploy`, voorafgaande checks, rollbackpad, menselijke goedkeuring. | Deployen of DNS/payments/analytics zonder toestemming; data-only-na-checks als afgesproken exception. | `.claude/agents/deploy.md`; `cloudflare-pages-deploy`; `docs/deploy.md`. |
| Cloudflare/MCP/tool-agent | Cloudflare, GitHub, browser, andere MCP | Minimaal privilege, secret store, 403/429/handling, geen bypass. | Tokens in prompts, Global API Key, force-push, accountwijzigingen zonder toestemming. | MCP-configuratie + `.claude/agents/tool-agent.md`; `blocked-page-recovery` alleen als hetzelfde doel veilig en geautoriseerd kan worden bereikt. |
| Migration/porting-agent | Overbrengen naar Claude of een andere omgeving | Doku, CLAUDE.md/rules/skills/agents, pilot, vergelijking, prunen. | Secrets meenemen, guardrails aanpassen, of een pilot als bewijs presenteren zonder die te draaien. | Deze map; `claude-code`; `agent-orchestration`; `hermes-agent` voor referentie. |

### 3.2 Geplande/CI-rollen

Deze rollen staan in de repo-docs en zijn event-driven. Ze zijn geen automatische swarm voor elke vraag.

| Rol | Trigger/output | Beperking |
|---|---|---|
| `ci-review` | PR/push; deterministische checks en status/next. | Geen merge; geen LLM elke push; duurzame checks op de juiste triggers. |
| `data-refresh-check` | Data/workflow/PR; manifest, checksums, counts, checks, PR-validatie. | Geen verouderde status; geen data zonder manifest/checksum; geen auto-merge. |
| `docs-sync` | Gegenereerde status/docs; PR met menselijke policy. | Geen auto-edit van guardrails/workflows/own instructions; geen stilstaande status als actief. |
| `weekly-qa` | Wekelijks of laagfrequent, met cooldown; usability/browser/QA. | Geen ruis zonder bevindingen; geen nieuwe functies; menselijke beslissing. |
| `deploy-review` | Release/deploy; plan, checks, rollback, goedkeuring. | Geen deploy zonder toestemming; data-only exception alleen als afgesproken. |
| `perf-consent` | Performance/consent/privacy-wijziging; review en menselijke goedkeuring. | Geen analytics/GTM of tracking zonder toestemming; geen performanceclaim zonder meting. |
| `triage` | Inkomende vraag/label; classificeren, taakkaart of next step. | Geen breed implementeren zonder scope/acceptatie. |
| `brainstorm` | Ideeën/ontwerp; drie rollen plus synthesizer, met bewijs/kosten/risico's. | Consensus is geen bewijs; geen negen personen; geen claim op kosten of impact zonder meting. |

## 4. Skills in het hele process

Er zijn 49 skills beschikbaar. Die zijn een index, niet een lijst die Claude in elke sessie hoeft te laden. Gebruik de relevante skill en haar trigger; niet alle 49.

| Skill | Wat het doet | Wanneer gebruiken | Claude-kaart / opmerking |
|---|---|---|---|
| `agent-orchestration` | Multi-agent workflows, triggers, taakkaarten en guardrails ontwerpen. | Als je een swarm, taakkaart of multi-agentworkflow overweegt. Niet voor een eenvoudige fix. | Projectregels + `.claude/agents/`; `/agents`; `--agents` voor dynamische agents. |
| `claude-code` | Claude Code CLI, print mode, tmux, worktrees, agents, hooks, MCP, settings en `/init`. | Bij Claude-specifieke orchestring, porting of automatisering. | Primaire handleiding voor Claude Code; `claude -p`, `--max-turns`, `--allowedTools`, `--agents`, `--bare`. |
| `hermes-agent` | Hermes-configuratie, skills, memory, profielen en porting. | Alleen als je blijft op Hermes of Hermes-skills/memory begrijpt. | Referentie voor pure Claude-migratie; niet nodig als alles naar Claude gaat. |
| `codebase-inspection` | Repo, symbols, tests en git inspecteren; read-only. | Bij "zoek in de repo", "wat doet deze code", "welke tests". | Read-only tools/Explore; geen edits. |
| `test-driven-development` | RED-GREEN-REFACTOR, tests vóór code, kleine stappen. | Bij nieuwe logica of een bug met een reproduceerbare test. | Tester/implementer; tests draaien met echte commando's. |
| `requesting-code-review` | Diff review, blokkerende problemen, geen auto-merge. | Bij PR-review, security/kwaliteitscheck of voor een merge. | `/review`, `/security-review`, review-subagent; read-only. |
| `software-project-docs` | Projectdocs, README, runbooks en status; gegenereerde staat versus menselijke policy. | Bij docs, runbooks, status of "wat is de huidige stand". | Docs-agent; docs-sync PR; geen auto-edit van guardrails. |
| `usability-testing` | Gestuurde usability-tests, protocol, observatie en besluiten. | Bij usability, taalbegrip, volgorde of "kunnen gebruikers dit vinden". | Usability-agent; `dogfood`/browser; geen functies vooraf testen. |
| `github` | PRs, issues, reviews en merges via `gh`. | Bij GitHub-workflows, PR-review of release. | GitHub MCP of `gh`; schrijfrechten en token in secret store; geen secret in prompt. |
| `cloudflare-pages-deploy` | Cloudflare Pages-configuratie, deploy en rollback. | Bij Pages-deploy, preview of rollback. | Cloudflare MCP/Wrangler; schrijven via workflow/token; geen Global API Key; huidig MCP-lezen voor Pages. |
| `static-data-website` | Statische data-sites van API's, build en verificatie. | Bij data-pipeline, manifest/checksum, build en live-check. | Data/ingest-agent; `check:data`/`check:docs`; geen stale status. |
| `dogfood` | Verkennende QA van webapps in de browser. | Bij live-gebruik, navigatie, formulieren of "probeer het zelf". | Browser/Puppeteer/Playwright; screenshots/observatie; geen claims zonder uitvoering. |
| `systematic-debugging` | Four-phase root-cause debugging. | Bij een faalende test, timeout of onverklaarbaar gedrag. | Debugger/subagent; eerst hypothese, reproduceren, fix, verifiëren. |
| `blocked-page-recovery` | Omgaan met 403/429/paywall/WAF/bot walls, zonder te bypassen. | Bij een blokkade bij onderzoek; alleen veilig en geautoriseerd. | Fetch/browser; geen bypass; vraag om alternatief of menselijke goedkeuring. |
| `spike` | Wegwerp-experiment om haalbaarheid te onderzoeken. | Bij "kan dit wel/naar?" en geen productieartefact. | Spike-role; resultaat als hypothesis; niet als productiebewijs. |
| `simplify-code` | Opruimen van recente wijzigingen. | Bij cleanliness/refactor na een geslaagde taak, niet als doel. | Reviewer/implementer; kleine diff; tests blijven groen. |
| `grounded-citations` | Onderzoek met bronnen en zekerheid. | Bij feiten, citaten of marktonderzoek; niet voor projectcode. | Researcher; bronnen en confidence; geen verzonnen cijfers. |

Niet in het projectindex: de overige skills (bijv. Apple-notities, e-mail, YouTube, obsidian, maps, prijsmontitor, etc.) horen bij andere gebruiksscenario's. Laat Claude die niet standaard laden; alleen bij een concrete vraag.

## 5. Projectspecifieke processen (als skills maken)

Deze processen staan in repo-docs/scripts. Maak ze als eigen skills in `.claude/skills/` of `skills/`, zodat Claude ze herkent op trigger.

| Proces | Belangrijkste bestanden | Wat Claude moet weten | Skill-naam |
|---|---|---|---|
| OData live-poll | `apps/politiek/scripts/odata-live-poll.mjs`, `test-odata-live-poll.mjs`, `docs/near-real-time-ingestion.md`, `package.json` | Top 250 via `$filter=Soort eq 'Motie'`; `$orderby=GewijzigdOp desc`; idempotent; checkpoint na geslaagde write; versieregressie; `afgedaan` met actieve stemmingen; lag vs heartbeat; stale op heartbeat; geen harde verwijderingen; top-250-grens; volledige fetch ~30s; geen lock; 6 tests groen. | `odata-live-poll` |
| Cloudflare route A/deploy | `docs/deploy.md`, `docs/near-real-time-ingestion.md`, `docs/roadmap.md`, `docs/status.json`/`docs/status.md` | Twee tokens, GitHub Secrets, Workers/Queues/D1/R2, 90 dagen, account-ID, kosten, alleen bij wijziging bouwen/deployen, 403, rollbackpad, geen Global API Key, geen token in chat. | `cloudflare-deploy-route-a` |
| Data refresh/PR-validatie | `apps/politiek/src/data/recent-moties.json`/manifest, `scripts/check-data.mjs`, `check-docs-state.mjs`, workflows | 250 items, 227 met stemming, 3859 fractieregels, checksum; manifest als autoriteit; geen harde invarianten in prose; data-only deploy na checks; 21-dec run niet gemerged. | `data-refresh-validate` |
| Usability-test | `docs/usability-test.md`, `usability-results-self.md`, `usability-retest-2.md`, `validation-plan-r1-r2.md` | Protocol, taken, observatie, bewijs, besluiten; geen nieuwe functies vooraf testen; geen claims zonder uitvoering. | `usability-protocol` |
| Docs/status-invariants | `check:docs`, `check-docs-state.mjs`, manifest/checksum, workflow | Geparateerde toestand versus menselijke policy; geen stilstaande status als actief; geen auto-edit van guardrails. | `docs-status-invariants` |
| Security/guardrails | `AGENTS.md`, `docs/agent-ops.md`, repo-docs | Geen secrets in prompts/logs/commits; geen Global API Key; geen auto-merge van guardrails; menselijke goedkeuring voor deploy/DNS/payments/analytics; geen bypass. | `security-secrets-guardrails` |
| Testing/commits | `package.json` scripts, Node-versie, repo-docs | `test:odata-live`, `check:data`, `check:docs`, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`, `check:deploy`; Node 26 voor Astro; atomaire commits, één reden, Engelse messages, Nederlandse gebruiksteksten. | `verify-and-commit` |
| Huidige fase/roadmap | `docs/roadmap.md`, `docs/near-real-time-ingestion.md`, PR #23 | Route-fase 1 prototype; route-fase 2 gepland; route A; live 18 dec; 21 dec niet gemerged; geen gemeten latentie; openstaande beslissingen. | `near-real-time-status` |

## 6. Claude-opzet

### 6.1 `CLAUDE.md` (projectcontext)

Claude Code laadt `./CLAUDE.md` automatisch. `/init` kan een skelet maken, maar review het. De hiërarchie: globale `~/.claude/CLAUDE.md`, project `./CLAUDE.md`, lokale `.claude/CLAUDE.local.md` (gitignored).

Suggestie voor `CLAUDE.md`:

- Project: politieke moties-tool; Astro 5 op Cloudflare Pages; data via GitHub PR; route-fase 1 prototype, route-fase 2 gepland; live 18 dec; geen gemeten latentie.
- Commando's: `npm run test:odata-live`, `npm run check:data`, `npm run check:docs`, `npm run check:ui`, `npm run check:links`, `npm run check:a11y`, `npm run check:web-vitals`, `npm run check:deploy`. Node 26 gebruiken voor Astro/build; default Node 20.9.0 is onvoldoende.
- Regels: één agent standaard; swarm alleen echt parallel/onafhankelijk; taakkaart; read-only default; één schrijver; deterministische checks eerst; data-only deploy na checks; code/feature menselijk; geen auto-merge; atomaire commits; geen secrets; geen verzonnen data; geen realtime/latentie-claim zonder meting.
- Agent/skill-index: de tabellen in deze map, met triggers.
- Huidige status/openstaande beslissingen: database D1/R2, alertroute/eigenaar, preview-hostname/deploystrategie, usability-validatie, kostenmonitor; 21-dec dataapart.
- Stopregels: geen token/wachtwoord vragen; geen force-push; geen guardrails/workflows/own instructions aanpassen zonder menselijke PR; geen deploy/merge zonder toestemming; geen claim zonder bewijs.

### 6.2 Regels (`.claude/rules/*.md`)

Splits de regels in kleine, herlaadbare bestanden, bijvoorbeeld:

- `00-project.md`: project, status, commando's, taal.
- `10-agents.md`: één agent standaard, swarm-triggers, taakkaart, één schrijver, output.
- `20-security-secrets.md`: geen secrets, minimaal privilege, geen Global API Key, geen bypass, guardrails.
- `30-data-ingestie.md`: OData/SyncFeed, top-250, idempotentie, checkpoint, geen harde verwijderingen, monitoring.
- `40-deploy-release.md`: runbook, checks, rollback, data-only exception, menselijke goedkeuring.
- `50-docs-status.md`: gegenereerde staat versus menselijke policy, geen stale status.
- `60-testing-commits.md`: tests/build/links/a11y, atomaire commits, Engels/Nederlands.

### 6.3 Skills (`.claude/skills/<naam>.md` of `<naam>/SKILL.md`)

Maak niet alle 49. Begin met de kern en de projectprocessen:

- Kern: `agent-orchestration`, `claude-code`, `codebase-inspection`, `test-driven-development`, `requesting-code-review`, `software-project-docs`.
- Project: `odata-live-poll`, `cloudflare-deploy-route-a`, `data-refresh-validate`, `usability-protocol`, `security-secrets-guardrails`.
- Later/optioneel: `usability-testing`, `github`, `cloudflare-pages-deploy`, `static-data-website`, `dogfood`, `systematic-debugging`, `blocked-page-recovery`, `spike`, `simplify-code`, `grounded-citations`.

Template per skill:

```markdown
---
name: odata-live-poll
description: Toepassen van de OData live-poll: top 250, idempotent schrijven, checkpoint na geslaagde write, monitoring en tests.
---

# OData live-poll

## Wanneer gebruiken
Bij een nieuwe data-pull, wijziging in de poll of een vraag over idempotentie/monitoring.

## Stappen
1. Lees de bron en de huidige implementatie...
2. Controleer top 250, watermark en checkpoint...
3. Draai `npm run test:odata-live`...
4. Rapporteer wat is gecheckt en wat niet...

## Guards
- Geen harde verwijderingen; `afgedaan` is een vlag.
- Geen claim van live/Cloudflare-publicatie zonder uitvoering.
- Geen secrets in de output.

## Output
Status, wijzigingen, commando's/resultaten, bewijs, risico's, volgende stap.
```

Zet de trigger en de verboden acties expliciet; dat is wat Claude nodig heeft om de skill te herkennen.

### 6.4 Agents (`.claude/agents/<naam>.md`)

Rolprompts met `name`, `description`, `model`, `tools` en een taakcontract. Voorbeeld:

```markdown
---
name: data-ingest
description: Onderzoek en valideer de OData/SyncFeed-pijplijn; read-only voorstel tot implementatie.
model: sonnet
tools: [Read, WebSearch, WebFetch]
---

Je bent een data-ingest-specialist. Werk read-only tenzij de lead om een kleine, gerichte edit vraagt.
- Lees de bron, schema, huidige script en tests.
- Bespreek idempotentie, checkpoint na geslaagde write, top-250, `afgedaan` en monitoring.
- Geef een taakkaart, risico's en een minimale uitvoering.
- Geen claims van live/publicatie zonder Cloudflare/testuitvoering.
- Geen secrets in de output.
```

Gebruik `/agents` om ze te beheren of `--agents` voor dynamische agents. Een subagent is niet automatisch beter; één agent plus checks is de default. Een subagent-briefing is een self-report; verifieer externe effecten.

### 6.5 Settings, hooks en MCP

- `.claude/settings.json`: `permissions.allow/ask/deny`, bijvoorbeeld Read/onderzoeksgereedschap toestaan; schrijven/commit/push ask; `.env`, secrets, force-push en guardrails deny. Review dit bestand; het is projectconfiguratie.
- Hooks: `PostToolUse` voor format/lint/test na writes; `PreToolUse` om secrets, force-push en guardrail-edits te blokkeren; `Stop` voor logging/afsluiting. Hooks zijn deterministisch; geen LLM op elke save.
- MCP: GitHub, Cloudflare en browser/Puppeteer waar nodig. Minimaal privilege; secrets in de client/secret store, niet in prompts. De huidige Cloudflare MCP leest het account maar geeft voor Queues/D1 403; schrijfwerk via de GitHub workflow/tokens. Geen password/login vragen aan de gebruiker.
- Memory: `CLAUDE.md` voor duurzame projectregels; Claude's eigen memory voor sessieleer. Geen secrets in memory; werk de projectregels bij via een PR.

### 6.6 Handoff-prompt voor Claude

Gebruik dit als eerste bericht of in `CLAUDE.md`:

```text
Je neemt het project duiding.tech over. Lees eerst, in deze volgorde:
AGENTS.md, docs/agent-swarm.md, docs/agent-ops.md, docs/roadmap.md,
docs/near-real-time-ingestion.md, docs/deploy.md, docs/usability-test.md,
docs/usability-results-self.md, docs/usability-retest-2.md en
docs/validation-plan-r1-r2.md. Lees daarna docs/claude-migration.md voor de agent/skill-map.

Werkwijze:
- Eén agent standaard. Swarm alleen voor echt parallel/onafhankelijk werk, te veel context of diverse kritiek. Geen swarm voor intake of een eenvoudige fix.
- Maak een taakkaart: doel, niet-doelen, bestandspaden, commando's, acceptatie, bewijs, budget/stop, output en verboden.
- Lees eerst; schrijf alleen na scope. Read-only default, één schrijver per gedeeld bestand.
- Draai deterministische checks (formaat, lint, tests, build, links, a11y, web vitals, data) en rapporteer wat echt is gedraaid.
- Data-only deploy na checks is toegestaan; code/feature wijzigingen blijven menselijk goedgekeurd. Geen auto-merge. Commits atomair, één reden, Engels; gebruiksteksten Nederlands.
- Geen secrets in prompts/logs/commits. Geen Global API Key, geen force-push, geen bypass van login/2FA. Als je een token nodig hebt, stop en verwijs naar GitHub Secrets/secret store.
- Geen verzonnen data/citaten/interviews. Desk-based werk label je als hypothesis. Claim geen realtime of 5-minutenlatentie zonder meting.
- Geen guardrails/workflows/own instructions aanpassen zonder menselijke PR. Geen deploy/merge/DNS/payments/analytics zonder toestemming, behalve de afgesproken data-only exception.
- Als je iets niet kunt of niet weet: controleer de officiële bron en rapporteer het; ga niet uit van het ontbreken van een functie.

Rapporteer: wat veranderd is, wat gecheckt is en met welk commando/resultaat, wat niet gecheckt is, risico's en de volgende concrete actie.
```

## 7. Migratiechecklist

1. Lees de bestanden in de volgorde uit de handoff-prompt; markeer onduidelijkheden.
2. Maak `CLAUDE.md` en `.claude/rules/` met de regels hierboven. Geen secrets.
3. Maak de kernskills plus de vier projectskills (`odata-live-poll`, `cloudflare-deploy-route-a`, `data-refresh-validate`, `security-secrets-guardrails`). Voeg `usability-protocol` en `verify-and-commit` toe als nodig.
4. Definieer de agents/rollen in `.claude/agents/`; standaard één agent, swarm alleen op de triggers uit de tabel.
5. Zet permissions/hooks/MCP in `.claude/settings.json`; review ze. Geen guardrails/workflows/own instructions automatisch aanpassen.
6. Doe een pilot op een kleine, niet-productieve wijziging (bijv. een docs-fout of roadmap-tekst). Draai Claude volledig: lezen, plan, uitvoeren, checks, commit atomair, push feature-branch/PR. Vergelijk de uitvoering met de Hermes-praktijk.
7. Migratie de actieve werkstroom (route-fase 2 workflow/Worker) op een branch; houd Hermes als referentie. Geen live deploy of merge voorafgaand aan checks en menselijke goedkeuring.
8. Werk de status/roadmap bij als de uitkomst dat vraagt; commit atomair en open een PR. Zet nooit een ongedraaid workflow als bewijs.

## 8. Wat niet meekijkt

- Secrets, tokens, `.env`, wachtwoorden, API keys of persoonsgegevens.
- Auto-edit van `AGENTS.md`, guardrails, workflows of de eigen instructies van een agent; die hebben een menselijke PR/approval nodig.
- Auto-merge of auto-deploy zonder toestemming; de data-only exception alleen na deterministische checks en zoals afgesproken.
- Claims van realtime, 5 minuten of gemeten latentie zonder meting.
- Verzonnen data, citaten, marktcijfers of interviewresultaten.
- Swarm voor eenvoudige fixes; een subagentrapport als bewijs; verouderde status als actief; een workflow die niet is gedraaid.
- Alle 49 skills of een hele repo in één context; geef elke agent alleen de relevante slice.

## 9. Huidige status en openstaande beslissingen

- Route-fase 1: lokale OData-poll prototype, 6/6 tests, 250/472, herrun 0/0/472. Geen Cloudflare-worker/queue/D1/publicatie.
- Route-fase 2: gepland; Cloudflare Workers/Queues + D1 (R2 optioneel), GitHub Actions, only-on-change deploy, preview-pilot, monitoring.
- Toegang: route A met twee scoped tokens en drie GitHub Secrets. De gebruiker moet ze nog zetten; de tokens staan niet in chat/repo.
- Live: data van 18 december 2026; 21 december staat op `origin/data/latest` maar is niet gemerged. Geen eind-tot-eind-latentie gemeten.
- Open: database D1/R2, alertroute/eigenaar, preview-hostname/deploystrategie, usability-validatie, kostenmonitor, en apart de 21-dec data.
- PR #23 is open op `feat/odata-live-poll`. De migratie is een aparte docs-PR; pas ze samen als je wilt, maar houd de commits atomair.

## 10. Quick namken

| Woord/verzoek in een prompt | Wat Claude moet doen | Bestand/skill |
|---|---|---|
| "swarm", "subagents", "agent team" | Classificeer of het echt parallel/onafhankelijk is; standaard één agent; taakkaart en één schrijver. | `agent-orchestration`, `docs/agent-swarm.md`, `.claude/agents/` |
| "inspecteer de repo", "wat doet deze code" | Read-only onderzoek, paden/symbols/tests, bewijs en zekerheid. | `codebase-inspection` |
| "schrijf tests", "fix de bug" | Reproduceer, RED-GREEN, tests vóór/after fix, draai commando's. | `test-driven-development`, `verify-and-commit` |
| "review de PR" | Diff review, blokkerende problemen, geen auto-merge. | `requesting-code-review`, `github`, `/review` |
| "docs/status/runbook" | Gegenereerde staat versus menselijke policy; geen stale status. | `software-project-docs`, `docs-status-invariants` |
| "usability" | Protocol, taken, observatie, bewijs, besluiten; geen functies vooraf testen. | `usability-testing`, `usability-protocol`, `dogfood` |
| "Cloudflare deploy/rollback" | Runbook, checks, rollback, menselijke goedkeuring; geen Global API Key. | `cloudflare-pages-deploy`, `cloudflare-deploy-route-a`, `docs/deploy.md` |
| "static data/refresh" | Manifest/checksum/counts, build, checks, data-only deploy; geen stale status. | `static-data-website`, `data-refresh-validate` |
| "live site/browser QA" | Browser/Puppeteer/Playwright, observatie, screenshots, geen claims zonder uitvoering. | `dogfood`, `blocked-page-recovery` |
| "403/bot/paywall" | Blokkade herkennen, veilig alternatief, geen bypass; vraag om alternatief. | `blocked-page-recovery` |
| "Claude Code/CLI/agents" | CLI-flags, print mode, worktrees, agents, hooks, MCP, settings. | `claude-code` |
| "Hermes/skills/memory" | Hermes-configuratie/skills/memory als referentie; niet nodig voor pure Claude. | `hermes-agent` |
| "onderzoek met bronnen" | Bronnen, confidence, geen verzonnen cijfers. | `grounded-citations` |

Als Claude een token, wachtwoord of `.env`-waarde vraagt: stop. Gebruik GitHub Secrets of een secret store; nooit plakken in chat, repo of docs.
