# Demand and market research: government open-data tooling

Status: research note, not a build decision.
Scope: Dutch parliamentary motions and similar government open-data APIs, with a
focus on a public web app that could expose motions, alerts, documents and
linked context. Comparable tools in the UK and EU are included where they help
distinguish demand from supply.

This note separates observed evidence from inference. Several usage figures are
self-reported by tool developers and should not be treated as audited market data.

## Bottom line

Demand is strongest around **monitoring and alerting** over motions, dossiers,
votes and follow-up items. It is weaker around a generic raw-data search portal
or a casual consumer browsing tool.

The market already contains a free, open-source, high-usage option (OpenTK), two
Dutch motion-specific products with free and paid tiers (MotieRadar and
MotieAlert), and broader commercial political/media monitoring products
(Polpo, 1848, ANP). A viable new product probably needs a specific wedge, a
strong alert/monitoring workflow, and a sustainable support model rather than
another undifferentiated document search.

The clearest documented gaps are:

- the Eerste Kamer and a complete legislative cycle;
- full-text document search, because the official APIs expose metadata and
  links, not document text;
- linking a motion to its vote, government response, ministerial pledge and
  implementation;
- free depth for small NGOs, small newsrooms and individual users;
- municipal/regional fragmentation.

## Demand segments

| Segment | What they need | Demand signal | Caveat |
|---|---|---|---|
| Lobbyists, public-affairs professionals, NGOs | Track a dossier, motion, amendment, question or ministerial letter; get alerts before decisions; follow up | OpenTK users include lobbyists, journalists and ministry/faction staff; commercial products sell comparison, feeds and export | Paid monitoring is clear; free civic depth is underserved |
| Journalists, small newsrooms | Verify votes, get context, export data, monitor readings/amendments | MotieRadar sells journalist tiers at EUR 19/EUR 49 per month | Qualitative demand; no published newsroom usage volumes |
| Civil servants, faction/committee staff | Watch a dossier/committee, get notified when dates or answers change | OpenTK accounts from ministry/faction staff; feature requests from the open-data team | Embedded in organisations; hard to quantify; alert fatigue risk |
| Researchers, civic-tech/academia | Stable data for text/vote analysis, links between motions, bills, committees and members | OpenTK, openkamer, tkapi and MCP layers exist; much documented research is municipal, not Tweede Kamer | Moderate for Tweede Kamer; municipal demand may be stronger |
| Citizens, civically engaged users | Plain-language explanation, party comparison, topic tracking, “what did parliament decide” | Real but unquantified; Parlement.com is an explainer, not a live tracker | Consumer browsing may be satisfied by official tools |
| Lawyers, advocates, legal aid | Dossier history, amendments, pledges, document text | Plausible need; no direct evidence of tooling or usage | Treat as unproven for now |
| Developers/integrators | Build apps, feeds, dashboards or AI agents on a stable licensed dataset | OData/SyncFeed are keyless and CC-0; openkamer/tkapi and MCP wrappers exist | API churn, 250-row paging and lack of full-text are barriers |

Strongest demand signals, in order of usefulness:

1. OpenTK’s reported usage: 400+ accounts from ministry/faction staff,
   journalists, lobbyists and one MP, with about 1,000 monitors; self-reported
   figures include 8,000 weekly active users, 1,700 monitors, 2,000
   notifications/day and 100,000 queries/day. These are developer-reported and
   come from different timeframes; they validate a niche, not a market size.
2. MotieRadar pricing and journalist-oriented tiers: EUR 5.99 Pro, EUR 19
   Uitgevers and EUR 49 Uitgevers Pro per month including VAT; 67,130 motions
   since 2005; XML/JSON feeds, export and CMS integration. This is concrete
   commercial demand for motion-specific monitoring.
3. MotieAlert’s paid tier at EUR 5.99 per month and its coalition/party
   comparison, StemKompas and AI explanation features.
4. The need to expand beyond the Tweede Kamer: OpenTK’s developer is seeking
   funding for decentralised documents; Woo alerts and internet consultations
   have been added.
5. The Eerste Kamer gap: a data request for a Senate-style API was closed as
   “data not available”; only scraping is possible.
6. Volume: about 4,440 motions in 2025, about 70% more than in 2009; 15,992
   zaken, 982 amendments and 4,935 government letters. Manual tracking is
   impractical at that volume.

## Existing alternatives

- **OpenTK / opentk.nl (Bert Hubert)**: free, open-source, full-text search,
  document/zaak/dossier context, entity monitors and email alerts. Coverage is
  Tweede Kamer; it also adds Woo alerts and internet consultations. Strengths:
  fast entity-based alerting and strong context. Weaknesses: single-maintainer
  concentration, plain UI, no Eerste Kamer and no chat/summarisation found.
