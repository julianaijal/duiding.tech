import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);
const orderby = args.orderby || "GestartOp desc";
const top = Number(args.top || 250);
const checksumTarget = args["checksum-target"] || "src/data/recent-moties.json";
const outputPath = path.resolve(
  args.output || path.join(repoRoot, "apps/politiek/src/data/recent-moties.json"),
);
const manifestPath = path.resolve(
  args.manifest || path.join(repoRoot, "apps/politiek/src/data/recent-moties.manifest.json"),
);
const base = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak";

// OData rejects $top > 250; for larger windows we paginate with $skip.
const PAGE_SIZE = 250;

const buildPageUrl = ({ pageTop, skip, withCount }) => {
  const params = new URLSearchParams({
    $filter: "Soort eq 'Motie'",
    $orderby: orderby,
    $top: String(pageTop),
    $select: [
      "Id",
      "Nummer",
      "Soort",
      "Titel",
      "Citeertitel",
      "Onderwerp",
      "Status",
      "HuidigeBehandelstatus",
      "Vergaderjaar",
      "GestartOp",
      "GewijzigdOp",
      "Afgedaan",
      "Kabinetsappreciatie"
    ].join(","),
    $expand:
      "Document($select=Id,DocumentNummer,Soort,Titel,Datum,ContentType,ContentLength)," +
      "Kamerstukdossier($select=Id,Nummer,Toevoeging,Titel,Citeertitel,Afgesloten,HoogsteVolgnummer,Kamer)," +
      "Besluit($select=Id,BesluitSoort,StemmingsSoort,BesluitTekst,Opmerking,Status,Agendapunt_Id,GewijzigdOp;$expand=Stemming($select=Id,Soort,ActorNaam,ActorFractie,FractieGrootte,Fractie_Id,Vergissing,Verwijderd,Persoon_Id,SidActorLid))"
  });
  if (withCount) params.set("$count", "true");
  if (skip > 0) params.set("$skip", String(skip));
  return `${base}?${params.toString()}`;
};

async function fetchJson(url, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(30_000)
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw lastError;
}

const STEM_KEY_MAP = {
  Voor: "Voor",
  Tegen: "Tegen",
  "Niet deelgenomen": "Niet deelgenomen"
};

const stemToKey = (soort) => STEM_KEY_MAP[soort] || "Overig";

const emptyVerdeling = () => ({
  Voor: 0,
  Tegen: 0,
  "Niet deelgenomen": 0,
  Overig: 0
});

