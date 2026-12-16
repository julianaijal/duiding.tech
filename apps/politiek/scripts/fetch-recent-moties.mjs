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
  $top: "20",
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
  $expand: "Document($select=Id,DocumentNummer,Soort,Titel,Datum,ContentType,ContentLength)"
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
  count: data["@odata.count"] || null,
  items
};

fs.writeFileSync(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Wrote ${items.length} items to ${path.relative(repoRoot, outputPath)}`);
console.log(`Total Moties in source: ${snapshot.count ?? "unknown"}`);
