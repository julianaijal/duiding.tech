# Interview plan: validate demand for a Dutch parliamentary motions tool

Status: plan only; no interviews conducted yet.
Goal: test whether a focused monitoring/overview product for Dutch parliamentary
motions has real demand, which segments pay or use it, and what workflow should
be built first. This is a demand-validation exercise, not a sales pitch.

## 1. What we are testing

We need evidence for these hypotheses:

1. Professionals and organisations need alerts and a lifecycle view, not just
   another document search.
2. A free civic core plus paid organisational/export/feed tiers is a viable
   model.
3. The strongest wedge is one of: sector NGOs/lobbyists without budget, small
   journalists, or civil servants/faction staff who need timely alerts.
4. Users would trust a public interface built on official CC-0 data if it
   showed source links, freshness and data-quality caveats.
5. Free-form chat/summarisation is not necessary in the first version; bounded
   summaries/actions are enough.

We are also testing negative evidence: what people already use, what they pay
for, and where the official site or existing tools are good enough.

## 2. Target segments and sample

Aim for 15–20 interviews, with at least 3–5 per core segment. Mix experience
levels and organisation types; do not only interview people known to use OpenTK.

Core segments:

- **Lobbyists, public-affairs professionals and NGOs** (5–7 people)
  - track a policy dossier, motion, amendment, question or ministerial letter;
  - need alerts before decisions and follow-up.
- **Journalists and small newsrooms** (4–5)
  - verify votes, get context, export data, monitor readings/amendments.
- **Civil servants, faction staff or committee staff** (4–5)
  - watch a dossier/committee, get notified of dates/answers, follow up.
- **Researchers/academic or civic-tech users** (3–4)
  - stable data for text/vote analysis, links between motions, bills,
    committees and members.

Optional/secondary, only if they come up or time allows:

- Citizens/civically engaged users (2–3) for plain-language and topic-tracking
  needs.
- Lawyers/advocates (1–2) to test whether the need is real. Treat as unproven.

Recruit through existing communities and networks: OpenTK/MotieRadar user
lists where allowed, parliamentary/NGO networks, journalism associations,
research networks, LinkedIn/newsletters, conferences and personal referrals.
Do not rely only on people who already use one tool. Offer 30–45 minutes,
be clear that this is research, and do not pitch a product during the interview.

## 3. Method

Semi-structured interviews, 30–45 minutes, recorded only with consent. Ask
about recent concrete cases, not hypotheticals. Use a short interview guide;
follow up on specifics and contradictions.

Suggested flow:

1. Context and role (5 min): organisation, policy area, how they follow the
   Tweede Kamer today, tools they use, who else is involved.
2. Recent example (10–15 min): walk through one recent motion/dossier/question
   from first attention to follow-up. What triggered it? What did they need?
   What did they do? What was missing? How long did it take?
3. Current tools and pain (10 min): official site, OpenTK, MotieRadar/MotieAlert,
   email alerts, spreadsheets, CMS, internal systems. What works? What breaks?
   What do they pay for? What do they wish existed?
4. Alerts and workflow (5–10 min): what should trigger an alert? Who receives
   it? Email, chat, RSS, calendar? How often? How avoid fatigue? What does
   “before a decision” mean in practice?
5. Data and trust (5–10 min): which data do they need? Source links,
   versions/corrections, votes, responses, pledges, lobby/interest data.
   What makes them trust or distrust a source? What happens when data is stale
   or wrong?
6. Willingness to pay/use (5–10 min): current spend, procurement/budget path,
   free vs paid, what would be worth paying for, price expectations, approval
   process. Ask for a concrete range and a “must have” list.
7. Close (5 min): referrals, access to a recent document/case, permission to
   follow up, and whether they would test a prototype.

Do not ask leading questions like “would you use this?” Instead ask: “What do
you do today when you need to know X?” and “What happened last time?”

## 4. Questions by focus

**Lobbyists/NGOs/public affairs**

- What dossiers or motions do you track? How did you choose them?
- What happens when a new version, amendment or vote appears? How do you find
  out?
- What do you do with an alert? Who acts on it?
- What do you currently pay for, if anything? What is included?
- What would make you switch from an existing tool or from manual monitoring?

**Journalists/small newsrooms**

- Which stories or stories-in-progress need Tweede Kamer context? How do you
  verify votes and links?
- What do you need before filing: timeline, vote breakdown, documents, expert
  context?
- What do you export or paste into your CMS? How often?
- What would make an alert useful rather than noise? What would you ignore?

**Civil servants/faction/committee staff**

- Which committees/dossiers do you monitor? What do you need to know and when?
- What alerts are useful, and what is too much? How do you handle priority?
- How do you use official attendances, question lists or internal systems?
- What would make alerts actionable for your role?

**Researchers**

- What data do you need for a recent study? How do you extract/clean it?
- What would make a dataset trustworthy: versions, links, documentation,
  reproducibility?
- What would you pay for, if anything, or is this mainly grant/civic work?

**All**

- What is the last thing you had to do manually that you wish were automatic?
- What are the consequences of missing something?
- What would make you stop using a tool?
- What would you need to see before trusting it with work?

## 5. Analysis and decision criteria

For each interview, capture:

- segment, role, organisation type, tools used, current spend (if known);
- concrete recent case and workflow;
- jobs-to-be-done and triggers;
- pain severity and frequency;
- willingness/ability to pay and procurement path;
- data/trust requirements;
- quotes and contradictions;
- would they test a prototype? (yes/no/unknown).

Build a segment matrix: segment, problem, current alternative, willingness to
pay, priority, fit with our proposed wedge. Look for patterns, not one-off
enthusiasm.

Go/no-go criteria should be set before interviews. For example:

- At least a few independent users in one or two segments describe the same
  high-frequency, high-cost problem.
- Several have a budget or procurement path, or a clear institutional sponsor.
- A prototype workflow shows measurable use: opt-ins, return visits, exports,
or task completion.
- The proposed wedge beats the status quo on speed, reliability or context, not
  just features.

If the evidence points to civic users only with no budget, consider a public-
interest/donation/sponsorship model and validate sustainability separately.

## 6. Prototype test after interviews

Test one workflow end to end with 5–10 users: a motion → its vote → government
response → ministerial pledge → alert when the answer or pledge changes.

Measure:

- task completion and time to answer;
- alert opt-ins and return use;
- export/feed use;
- whether users understand freshness/source caveats;
- willingness to pay or sponsor, and the path to it.

Use a small prototype or clickable flow; do not build the whole platform before
this validation.

## 7. Practicalities

- Consent and confidentiality: explain purpose, recording, storage and use;
  anonymise quotes unless explicit consent.
- GDPR/AVG: collect minimum personal data; store recordings securely; set a
  deletion date. Do not ask for sensitive political opinions in the research
  beyond what is necessary.
- Compensation: if appropriate, offer a small thank-you or donate to a relevant
  organisation; do not make it feel like a sale.
- Time: 15–20 interviews at 45 minutes plus analysis is roughly 2–3 weeks,
  depending on recruitment.
- Deliverables: interview notes, segment matrix, evidence table with quotes,
  go/no-go recommendation, and a short prototype test plan.
