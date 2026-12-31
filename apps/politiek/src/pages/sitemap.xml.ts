import data from "../data/recent-moties.json";
import wetData from "../data/wet-koppeling.json";
import { debateName, debateSlug, factionSlug } from "../lib/motion-text.mjs";

const base = "https://politiekeduiding.nl";
const fetchedAtIso = new Date(data.fetchedAt).toISOString();

// Per-URL honest lastmod: for a motion detail page, use the motion's own
// gewijzigdOp (when it last changed in the TK source). For everything
// else — home, index pages, landing pages — fall back to the snapshot's
// fetchedAt, since those rebuild whenever any motion changes. This stops
// Google from seeing all 287 URLs stamped with the same lastmod on
// every daily refresh.
const toLastmod = (value: string | null | undefined): string => {
  if (!value) return fetchedAtIso;
  try {
    const iso = new Date(value).toISOString();
    return iso || fetchedAtIso;
  } catch {
    return fetchedAtIso;
  }
};

// Each motion's lastmod is its own gewijzigdOp capped to the snapshot
// time (the snapshot can't vouch for anything newer than it fetched).
const cappedLastmod = (value: string | null | undefined): string => {
  const own = toLastmod(value);
  return own > fetchedAtIso ? fetchedAtIso : own;
};

// Debate groups: the debate's lastmod is the newest gewijzigdOp among
// its motions. Index pages (/overzicht/..., /, /actueel/) use fetchedAt.
const debateGroups = new Map<string, string>();
for (const item of data.items) {
  const slug = debateSlug(debateName(item));
  if (!slug) continue;
  const own = cappedLastmod(item.gewijzigdOp ?? item.gestartOp);
  const prev = debateGroups.get(slug);
  if (!prev || own > prev) debateGroups.set(slug, own);
}

// Faction groups: one lastmod per unique fractie, equal to the newest
// motion that recorded a vote from that fractie.
const factionGroups = new Map<string, string>();
for (const item of data.items) {
  const stemming = Array.isArray(item.stemmingen) ? item.stemmingen[0] : null;
  if (!stemming) continue;
  const facties = Array.isArray(stemming.fracties) ? stemming.fracties : [];
  const own = cappedLastmod(item.gewijzigdOp ?? item.gestartOp);
  for (const f of facties) {
    const slug = factionSlug(f.naam);
    if (!slug) continue;
    const prev = factionGroups.get(slug);
    if (!prev || own > prev) factionGroups.set(slug, own);
  }
}

// Dossier groups: one lastmod per unique (nummer + toevoeging), equal
// to the newest motion that referenced this dossier in the snapshot.
const dossierGroups = new Map<string, string>();
for (const item of data.items) {
  const d = (item as { dossier?: { nummer?: number | string; toevoeging?: string } }).dossier;
  if (!d || !d.nummer) continue;
  const toev = (d.toevoeging || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  const slug = toev ? `${d.nummer}-${toev}` : String(d.nummer);
  const own = cappedLastmod(item.gewijzigdOp ?? item.gestartOp);
  const prev = dossierGroups.get(slug);
  if (!prev || own > prev) dossierGroups.set(slug, own);
}

interface Url {
  path: string;
  lastmod: string;
}

const urls: Url[] = [
  { path: "/", lastmod: fetchedAtIso },
  { path: "/actueel/", lastmod: fetchedAtIso },
  { path: "/overzicht/", lastmod: fetchedAtIso },
  { path: "/overzicht/aangenomen/", lastmod: fetchedAtIso },
  { path: "/overzicht/verworpen/", lastmod: fetchedAtIso },
  { path: "/overzicht/zonder-stemming/", lastmod: fetchedAtIso },
  { path: "/privacy/", lastmod: fetchedAtIso },
  { path: "/zoeken/", lastmod: fetchedAtIso },
  { path: "/verkiezing/2025/", lastmod: fetchedAtIso },
  { path: "/dossier/", lastmod: fetchedAtIso },
  { path: "/fractie/", lastmod: fetchedAtIso },
  { path: "/kabinetsadvies/", lastmod: fetchedAtIso },
  { path: "/uitslag/krap/", lastmod: fetchedAtIso },
  ...wetData.wetten.map((w: { stbId: string }) => ({
    path: `/wet/${String(w.stbId).toLowerCase()}/`,
    lastmod: new Date(wetData.fetchedAt).toISOString(),
  })),
  ...Array.from(debateGroups.entries()).map(([slug, lastmod]) => ({
    path: `/debat/${slug}/`,
    lastmod,
  })),
  ...Array.from(factionGroups.entries()).map(([slug, lastmod]) => ({
    path: `/fractie/${slug}/`,
    lastmod,
  })),
  ...Array.from(dossierGroups.entries()).map(([slug, lastmod]) => ({
    path: `/dossier/${slug}/`,
    lastmod,
  })),
  ...data.items.map((item) => ({
    path: `/moties/${item.nummer}/`,
    lastmod: cappedLastmod(item.gewijzigdOp ?? item.gestartOp),
  })),
];

// Dedupe by path, keeping the newest lastmod.
const uniqueUrls = new Map<string, string>();
for (const u of urls) {
  const prev = uniqueUrls.get(u.path);
  if (!prev || u.lastmod > prev) uniqueUrls.set(u.path, u.lastmod);
}

const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(uniqueUrls.entries())
  .map(
    ([path, lastmod]) => `  <url><loc>${base}${path}</loc><lastmod>${lastmod}</lastmod></url>`,
  )
  .join("\n")}
</urlset>
`;

export function GET() {
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
}
