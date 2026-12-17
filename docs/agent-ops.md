# Agent- en werkprocessen

Doel: één plek voor de werklijst, taken en automatische controle, zodat ik niet elke keer hoeveel ik moet vragen. Dit document is het werkplan en de werkinstructie; wat nu draait staat onder “Klaar”. Markeringen tussen haakjes zijn niet actief tenzij hier anders staat.

## Principes

- **Eén reden per commit.** Commits blijven Nederlands en atomisch. Een bot mag geen fix, feature en dependency-update in één commit stoppen.
- **Geen zelfde-gemachtigde acties.** Agents reviewen, testen en rapporteren. Merge, deploy, DNS, betaal-/abonneesacties en Google/GA4/GTM-instellingen blijven voorlopig human-in-the-loop, tenzij een expliciete workflow met groene checks en een aparte approval anders zegt.
- **Geen secrets in repo of chat.** Tokens staan in GitHub Secrets/Cloudflare of in een OAuth-flow. Browser-login alleen via `browser_vault` en alleen met toestemming.
- **Geen verzonnen data.** Markeer onderzoek als desk-based/hypothesis. Geen verzonnen gebruikersquotes, marktcijfers of interviewresultaten.
- **Security en privacy vooraf.** GA4/GTM alleen met verbinding, IDs, consent en privacyreview; geen tracking op een publieke politieke site zonder die afweging.
- **Kosten en schaal.** Free tier eerst; spend limits/alerts; nooit een automatische schaalstap zonder grenzen.

## Roster: wie doet wat

| Rolvermogen | Trigger | Wat doet het | Wat het niet doet |
|---|---|---|---|
| `ci-review` | push/PR | Leest diff, CI-log, build, data-schema, UI/a11y/links en live smoke; commenteert blokkerende of kleine punten met conclusie en bewijs | Merge, deploy of code wijzigen |
| `data-refresh-check` | PR `data/latest` | Valideert snapshot, tellingen, datum, URL's, stemmingtotaal; samenvat wat er veranderd is; ziet duplicaten/leegte/afwijkende counts | Auto-merge of deploy |
| `weekly-qa` | weekly schedule, handmatig | Controleert `/`, `/overzicht`, `/actueel`, detailpagina's, redirects, links, 250/250-marker, a11y/performance en verouderde claims; opent een issue met rapport | Auto-deploy of claim dat alles goed is |
| `deploy-review` | na Cloudflare-deployment (of handmatig) | Vergelijkt live met build: 250-marker, detailpagina's, redirecten, headers, gebroken assets; noteert rollbackstap | Zelftasken of blind deployen |
| `perf-consent` | build/CI of periodiek | Voert web-vitals-smoke uit; bespreekt GA4/GTM/Plausible/consent en RUM-alternatieven; meet alleen wat toegestaan is | Installeren/activeren zonder IDs en consent |
| `triage` | issue/security/duplicaat | Sorteert, koppelt aan roadmap, zet een concreet volgende stap; escaleert privacy/security | Belastbare claims maken of harde beslissingen nemen |

De eerste swarm die nu start, is een analyse van de resterende taken; die resultaten worden in dit document of een aparte backlog samengevoegd.

De uitvoerige versie, onderzoek en triggers staan in `docs/agent-swarm.md`. Nieuwe rollen daar: `docs-sync` (PR/weekly) en handmatige `brainstorm`. `npm run check:docs` controleert de invarianten en schrijft `docs/status.json`/`.md`; dat is gegenereerde staat, geen menselijk beleid.

## Automatische processen

De actieve workflows zijn `agent-review`, `docs-status`, `data-refresh` en `site-qa`. De rest is nog voorgesteld.

1. **PR-gate met data- en UI-controle.**
   - Trigger: `pull_request` op `main`, plus `workflow_dispatch`.
   - Stappen: `npm ci`, `npm run build`, `check:data`, `check:ui`, `check:links`, `check:a11y` waar mogelijk, `check:web-vitals` en `check:docs`.
     - Output: jobstatus en een korte review op de PR (blokkerend/niet-blokkerend) met de generated status.
   - Guardrails: `permissions: contents: read`, timeout, concurrency, geen secrets in logs; bij een data-PR extra check op 250/67170/119/131 en 2023 fractieregels plus het manifest-checksum.
   - Doel: een reviewer hoeft niet alles opnieuw te doen, maar moet de samenvatting en de rode/groene checks zien.

