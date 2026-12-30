import data from "../../data/recent-moties.json";

const columns = [
  "nummer",
  "soort",
  "titel",
  "onderwerp",
  "status",
  "vergaderjaar",
  "gestartOp",
  "gewijzigdOp",
  "afgedaan",
  "kabinetsappreciatie",
  "dossier_nummer",
  "url",
] as const;

const escape = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  const str = typeof value === "string" ? value : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const header = columns.join(",");
const rows = data.items.map((item: Record<string, unknown>) => {
  const dossier = item.dossier as { nummer?: string | number | null } | null;
  const flat: Record<string, unknown> = {
    ...item,
    dossier_nummer: dossier?.nummer ?? "",
  };
  return columns.map((col) => escape(flat[col])).join(",");
});

const body = [header, ...rows].join("\n") + "\n";

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="moties-recent.csv"',
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