- **MotieRadar (Pixio B.V.)**: free tier plus paid tiers; motion archive since
  2005, faction votes, coalition analysis, StemWijzer, MotieBot, export and
  feeds. It is motion-specific and journalistic/professional oriented. Its
  “over” page says data is refreshed quarterly; that may be metadata freshness
  rather than content lag, so verify before claiming real-time readiness.
- **MotieAlert**: free plus EUR 5.99 Pro; coalition unanimity analysis, party
  comparison, StemKompas, newsletter, exports and AI explanations. Its homepage
  shows implausible counts (4.6 million motions, 55.5 million votes) against
  the Kamer’s roughly 67,000 motions; those numbers should not be used as volume.
- **1848 Monitor**: broad Dutch/EU document index; free base and a Pro tier
  advertised around EUR 100/month. It appears to rely heavily on scraping
  tweedekamer.nl and has a confusing free/Pro boundary. Useful for breadth, not
  for a verified motion lifecycle.
- **Polpo**: broader political/media monitoring across Tweede Kamer, Eerste
  Kamer, Rijksoverheid, EU, local government and media, with AI triage and team
  sharing. No public price; commercial and broad rather than motion-specific.
- **ANP Politieke Monitor**: quote-based professional monitoring with a claimed
  archive from 1955; broad media/political monitoring.
- **Official Tweede Kamer services, email attendances and Debat Direct**: free
  and authoritative, but fragmented. Attendances are per page and require
  subscription; there is no cross-cutting motion monitoring.
- **openkamer / tkapi / MCP wrappers**: developer-friendly research and AI
  access. Good for technical users, less consumer-friendly.
- **Parlement.com**: reference/explainer site for procedure and terminology,
  not live tracking.
- **TheyWorkForYou**: UK-only; useful as a model for alerts and civic
  infrastructure, not a Dutch competitor.

## Gaps and product implications

- **Complete cycle**: a motion-specific lifecycle view linking the motion or
  amendment to debate, vote, government response, pledge and delivery is a
  clearer differentiator than another search interface.
- **Full text**: the API does not index document contents. A product needs a
  ingestion/extraction/index pipeline, OCR only where necessary, and transparent
  quality signals for scans, corrections and versions.
- **Eerste Kamer**: no official API. A complete-cycle product would need
  scraping and a clear legal/accuracy disclaimer; do not promise it in v1.
- **Free civic depth**: NGOs, small newsrooms and individuals need usable free
  export/alert depth. Commercial tiers can cover organisational monitoring.
- **Shared monitors**: organisational watchlists and routing to email, chat, RSS
  or webhooks are mostly commercial features; open shared monitoring is a gap.
- **Pledge follow-through**: the Toezeggingenregistratie is an under-exploited
  data source. Linking pledges to specific motions and measuring delivery is
  not a standard public view.
- **Lobby/interest data**: registers exist separately (Integrity Watch, Open
  Lobby); a “who is pushing this dossier” view is not integrated.
- **Lawyers**: plausible but unproven; validate before building.
- **Accessibility**: PDFs are often inaccessible; OpenTK makes reading copies
  for blind and low-vision users. Accessibility is both a user need and a
  legal obligation in the EU.

## Technical demand and scale

Data volumes and update behaviour are manageable by ordinary web standards,
but the hard parts are parsing, OCR, relevance and freshness.

Live entity counts observed on 2026-12-16: 347,516 zaken, 744,226 documents,
102,485 activities and 1,052,896 votes. Counts include deleted/placeholder
records unless filtered; active distinct records may be lower.

2025 activity from Open Data Index: 15,992 zaken, 4,440 motions, 982
amendments and 4,935 government letters. Motions are about 12 per calendar day,
or roughly 30 per sitting day. Documents and votes are larger and more bursty.

Illustrative demand scenarios, not measurements:

| Scenario | Daily users | Searches/day | Average QPS | Estimated peak QPS |
|---|---:|---:|---:|---:|
| Small civic launch | 1,000 | 10,000 | 0.12 | 5–20 |
| Successful niche site | 10,000 | 100,000 | 1.2 | 20–100 |
| Major news/election spike | 100,000 | 1,000,000 | 12 | 200–1,000 |

Typical concurrency is likely dozens to low hundreds; a major debate or news
event could push it to hundreds or low thousands. New documents average about
100–300 per day, with much higher sitting/budget/election bursts.

The official APIs are neartime, not realtime. OData and SyncFeed use pages of
up to 250 entities. Use SyncFeed for an incremental mirror and incremental
updates; use OData for targeted queries and joins. The APIs do not provide
full-text search.

Architecture options:

- **Search**: SQLite FTS5 or a small embedded index is a strong first version
  for this corpus; Meilisearch/Typesense are good if search quality and facets
  matter more than operational simplicity; OpenSearch/Elasticsearch is usually
  overkill unless there is a clear analytics requirement.