const summarizeStemingen = (zaak) => {
  const stemmingen = [];

  for (const besluit of zaak.Besluit || []) {
    if (!/^Stemmen/i.test(besluit.BesluitSoort || "")) continue;

    const votes = (besluit.Stemming || []).filter(
      (stemming) => stemming.Verwijderd !== true,
    );

    if (votes.length === 0) continue;

    // A hoofdelijke stemming is one row per member, each row carrying both
    // ActorFractie and Persoon_Id. The `!ActorFractie` heuristic is unreliable
    // for that case; StemmingsSoort is the only stable signal.
    const isRollCall = besluit.StemmingsSoort === "Hoofdelijk";

    // Pre-existing per-member grouping path, for sources that genuinely have
    // no faction on a vote (older persoonsstemming rows). Suppressed for a
    // roll call so the fraction-level verdeling can carry the split instead.
    const isPersoonsstemming = !isRollCall && votes.some(
      (stemming) => stemming.Persoon_Id && !stemming.ActorFractie,
    );

    const groups = new Map();

    for (const vote of votes) {
      const key = isPersoonsstemming
        ? vote.SidActorLid || vote.Persoon_Id || vote.Id
        : vote.Fractie_Id || vote.ActorFractie || vote.Id;

      let group = groups.get(key);

      if (!group) {
        group = {
          id: vote.Fractie_Id || vote.Persoon_Id || vote.Id || "",
          naam: isPersoonsstemming
            ? vote.ActorNaam || vote.ActorFractie || "Onbekend"
            : vote.ActorFractie || vote.ActorNaam || "Onbekend",
          zetels: isPersoonsstemming ? 1 : vote.FractieGrootte || 0,
          stem: vote.Soort || "Overig",
          vergissing: vote.Vergissing === true,
          persoons: isPersoonsstemming,
          verdeling: isRollCall ? emptyVerdeling() : null
        };
        if (group.verdeling) group.verdeling[stemToKey(vote.Soort)] += 1;
        groups.set(key, group);
      } else {
        if (group.stem !== (vote.Soort || "Overig")) group.stem = "Meerdere";
        group.vergissing = group.vergissing || vote.Vergissing === true;
        group.persoons = group.persoons || isPersoonsstemming;
        if (group.verdeling) group.verdeling[stemToKey(vote.Soort)] += 1;
      }
    }

    const fracties = [...groups.values()].sort(
      (a, b) => b.zetels - a.zetels || a.naam.localeCompare(b.naam, "nl-NL"),
    ).map((group) => ({
      id: group.id,
      naam: group.naam,
      zetels: group.zetels,
      stem: group.stem,
      vergissing: group.vergissing,
      persoons: group.persoons,
      verdeling: group.verdeling
        ? {
            voor: group.verdeling.Voor,
            tegen: group.verdeling.Tegen,
            nietDeelgenomen: group.verdeling["Niet deelgenomen"],
            overig: group.verdeling.Overig,
          }
        : null,
    }));

    const counts = {
      Voor: 0,
      Tegen: 0,
      "Niet deelgenomen": 0,
      Overig: 0
    };
    const zetels = {
      Voor: 0,
      Tegen: 0,
      "Niet deelgenomen": 0,
      Overig: 0
    };

    for (const vote of votes) {
      counts[stemToKey(vote.Soort)] += 1;
    }

    for (const fractie of fracties) {
      if (fractie.verdeling) {
        // Roll call: one seat per member, from the per-faction verdeling.
        zetels.Voor += fractie.verdeling.voor;
        zetels.Tegen += fractie.verdeling.tegen;
        zetels["Niet deelgenomen"] += fractie.verdeling.nietDeelgenomen;
        zetels.Overig += fractie.verdeling.overig;
      } else {
        zetels[stemToKey(fractie.stem)] += fractie.persoons ? 1 : fractie.zetels;
      }
    }

    stemmingen.push({
      besluitId: besluit.Id || "",
      agendapuntId: besluit.Agendapunt_Id || "",
      besluitSoort: besluit.BesluitSoort || "",
      stemmingSoort: besluit.StemmingsSoort || "",
      besluitTekst: besluit.BesluitTekst || "",
      besluitGewijzigdOp: besluit.GewijzigdOp || null,
      opmerking: besluit.Opmerking || "",
      status: besluit.Status || "",
      voor: counts.Voor,
      tegen: counts.Tegen,
      nietDeelgenomen: counts["Niet deelgenomen"],
      overig: counts.Overig,
      total: votes.length,
      zetelsVoor: zetels.Voor,
      zetelsTegen: zetels.Tegen,
      zetelsNietDeelgenomen: zetels["Niet deelgenomen"],
      zetelsOverig: zetels.Overig,
      fracties
    });
  }

  stemmingen.sort((a, b) =>
    a.besluitSoort.localeCompare(b.besluitSoort, "nl-NL") ||
    a.besluitId.localeCompare(b.besluitId),
  );

  return stemmingen;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const pickDossier = (zaak) => {
  const raw = zaak.Kamerstukdossier?.[0];
  if (!raw || !raw.Nummer) return null;
  return {
    id: raw.Id || "",
    nummer: raw.Nummer,
    toevoeging: raw.Toevoeging || "",
    titel: raw.Titel || "",
    citeertitel: raw.Citeertitel || "",
    afgesloten: Boolean(raw.Afgesloten),
    hoogsteVolgnummer: raw.HoogsteVolgnummer ?? null,
    kamer: raw.Kamer || "",
  };
};

const buildItems = (zaakData) => (zaakData.value || []).map((zaak) => {
  const document = zaak.Document?.[0] || {};
  const nummer = zaak.Nummer || "";
  const did = document.DocumentNummer || "";
  return {
    id: zaak.Id,
    nummer,
    soort: zaak.Soort,
    titel: zaak.Titel,
    citeertitel: zaak.Citeertitel,
    onderwerp: zaak.Onderwerp,
    status: zaak.Status,
    behandelstatus: zaak.HuidigeBehandelstatus,
    vergaderjaar: zaak.Vergaderjaar,
    gestartOp: zaak.GestartOp,
    gewijzigdOp: zaak.GewijzigdOp,
    afgedaan: zaak.Afgedaan,
    kabinetsappreciatie: zaak.Kabinetsappreciatie,
    stemmingen: summarizeStemingen(zaak),
    document,
    dossier: pickDossier(zaak),
    url: nummer && did
      ? `https://www.tweedekamer.nl/kamerstukken/moties/detail?id=${nummer}&did=${did}`
      : ""
  };
});

const pageCount = Math.max(1, Math.ceil(top / PAGE_SIZE));
let sourceCount = null;
let items = [];
for (let page = 0; page < pageCount; page += 1) {
  const skip = page * PAGE_SIZE;
  const remaining = top - items.length;
  if (remaining <= 0) break;
  const pageTop = Math.min(PAGE_SIZE, remaining);
  const url = buildPageUrl({ pageTop, skip, withCount: page === 0 });
  const data = await fetchJson(url);
  if (page === 0) sourceCount = data["@odata.count"] ?? null;
  const batch = buildItems(data);
  items.push(...batch);
  if (batch.length < pageTop) break; // source exhausted
  if (page < pageCount - 1) await sleep(250);
}

let missing = items.filter((item) => !item.document?.DocumentNummer || !item.url);

for (const item of items.filter((candidate) => !candidate.document?.DocumentNummer || !candidate.url)) {
  const detailUrl = `${base}?${new URLSearchParams({
    $filter: `Id eq '${item.id}'`,
    $top: "1",
    $select: "Id,Document",
    $expand: "Document($select=Id,DocumentNummer,Soort,Titel,Datum,ContentType,ContentLength)"
  }).toString()}`;
  const detail = await fetchJson(detailUrl);
  const document = detail.value?.[0]?.Document?.[0];
  if (document?.DocumentNummer) {
    item.document = document;
    item.url = `https://www.tweedekamer.nl/kamerstukken/moties/detail?id=${item.nummer}&did=${document.DocumentNummer}`;
  }
}

missing = items.filter((item) => !item.document?.DocumentNummer || !item.url);
if (missing?.length) {
  const labels = missing.slice(0, 5).map((item) => item.nummer).join(", ");
  throw new Error(`snapshot still has ${missing.length} items missing document/url: ${labels}`);
}

const snapshot = {
  fetchedAt: new Date().toISOString(),
  source: base,
  filter: "Soort eq 'Motie'",
  orderby,
  top,
  scope: args.orderby || args.top
    ? `${items.length} Moties ordered by ${orderby}; direct Besluit/Stemming`
    : "250 most recent Moties; direct Besluit/Stemming",
  count: sourceCount,
  items
};

const json = `${JSON.stringify(snapshot, null, 2)}\n`;
const checksum = crypto.createHash("sha256").update(json).digest("hex");
const decisionCount = items.reduce((sum, item) => sum + item.stemmingen.length, 0);
const fractieRowCount = items.reduce(
  (sum, item) =>
    sum + item.stemmingen.reduce((rows, decision) => rows + decision.fracties.length, 0),
  0,
);

fs.writeFileSync(outputPath, json, "utf8");

const manifest = {
  version: 1,
  generatedBy: "scripts/fetch-recent-moties.mjs",
  fetchedAt: snapshot.fetchedAt,
  source: snapshot.source,
  filter: snapshot.filter,
  orderby: snapshot.orderby,
  top: snapshot.top,
  scope: snapshot.scope,
  sourceCount: snapshot.count,
  itemCount: items.length,
  decisionCount,
  fractieRowCount,
  checksum,
  checksumAlgorithm: "sha256",
  checksumTarget,
};

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(`Wrote ${items.length} items to ${path.relative(repoRoot, outputPath)}`);
console.log(`Wrote manifest to ${path.relative(repoRoot, manifestPath)}`);
console.log(`Total Moties in source: ${snapshot.count ?? "unknown"}`);
console.log(
  `Items with decisions: ${items.filter((item) => item.stemmingen.length > 0).length}`,
);
console.log(`Decisions: ${decisionCount}`);
console.log(`Fractie/vote rows: ${fractieRowCount}`);
console.log(`Snapshot checksum (sha256): ${checksum}`);