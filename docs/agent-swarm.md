# Swarm en agentwerking in dit project

Status: 17 december 2026. Dit document is het ontwerp en de werkinstructie voor
agents. Het is niet bewijs dat elke trigger al actief is; wat er nu echt draait
staat onder “Nu geïmplementeerd”.

## Kernbeslissing

Gebruik per definitie één agent. Een swarm alleen als de taak echt
parallel/onafhankelijk is, veel context vereist of diverse kritiek nodig heeft.
Voor routine-PR-controles, kleine fixes en documentatiewerk is één agent plus
deterministische checks goedkoper en betrouwbaarder.

Een swarm is geen manier om een vaag verzoek uit te voeren. Eén planner
vertaalt de input naar één of meer taakkaarten. Elke worker krijgt één
beslissende vraag, een klein contextslice, een budget en een strak outputschema.
Daarna integreert één writer of er wordt niets geschreven.

## Wat onderzoek zegt

- Anthropic (2025) over multi-agent research: een lead met parallelle
  subagents werkt goed voor breed onderzoek; subagents comprimeren context en
  verminderen path dependency. Elke subagent heeft een doel, outputformaat,
  tools en grenzen nodig. Hun data: agents circa 4× zoveel tokens als een chat,
  multi-agent circa 15×. Dat is een kostenwaarschuwing, geen aanbeveling om
  altijd te swarmen. Ook: geen 50 subagents voor simpele vragen; outputs naar
  bestanden in plaats van alles door de lead te kopiëren; evalueer op eindstaat.
  Bron: https://www.anthropic.com/research/multi-agent-research-system
- Nature Machine Intelligence (2026), “Capable language models can outgrow the
  benefits of collaboration”: met vaste compute is een sterke single-agent
  vaak de robuustere baseline. Multi-agent kost in die studie 1,4–4,7× zoveel
  tokens en 2,6–5,8× zoveel latency, met kleine of zelden significante winst.
  Boven ongeveer 3–4 agents per vaste compute wordt de per-agent capaciteit
  te dun; communicatie groeit superlineair. Bron:
  https://www.nature.com/articles/s42256-026-01268-y
- CodeAgents (2025) laat zien dat multi-agentredenering gecodeerd en
  token-efficiënter kan worden, vooral bij duidelijke, gestructureerde taken.
  Dat past bij checks en proces, minder bij open brainstormen.
  Bron: https://arxiv.org/html/2507.03254v1
- Brainstormingonderzoek (2024) vindt kleine winst van multi-model
  brainstorming op sommige taken, maar bij domeinspecifieke onderwerpen kunnen
  agentbijdragen irrelevant zijn. Gebruik drie rollen plus synthesizer, niet
  negen personas. Bron: https://arxiv.org/pdf/2406.06561

Praktijkregel: meet bij twee of drie representatieve taken of een swarm een
single agent verslaan in kwaliteit, tokens en reviewer-tijd. Verlies je die
winst, schrap de swarm.

## Patroon

- Intake/intake-planner: één agent. Zet het verzoek om in één taakkaart of
  meerdere onafhankelijke kaarten. Swarm niet de intake zelf.
- Parallelle read-only workers: 2–4 voor normale onderzoek/review; 5–9 alleen
  voor breed, orthogonal onderzoek met parent-review.
- Eén writer bij gedeelde files. Geen parallelle writes naar dezelfde bestanden.
- Reviewer/integrator: dedupe claims, controleer bewijs, voer deterministische
  checks uit, vergelijk met acceptatiecriteria.
- Mens: merge, deploy, DNS, betaal-/abonneesacties, analytics/GTM en productie-
  secrets blijven human-in-the-loop tenzij een expliciete workflow met groene
  checks en aparte approval anders zegt.

## Taakkaart

```text
Goal: [beslissing of uitkomst]
Non-goals: [wat niet veranderd mag worden]
Scope: [bestanden/paden/commando's]
Context: [alleen de slice die de worker nodig heeft]
Acceptance: [waarneembare checks/bewijs]
Evidence rules: [bronnen, confidence, geen verzonnen feiten]
Budget/stop: [max toolcalls/tokens/tijd; stopconditie]
Output: [schema of rapportvorm]
Prohibited: [geen writes/no deploy/geen secrets/geen scope creep]
```

Voorbeeld: “moet optimaal zijn voor SEO”.

- Goal: technische en content SEO verbeteren zonder bestaande inhoud te breken.
- Non-goals: nieuwe features, tracking toevoegen, data overschrijven.
- Scope: `apps/politiek/src/pages`, `dist`, sitemap/robots, headers.
- Acceptatie: geen `noindex`, canonical/Open Graph/sitemap/robots goed, build
  en checks groen, geen regression op detailpagina's.
