// Shared OpenGraph SVG renderer. Produces the 1200×630 card the rest of
// the site's OG metas point at. Pure — no I/O, no DOM, just string
// building — so routes can call it at build time per entity.

export function escapeXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Wrap `text` into at most `maxLines` lines of at most `maxChars` chars.
// Breaks on whitespace; a single oversized word is hard-cut.
export function wrapLines(text, maxChars, maxLines) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  let truncated = false;
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    if (lines.length >= maxLines) {
      truncated = true;
      current = "";
      break;
    }
    current = word.length > maxChars ? word.slice(0, maxChars) : word;
  }
  if (current && lines.length < maxLines) lines.push(current);
  else if (current) truncated = true;
  if (truncated && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

// Build the shared OG shell. All text is escaped internally — callers pass
// plain strings.
//
// Opts:
//   eyebrow      — small text in the top-right ("Dossier 35471")
//   title        — the large headline (wrapped over multiple lines)
//   footerLabel  — bold line under the colour bar ("Aangenomen")
//   footerSub    — muted second line under the label (optional)
//   accentColor  — bar + label colour (default --ink #0E1B2A)
export function buildOgSvg({ eyebrow = "", title = "", footerLabel = "", footerSub = "", accentColor = "#0E1B2A" } = {}) {
  const lines = wrapLines(title, 42, 4);
  const lineHeight = 68;
  const subjectStartY = 240;

  const rendered = lines
    .map(
      (line, i) =>
        `<text x="72" y="${subjectStartY + i * lineHeight}" font-size="56" letter-spacing="-1.5">${escapeXml(line)}</text>`,
    )
    .join("\n    ");

  const footerSubXml = footerSub
    ? `<text x="108" y="586" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="26" fill="#44525F">${escapeXml(footerSub)}</text>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img">
  <title>${escapeXml(eyebrow || title)}</title>
  <rect width="1200" height="630" fill="#FFFFFF"/>
  <rect x="0" y="0" width="1200" height="96" fill="#ECEDEE"/>
  <text x="72" y="62" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="30" font-weight="600" fill="#0E1B2A">politiek.duiding.tech</text>
  <text x="1128" y="62" text-anchor="end" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="24" fill="#44525F">${escapeXml(eyebrow)}</text>

  <g font-family="'Schibsted Grotesk', system-ui, sans-serif" font-weight="800" fill="#0E1B2A">
    ${rendered}
  </g>

  <g>
    <rect x="72" y="520" width="20" height="60" fill="${accentColor}"/>
    <text x="108" y="552" font-family="'Schibsted Grotesk', system-ui, sans-serif" font-size="34" font-weight="700" fill="${accentColor}">${escapeXml(footerLabel)}</text>
    ${footerSubXml}
  </g>
</svg>
`;
}

export function svgResponse(svg) {
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
