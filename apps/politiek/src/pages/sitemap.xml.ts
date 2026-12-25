import data from "../data/recent-moties.json";
import { debateName, debateSlug } from "../lib/motion-text.mjs";

const base = "https://politiek.duiding.tech";
const debateSlugs = [
  ...new Set(
    data.items
      .map((item) => debateSlug(debateName(item)))
      .filter(Boolean),
  ),
];
const paths = [
  "/",
  "/actueel/",
  "/overzicht/",
  "/overzicht/aangenomen/",
  "/overzicht/verworpen/",
  "/overzicht/zonder-stemming/",
  "/privacy/",
  ...debateSlugs.map((slug) => `/debat/${slug}/`),
  ...data.items.map((item) => `/moties/${item.nummer}/`)
];
const uniquePaths = [...new Set(paths)];

const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniquePaths
  .map(
    (path) => `  <url><loc>${base}${path}</loc><lastmod>${new Date(data.fetchedAt).toISOString()}</lastmod></url>`,
  )
  .join("\n")}
</urlset>
`;

export function GET() {
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
}