2. **Data-refresh-PR-validatie.**
   - Bestaande `data-refresh` maakt dagelijks een PR `data/latest`.
   - Extra workflow op dat PR: check data en UI; samenvat `fetchedAt`, `top`, `count`, aantal items, items met/zonder stemming, aantal besluiten en stemmen, en of de 250/67170/119/131/2023-cijfers en het manifest-checksum nog kloppen.
   - Bij afwijking: PR-label `data-review`, comment met wat er veranderd is en waarom het mogelijk een gebroken live-pagina is; geen merge.
  - Voorwaarde: de repo-setting "Allow GitHub Actions to create and approve pull requests" aan hebben, of een `DATA_REFRESH_TOKEN` secret met PR-/contents-write. Zonder dat pusst de workflow `data/latest`, maar faalt hij bij PR-creation. Dit is zichtbaar in de run, niet stil.
   - Dit is de plek waar een agent het verschil tussen "nieuwe data" en "kapotte presentatie" maakt.
   - Let op: PR's die de workflow met `GITHUB_TOKEN` aanmaakt, triggeren geen `agent-review` of `site-qa`. PR #8 had alleen Cloudflare Pages. Voer daarom handmatig `check:data`, build, `check:ui`, `check:a11y`, `check:web-vitals`, `check:links` en `check:docs` op de branch, of gebruik een PAT/App voor volledige CI.
   - Ingesteld: de repo-setting "Allow GitHub Actions to create and approve pull requests" staat aan (`can_approve_pull_request_reviews: true`). Voor volledige CI op data-PR's is een PAT/App nodig.

3. **Wekelijkse live-QA.**
   - Trigger: cron (bijv. maandagochtend) en `workflow_dispatch`.
   - Controleer HTTP 200/redirecten, de 250/250-marker, de belangrijkste claims, links, detailpagina's, een lichte a11y- en performance-check.
   - Bij een probleem: issue of PR met repro en evidence; geen directe hotfix. Bij success: geen ruis, alleen een samenvatting.
   - Let op: externe TK-links kunnen 429/403 geven; dat is een waarschuwing, niet automatisch een breach. Gebruik retries en log het onderscheid.

4. **Deploy-review.**
   - Trigger: na een Cloudflare-deployment of handmatig na een deploy.
   - Controleer of live `/overzicht` de 250/250-marker en de stemmingfilter heeft; of `/actueel`, `/` en een paar detailpagina's werken; of redirecten en headers staan.
   - Rapporteer een rollbackplan naar de vorige deploy; pas dan pas terugdraaien.
   - Custom domain/DNS staat in Cloudflare; wijzigingen blijven menselijk goedgekeurd.

5. **Performance: web-vitals-smoke klaar.**
   - `npm run check:web-vitals` start `astro preview`, opent vijf pagina's in echte Chrome en meet LCP/FCP/CLS/TTFB; INP wordt gemeten als er een interactie is. Drempels: LCP 2500 ms, FCP 1800 ms, CLS 0,1, TTFB 800 ms, INP 500 ms. Chrome geeft op sommige statische pagina's geen LCP-entry; dan gebruikt de check FCP als proxy en zet `lcpSource` op `fcp-fallback`.
   - CI: `site-qa` heeft een `perf`-job; `agent-review` voert de smoke na de axe-check uit.
   - GA4/GTM: eerst IDs, consent/privacy en doel; anders een privacy-vriendelijke analytics of geen analytics. Geen tracking zonder die afweging.
   - Gebruik RUM alleen met accurate datapath en een duplicate check.

6. **Triage.**
   - Labels: `bug`, `data`, `a11y`, `perf`, `ops`, `needs-user`, `desk-only`.
   - Elke triage heeft één volgende actie en een eigenaar of een expliciete "geen actie-nu" reden. Geen stille afknijpen.

7. **Docs-status en docs-sync.**
   - `npm run check:docs` valideert data/manifest, 254 buildpagina's, indexerbaarheid/canonicals, sitemap/robots, structured data op alle 250 detailpagina's en een detailpagina met stemming. Het schrijft `docs/status.json` en `docs/status.md`.
   - `agent-review` draait die checks op PR/push en commenteert deterministisch; geen LLM en geen merge.
   - `docs-status` schedule/manual faalt bij drift. Er is nog geen auto-PR/auto-merge; een docs-sync agent stelt minimale diffs voor, een mens merged.
   - Guardrails/workflows/`AGENTS.md` blijven beschermd; geen agent past zijn eigen regels automatisch aan.

## Wat nog niet automatisch mag

- Toekomstige DNS-wijzigingen, nieuwe domeinen en certificaatveranderingen
  blijven menselijk; het huidige custom domein is actief.
- Cloudflare Pages schrijftoegang via MCP is 403; gebruik voorlopig een write-capable token of dashboard. CI mag niet blind met een half token deployen.
- Google/GA4/GTM: geen MCP/account aankoppelen zonder expliciete toestemming en IDs; consent en privacy eerst.
- Echte interviews of gebruikersonderzoek: nog niet; alleen desk-based validatie tot er mensen beschikbaar zijn.
- Auto-merge/auto-deploy op een PR die alleen "groen" is maar zonder data/privacy/securityreview.