- Commandos: build, `check:ui`, `check:links`, `check:a11y`, `check:web-vitals`, plus een gerichte
  SEO-check.
- Budget: max 20 toolcalls of 30 minuten; stop bij bewijs.
- Output: bevindingen met bestand/regel of URL, voorgestelde diff, wat niet
  gecheckt is.

Daarna beslist de planner of parallel kan: technische SEO, content, prestaties
en juridisch/risico zijn gedeeltelijk onafhankelijk, maar delen bestanden.
Eerst scope vastleggen, daarna parallel read-only onderzoek, daarna samenvoegen.

## Roster voor dit project

| Rolvermogen | Trigger | Wat doet het | Wat het niet doet |
|---|---|---|---|
| `intake/planner` | bericht/issue | Maakt taakkaart, kiest single vs swarm, bepaalt volgorde | Wijzigt geen code |
| `ci-review` | PR/push | Leest diff, CI-log, build, data-schema, UI/a11y/links; commenteert blokkerende/niet-blokkerende punten met bewijs | Merge, deploy of code wijzigen |
| `data-refresh-check` | PR `data/latest` of dagelijkse schedule | Valideert snapshot, tellingen, datum, manifest-checksum, stemmingtotaal; samenvat veranderingen | Auto-merge of deploy |
| `docs-sync` | PR touching `docs/**`, `package.json`, workflows of weekly schedule | Zoekt verouderde claims/cijfers/links, stelt minimale diff voor in PR | Guardrails/workflows/self-instructions automatisch wijzigen |
| `weekly-qa` | weekly schedule/manual | Controleert live pagina's, links, 250-marker, a11y/performance, verouderde claims; issue bij probleem | Auto-deploy of claim dat alles goed is |
| `deploy-review` | handmatig na deploy of schedule | Vergelijkt live met build, smoke-tests, rollbacknotitie | Blind deployen of zelftasken |
| `perf-consent` | build/CI of periodiek | Web-vitals-smoke; bespreekt analytics/consent/RUM | GA4/GTM installeren zonder IDs/consent/privacy |
| `triage` | issue/security/duplicaat | Sorteert, koppelt aan roadmap, één volgende actie | Belastbare claims of harde beslissingen |
| `brainstorm` | handmatig/op verzoek | Drie rollen plus synthesizer; opties met kosten/risico/bewijs | Consensus als bewijs of 9 personas |

## Triggers en loopguards

| Trigger | Gebruik | Standaardtoegang | Ruis |
|---|---|---|---|
| PR/push | review, docs-sync, data-validatie | read-only + comment/proposed PR | path filters, dedupe, bot-event exclusion, concurrency |
| Schedule | drift/QA/data | read-only + issue/proposed PR | cooldown, geen nieuws = geen ruis, max runs |
| Issue/label | triage/classificatie | read-only | label gating, één volgende stap |
| Manual dispatch | deploy/refresh/review na menselijke actie | expliciete toestemming voor die actie | doel/environment bevestigen, actor loggen |
| File save/hook | format/lint/test/build | deterministisch | snel; geen LLM per keystroke |

Loop- en kostenguards:

- Idempotent: herhaalde events maken geen dubbele issues/PR's/commits.
- Dedupe op issue/PR/commit/pad/execution ID; negeer bot-events die dezelfde bot opnieuw triggeren.
- Concurrency per branch/workflow; cancelled superseded runs alleen als veilig.
- Cooldown/max runs voor schedules; geen retry-stormen.
- Path filters; core checks blijven bij codewijziging.
- Dry-run bij nieuwe triggers; eerste write/merge/deploy met menselijke goedkeuring.
- Timeouts/budgetten; security/privacy fail closed, optionele QA fail open met duidelijke waarschuwing.

Minste privileges:

- Read-only standaard; write only voor de specifieke bot-PR/issue-job.
- Secrets in GitHub Secrets/secret store, nooit in prompts/logs/commits.
- Geen breed accounttoegang om een smalle taak te compenseren.
- Menselijke goedkeuring voor merge, deploy, DNS, payments/subscriptions,
  analytics/GTM en productie-secrets.

## Token-efficiëntie

- Single agent default; swarm alleen bij echte paralleliteit, contextoverlast of
  diverse kritiek.
- Elke worker krijgt exacte paden, regels, commando's en wat het negeert. Niet
  de hele repo of hele logs.
- Werk met `rg`, gerichte leesoperaties, `git diff` en kleine outputs. Vermijd
  breed `ls`/`cat` en herhaalde exploratie.
