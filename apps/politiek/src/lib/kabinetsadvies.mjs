// Pure helpers for the /kabinetsadvies/ landing page. Derives everything from
// kabinetsappreciatie + stemmingen on the existing recent-moties snapshot.
// No I/O, no new fetches.

const SLUG_MAP = new Map([
  ["Oordeel Kamer", "oordeel-kamer"],
  ["Ontraden", "ontraden"],
  ["Niet beschikbaar bij gewijzigde moties en/of amendementen", "niet-beschikbaar"],
  ["Ontijdig", "ontijdig"],
  ["Overbodig", "overbodig"],
  ["Geen (expliciete) appreciatie", "geen-appreciatie"],
  ["Verzocht motie aan te houden", "verzocht-aan-te-houden"],
  ["Ontraden, tenzij gewijzigd", "ontraden-tenzij-gewijzigd"],
  ["Nog te ontvangen", "nog-te-ontvangen"]
]);

/** Stable kebab-case slug for a kabinetsappreciatie value. */
export const bucketSlug = (appreciatie) => {
  if (!appreciatie) return "onbekend";
  return SLUG_MAP.get(appreciatie) || "onbekend";
};

/** Outcome bucket derived from the first stemming's besluitSoort. */
export const motieUitkomst = (motie) => {
  const first = (motie?.stemmingen ?? [])[0];
  if (!first) return "Zonder stemming";
  const s = (first.besluitSoort ?? "").toLowerCase();
  if (s.includes("aangenomen")) return "Aangenomen";
  if (s.includes("verworpen")) return "Verworpen";
  if (s.includes("ingetrokken")) return "Ingetrokken";
  return "Zonder stemming";
};

/** Group motions by kabinetsappreciatie, preserving input order inside each group. */
export const groupByAppreciatie = (items) => {
  const result = new Map();
  for (const item of items) {
    const key = item.kabinetsappreciatie || "Onbekend";
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(item);
  }
  return result;
};

/** Cross-tab counts: Map<appreciatie, Map<uitkomst, count>>. */
export const crosstab = (items) => {
  const table = new Map();
  for (const item of items) {
    const a = item.kabinetsappreciatie || "Onbekend";
    const u = motieUitkomst(item);
    if (!table.has(a)) table.set(a, new Map());
    const inner = table.get(a);
    inner.set(u, (inner.get(u) || 0) + 1);
  }
  return table;
};

/** Moties where kabinet said "Ontraden" but the Kamer passed them anyway. */
export const kamerOverstemdeKabinet = (items) =>
  items.filter(
    (item) =>
      item.kabinetsappreciatie === "Ontraden" && motieUitkomst(item) === "Aangenomen"
  );

/** Moties where kabinet gave "Oordeel Kamer" but the Kamer rejected them. */
export const kamerBenutteVrijheidNiet = (items) =>
  items.filter(
    (item) =>
      item.kabinetsappreciatie === "Oordeel Kamer" && motieUitkomst(item) === "Verworpen"
  );