## Concrete eerste stappen (status 17-12-2026)

1. **Klaar: 250 moties en directe stemmingen live en gecontroleerd.** `build`, `check:data` (250 items, 67170 in de bron, 119 met één besluit, 131 zonder, 2023 fractieregels, manifest-checksum), `check:ui` (zoeken, filters, reset, stemmingdialog, focusreturn, detailpagina's en de 17-regelstabel per besluit), `check:web-vitals` (5 pagina's in echte Chrome), `check:links` (256 interne, 251 externe en 254 self-references op het eigen domein die worden geïgnoreerd; 429/5xx wordt geretried en blijft een waarschuwing) en `check:a11y` (0 violations/incomplete op `/`, `/actueel`, `/overzicht`, `/privacy` en twee detailpagina's) slaan aan. Alle pagina's hebben `robots: index,follow`, een canonieke URL, Open Graph/Twitter-tags, structured data (WebSite/Organization op home, BreadcrumbList/CreativeWork op detail) en sitemap/robots.
   - Astro 7.5.2 heeft minimaal Node 22.23.4 nodig. Op deze machine werkt Node 26.12.1; gebruik voor lokale builds een Node 22.24.0 of hoger.
2. **Klaar: custom domein en redirect.** `politiek.duiding.tech` is actief op
   Cloudflare; `politiek-duiding.pages.dev` redirect met 301 naar het custom
   domein, inclusief pad en querystring. De middleware zit in
   `apps/politiek/functions/_middleware.js`. Toekomstige DNS-wijzigingen en
   certificaatveranderingen blijven menselijk. Dit is geen bewijs dat een
   nieuw domein of een nieuwe DNS-instelling live is.
3. **Open: `data-refresh`-PR valideren met een aparte check en een korte samenvatting.** De check moet `fetchedAt`, `top`, `count`, aantal items, items met/zonder stemming, aantal besluiten en stemmen, en de 250/67170/119/131/2023-cijfers plus manifest-checksum vergelijken. Bij afwijking: label `data-review`, comment, geen merge.
4. **Open: wekelijkse live-QA toevoegen**, met 429/403 als waarschuwing en een issue bij echte failures. Controleer `/`, `/overzicht`, `/actueel`, detailpagina's, redirecten, links, de 250/250-marker en headers. Geen directe hotfix.
5. **Klaar: `web-vitals`-smoke.** `npm run check:web-vitals` start `astro preview`, meet in echte Chrome LCP/FCP/CLS/TTFB en INP waar beschikbaar, met drempels LCP 2500 ms, FCP 1800 ms, CLS 0,1, TTFB 800 ms en INP 500 ms. `site-qa` heeft een `perf`-job; `agent-review` voert de smoke uit. GA4/GTM/consent blijft achterwege zonder IDs, consent en privacyafweging.
6. **Open: één usability-test met 5–8 mensen** op `/`, `/overzicht`, `/actueel` en een detailpagina. Eerst een echte opdracht (vind een motie, open details, ga naar de TK-bron), daarna pas een nieuw verhaal of feature bouwen.
7. **Open: snapshot reproduceerbaar maken.** Fetch → valideer → manifest met telling/datum/bron/checksum → build. Dagelijkse refresh-PR met samenvatting, zonder auto-merge of auto-deploy.
8. **Klaar: agentdocumentatie en deterministische checks.** `AGENTS.md`, `docs/agent-swarm.md`, `npm run check:docs`, `docs/status.json`/`.md`, `agent-review.yml` (read-only, deterministisch) en `docs-status.yml` (schedule/manual, faalt bij drift). Geen LLM en geen auto-merge.
9. **Klaar: SyncFeed SQLite-prototype.** `scripts/sync-feed-db.mjs` seedt 250 moties/2.346 fractieregels, is idempotent (herhaling 0/0/250) en slaat checkpoint/status op. Resume vanaf pagina 2 voegde 250 entiteiten toe (500 totaal) zonder extra moties. Geen publicatie/monitoring; eerst categorieën/filters en versie-logica verifiëren.

## Openstaande beslissingen voor jou

- Wil je automatische reviews op PRs (comment/issue) of eerst handmatig?
- Wil je een LLM-review via API? Dan eerst secret/modelkeuze, scope en een eerste menselijke goedkeuring.
- Wil je dat een bot een data-PR of docs-PR mag voorstellen, maar nooit samenvoegen?
- Welke analytics wil je: geen, privacy-vriendelijk, of GA4/GTM met consent?
- Wie mag de Cloudflare-deployment trigger en wie mag DNS doen?
- Wanneer starten echte gebruikersonderzoeken (en wie recruitt)?