- Workers schrijven artefacten naar een scratchpad/map; de lead leest
  samenvattingen, checks en paden, niet volledige transcripts.
- Outputschema: status, samenvatting, bevindingen met ernst/bewijs/confidence,
  bestanden, voorgestelde wijziging, risico's, niet-gecheckt, volgende stap.
- Budget en stopconditie: acceptatie halen = stoppen; geen eindeloze toolcalls.
- Goedkoop model voor triage/formatteren, sterker model voor architectuur/debug.
- Meet tokens, latency, retry-rate, acceptance-rate en reviewer-tijd. Een
  subagent-summary is een self-report; verifieer externe effects met een echt
  handvat (URL, commit/deploy-ID, checkoutput).

## Brainstorm-protocol

Voor product-/architectuurbeslissingen:

1. Drie rollen: gebruiker/waardering, uitvoering/operatie, risico/ethiek.
2. Elke rol geeft 2–3 opties met kosten, risico's, voor- en nadelen en bewijs.
3. Eén synthesizer of de mens kiest. Geen stemmen als vervanging van bewijs.
4. Voer een pre-mortem uit: “waarom faalt dit?” en wat zou het falsifieren?
5. Label hypothesen; voor politieke/juridische/privacy-vragen is een mens met
   die context nodig.

Niet doen: negen personas, consensus als bewijs, agents die feiten verzinnen,
of een brainstorm op elke push.

## Documentatie: gegenereerde staat vs menselijke regels

- Gegenereerd: `docs/status.json` en `docs/status.md` uit checks: tellingen,
  buildpages, checkresultaten, datum. Deterministisch, zonder verzonnen proza.
- Menselijk eigendom: `AGENTS.md`, `docs/agent-ops.md`, workflows en
  guardrails. Een docs-sync agent stelt minimale diffs voor in een PR; een mens
  merged.
- Bescherm guardrails/workflows tegen auto-merge; een bot-PR die die aanpast,
  vereist expliciete review.
- Weekly driftcheck: vergelijk invarianten (cijfers, datum, verouderde claims,
  links) en open alleen iets als er echt iets stale is. Geen bevindingen = geen
  ruis.
- Nooit een agent laten zijn eigen instructions of triggerregels aanpassen zonder
  een menselijke diff.

Voor dit project horen deze invarianten in de check: 250 items, 67170 moties in de bron, 119 met één direct stemmingbesluit, 131 zonder, 2023 fractieregels, 254 pagina's, geen `noindex`, sitemap/robots en het
manifest-checksum. De check leest deze waarden uit de data/manifest waar
mogelijk; geen harde waarden in prompts die verouderen.

## Nu geïmplementeerd

- `AGENTS.md` met de kernregels voor agents.
- `docs/agent-swarm.md` met dit ontwerp.
- `scripts/check-docs-state.mjs` plus `npm run check:docs`: controleert data,
  manifest, build, robots/sitemap/canonical/indexeerbaarheid, structured data
  op alle 250 detailpagina's en schrijft `docs/status.json`/`.md`.
- `scripts/check-web-vitals.mjs` plus `npm run check:web-vitals`: echte Chrome
  smoke op `/`, `/actueel/`, `/overzicht/` en twee detailpagina's, met
  LCP/FCP/CLS/TTFB en INP waar beschikbaar; CI in `site-qa` en `agent-review`.
- `.github/workflows/agent-review.yml`: read-only PR/push-review met build en
  checks, plus een PR-comment waar een PR bestaat. Geen LLM en geen schrijftoegang
  tot code.
- `.github/workflows/docs-status.yml`: schedule/manual draait de docs-check en
  faalt bij drift. Geen auto-PR/auto-merge.

## Nog niet geïmplementeerd

- Een LLM-review via API: die wil een expliciete secret/modelkeuze en een
  eerste menselijke goedkeuring. De workflow is nu deterministisch.
- Een bot die automatisch een docs-PR opent en daarna samenvoegt. Dat blijft
  handmatig tot er meetbaar waarde is en loops zijn geblokkeerd.
- Continue monitoring met alerts op lag/tokenkosten. Begin met wekelijkse QA
  en handmatige deploy-review.
- Echte interviews/gebruikersonderzoek; nog steeds desk-based.

## Meet en prune

Voor twee weken: tel per trigger runs, tokens, latency, retries, acceptance en
reviewer-tijd. Behoud een trigger alleen als hij iets vindt dat je anders
gemist hebt. Schrap de rest. Een agent die alleen bevestigt wat CI al zegt,
is geen waarde maar kosten.