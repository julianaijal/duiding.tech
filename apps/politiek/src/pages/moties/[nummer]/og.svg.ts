import data from "../../../data/recent-moties.json";
import { splitSubject } from "../../../lib/motion-text.mjs";

export function getStaticPaths() {
  return data.items.map((item) => ({
    params: { nummer: item.nummer },
    props: { item },
  }));
}

interface MotionItem {
  nummer: string;
  titel?: string | null;
  onderwerp?: string | null;
  stemmingen?: Array<{
    besluitSoort?: string;
    zetelsVoor?: number;
    zetelsTegen?: number;
  }> | null;
  kabinetsappreciatie?: string | null;
  gestartOp?: string | null;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Wrap a string into lines of at most `maxChars` characters each, breaking on
// spaces. Falls back to a hard cut when a single word is longer than the limit.
// Returns at most `maxLines` lines, with "…" appended on the last if truncated.
function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) break;
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[kept.length - 1];
    kept[kept.length - 1] = `${last.slice(0, Math.max(0, maxChars - 1))}…`;
    return kept;
  }
  return lines;
}

export function GET({ props }: { props: { item: MotionItem } }) {
  const { item } = props;
  const stemming = Array.isArray(item.stemmingen) ? item.stemmingen[0] : null;
  const besluitSoort = (stemming?.besluitSoort || "").toLowerCase();
  const voor = stemming?.zetelsVoor ?? 0;
  const tegen = stemming?.zetelsTegen ?? 0;
  const hasVote = Boolean(stemming) && voor + tegen > 0;

  const outcome = besluitSoort.includes("aangenomen")
    ? { label: "Aangenomen", color: "#0E1B2A" }
    : besluitSoort.includes("verworpen")
      ? { label: "Verworpen", color: "#A66A00" }
      : { label: "Geen stemming", color: "#44525F" };

  const { subject } = splitSubject({
    onderwerp: item.onderwerp,
    titel: item.titel,
    nummer: item.nummer,
  });
  const subjectText = subject || item.nummer;
  const lines = wrapLines(subjectText, 42, 4);
  const lineHeight = 68;
  const subjectStartY = 240;

  // 1200 × 630 is the OG canonical. Paint with site tokens so cards match
  // the live design: ECEDEE band at the top, 0E1B2A ink for the subject,
  // outcome colour for the tally bar.
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img">
  <title>Motie ${escapeXml(item.nummer)} — ${escapeXml(outcome.label)}</title>
  <rect width="1200" height="630" fill="#FFFFFF"/>
  <rect x="0" y="0" width="1200" height="96" fill="#ECEDEE"/>
  <text x="72" y="62" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="30" font-weight="600" fill="#0E1B2A">politiek.duiding.tech</text>
  <text x="1128" y="62" text-anchor="end" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="24" fill="#44525F">Motie ${escapeXml(item.nummer)}</text>

  <g font-family="'Schibsted Grotesk', system-ui, sans-serif" font-weight="800" fill="#0E1B2A">
    ${lines
      .map(
        (line, i) =>
          `<text x="72" y="${subjectStartY + i * lineHeight}" font-size="56" letter-spacing="-1.5">${escapeXml(line)}</text>`,
      )
      .join("\n    ")}
  </g>

  <g>
    <rect x="72" y="520" width="20" height="60" fill="${outcome.color}"/>
    <text x="108" y="552" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="34" font-weight="700" fill="${outcome.color}">${escapeXml(outcome.label)}</text>
    ${
      hasVote
        ? `<text x="108" y="586" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="26" fill="#44525F">${voor} zetels voor · ${tegen} tegen</text>`
        : `<text x="108" y="586" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="26" fill="#44525F">Nog geen directe stemming in deze snapshot</text>`
    }
  </g>
</svg>
`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