- **Ingestion**: SyncFeed mirror → identify document resources → download
  PDF/HTML/text → extract text (OCR only for scans) → clean/chunk → index →
  retain source links and versions. Keep raw and extracted text for re-indexing
  and RAG.
- **Chat/RAG**: defer free-form chat. Add bounded, citation-first summarise and
  compare actions after search/alerts validate demand. If chat is built, use
  hybrid retrieval, metadata filters, reranking, source links and refusal when
  evidence is insufficient. Treat retrieved text as untrusted input.
- **Alerts**: poll SyncFeed every 1–5 minutes or use a webhook if available;
  maintain a high-water mark; dedupe on entity/version; collapse matches; offer
  digests for broad terms. Email is cheap but deliverability and support are
  larger costs. Illustrative SES pricing is about USD 0.10 per 1,000 emails
  on à la carte and 0.16 on Essentials for newer accounts; 100,000 emails/month
  is roughly USD 10–16 plus compute. Verify current pricing.
- **Storage/OCR**: about 138 GB of PDFs in one full mirror is cheap at list
  price; Cloudflare R2 has 10 GB-month free, free egress, and about
  USD 0.0185/GB-month from 2027. OCR is the uncertain cost: Textract is about
  USD 1.50 per 1,000 pages for the first 1 million and 0.60 after; a hypothetical
  10-page/10%-scan assumption gives about USD 1,100–5,400 one-time. Sample and
  classify documents first; many PDFs are text-native. Treat these as
  illustrative, not quotes.
- **Hosting**: static pages and search can sit comfortably on Cloudflare/edge
  infrastructure, but ingestion, OCR, search and LLM calls need queues and
  background workers. Free-tier limits (for example 100,000 requests/day,
  10 ms CPU and 50 subrequests per invocation for Workers) are not a plan for
  heavy ingestion or chat. Verify current limits.

## How to measure demand before building

- Interview 15–20 target users across the strongest segments: lobbyist/NGO,
  journalist, civil servant/faction staff, and a researcher.
- Prototype one workflow end to end: a motion → its vote → government response
  → ministerial pledge → alert when the answer or pledge changes.
- Measure alert opt-ins, return use, export/feed use and willingness to pay or
  donate. Ask for a concrete budget or procurement path, not just interest.
- Keep a gold query set and quality metrics: zero-result rate, refinement,
  click-through, precision/recall, time-to-index, failed downloads and OCR
  confidence.
- Track data freshness and source failures; publish them. A stale alert is
  worse than no alert.

## Product recommendation

Build a focused overview and monitoring layer, not a broad raw-data portal:

1. Motions/dossiers with a clear lifecycle and linked votes, documents and
   government responses.
2. Alerts by dossier, party, member, committee, document type or keyword, with
   a summary and a source link.
3. Export/feeds for journalists and organisations.
4. Free civic access and shared organisational monitors; paid tiers for
   advanced feeds, team workflows or export.
5. Eerste Kamer and full chat/QA later, after the core workflow is validated.
6. A sustainable support model: free public interface, paid organisational
   tiers, grants/sponsorship or procurement where relevant. A single-maintainer
   hobby model is a risk; document ownership and maintenance explicitly.

## Evidence and caveats

Observed: official API documentation and dataset counts, product pricing/features,
the Eerste Kamer data-request outcome, the iBestuur interview, the 2019 Tweede
Kamer letter, and technical/architecture details from OpenTK and its developer.

Self-reported: OpenTK usage numbers, product corpus counts and some feature
claims. Inference: segment sizing, willingness to pay by segment, and whether a
new product would capture demand.

Not established: independent traffic/usage/revenue data for any comparable; a
survey of user segments; lawyer demand; and whether “refresh quarterly” means
content lag or metadata freshness.

Sources consulted include:

- https://ibestuur.nl/digitalisering-en-democratie/informatiehuishouding/de-website-die-live-bijhoudt-wat-er-speelt-in-den-haag
- https://motieradar.nl/pro
- https://motieradar.nl/over
- https://www.motiealert.nl/
- https://berthub.eu/tkconv/
- https://github.com/berthubert/tkconv
- https://app.1848.nl/app
- https://polpo.com/nl/
- https://polpo.com/nl/faq/
- https://www.theyworkforyou.com/about/
- https://www.theyworkforyou.com/help/
- https://www.mysociety.org/about/funding/
- https://research.mysociety.org/html/impact-report-2026/
- https://opendata.tweedekamer.nl/documentatie/introductie
- https://opendata.tweedekamer.nl/veelgestelde-vragen/techniek
- https://opendata.tweedekamer.nl/documentatie/odata-api
- https://opendata.tweedekamer.nl/documentatie/syncfeed-api
- https://www.opendataindex.nl/bron/tweedekamer-opendata
- https://data.overheid.nl/community/datarequest/open-data-eerste-kamer
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/r2/pricing/
- https://aws.amazon.com/textract/pricing/
- https://aws.amazon.com/ses/pricing/
