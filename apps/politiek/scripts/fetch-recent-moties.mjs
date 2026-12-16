import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
const outputPath = path.join(repoRoot, "apps/politiek/src/data/recent-moties.json");
const base = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak";

const params = new URLSearchParams({
  $filter: "Soort eq 'Motie'",
  $orderby: "GestartOp desc",
  $top: "250",
  $count: "true",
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
  $expand: "Document($select=Id,DocumentNummer,Soort,Titel,Datum,ContentType,ContentLength),Agendapunt($select=Id,Nummer,Onderwerp,Status;$expand=Besluit($select=Id,BesluitSoort,StemmingsSoort,BesluitTekst,Status;$expand=Stemming($select=Id,Soort,ActorNaam,ActorFractie,Vergissing,Verwijderd)))"
});

const url = `${base}?${params.toString()}`;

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

const data = await fetchJson(url);

const summarizeStemingen = (zaak) => {
  const stemmingen = [];

  for (const agendapunt of zaak.Agendapunt || []) {
    for (const besluit of agendapunt.Besluit || []) {
      const votes = (besluit.Stemming || []).filter(
        (stemming) => stemming.Verwijderd !== true,
      );

      if (votes.length === 0) continue;
      if (!/^Stemmen/i.test(besluit.BesluitSoort || "")) continue;

      const counts = {
        Voor: 0,
        Tegen: 0,
        "Niet deelgenomen": 0,
        Overig: 0
      };

      for (const vote of votes) {
        const type = vote.Soort || "Overig";
        if (type in counts) counts[type] += 1;
        else counts.Overig += 1;
      }

      stemmingen.push({
        agendapunt: agendapunt.Nummer || "",
        agendapuntOnderwerp: agendapunt.Onderwerp || "",
        besluitSoort: besluit.BesluitSoort || "",
        stemmingSoort: besluit.StemmingsSoort || "",
        voor: counts.Voor,
        tegen: counts.Tegen,
        nietDeelgenomen: counts["Niet deelgenomen"],
        overig: counts.Overig,
        total: votes.length
      });
    }
  }

  stemmingen.sort((a, b) =>
    a.agendapunt.localeCompare(b.agendapunt) ||
    a.besluitSoort.localeCompare(b.besluitSoort),
  );

  return stemmingen;
};

const items = (data.value || []).map((zaak) => {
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
    url: nummer && did
      ? `https://www.tweedekamer.nl/kamerstukken/moties/detail?id=${nummer}&did=${did}`
      : ""
  };
});

const snapshot = {
  fetchedAt: new Date().toISOString(),
  source: base,
  filter: "Soort eq 'Motie'",
  orderby: "GestartOp desc",
  top: 250,
  scope: "250 most recent Moties; Agendapunt/Besluit/Stemming summarized",
  count: data["@odata.count"] || null,
  items
};

fs.writeFileSync(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Wrote ${items.length} items to ${path.relative(repoRoot, outputPath)}`);
console.log(`Total Moties in source: ${snapshot.count ?? "unknown"}`);
