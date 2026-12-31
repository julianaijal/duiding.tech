import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderReadmeCountsBlock, replaceReadmeCountsBlock, README_BLOCK_START, README_BLOCK_END } from "./lib/readme-counts.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");
const dataPath = path.join(appRoot, "src/data/recent-moties.json");
const manifestPath = path.join(appRoot, "src/data/recent-moties.manifest.json");
const distPath = path.join(appRoot, "dist");
const statusJsonPath = path.join(repoRoot, "docs/status.json");
const statusMdPath = path.join(repoRoot, "docs/status.md");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);
const write = args.write !== "false";

const checks = [];
const counts = {};

async function check(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, status: "pass", detail: detail ?? "ok" });
  } catch (error) {
    checks.push({ name, status: "fail", detail: error.message });
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function walkHtml(dir) {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkHtml(full));
    else if (entry.name.endsWith(".html")) result.push(full);
  }
  return result;
}

await check("data snapshot", () => {
  if (!fs.existsSync(dataPath)) throw new Error("missing recent-moties.json");
  if (!fs.existsSync(manifestPath)) throw new Error("missing recent-moties.manifest.json");
  const data = readJson(dataPath);
  const manifest = readJson(manifestPath);
  const withDecisions = data.items.filter((item) => item.stemmingen?.length).length;
  const withoutDecisions = data.items.length - withDecisions;
  const factionRows = data.items.reduce(
    (sum, item) =>
      sum + (item.stemmingen || []).reduce(
        (rows, decision) => rows + (decision.fracties || []).length,
        0,
      ),
    0,
  );
  const checksum = sha256(dataPath);
  if (manifest.checksum !== checksum) {
    throw new Error("manifest checksum does not match the snapshot");
  }
  if (manifest.itemCount !== data.items.length) {
    throw new Error("manifest itemCount does not match the snapshot");
  }
  if (manifest.sourceCount !== data.count) {
    throw new Error("manifest sourceCount does not match the source count");
  }
  if (manifest.decisionCount !== withDecisions) {
    throw new Error("manifest decisionCount does not match the snapshot");
  }
  if (manifest.fractieRowCount !== factionRows) {
    throw new Error("manifest fractieRowCount does not match the snapshot");
  }
  if (manifest.itemCount !== data.items.length) {
    throw new Error(`manifest itemCount ${manifest.itemCount} != ${data.items.length} items`);
  }
  if (withDecisions + withoutDecisions !== data.items.length) {
    throw new Error(`with/without decisions do not add up to ${data.items.length}`);
  }
  if (factionRows <= 0) {
    throw new Error("expected faction rows, found 0");
  }
  counts.items = data.items.length;
  counts.sourceCount = data.count;
  counts.withDecisions = withDecisions;
  counts.withoutDecisions = withoutDecisions;
  counts.factionRows = factionRows;
  counts.checksum = checksum;
  return `${data.items.length} items, ${withDecisions}/${withoutDecisions} decisions, ${factionRows} faction rows`;
});

await check("readme counts block", () => {
  const manifest = readJson(manifestPath);
  const data = readJson(dataPath);
  const withDecisions = data.items.filter((item) => item.stemmingen?.length).length;
  const withoutDecisions = data.items.length - withDecisions;
  const factionRows = data.items.reduce(
    (sum, item) =>
      sum +
      (item.stemmingen || []).reduce(
        (rows, decision) => rows + (decision.fracties || []).length,
        0,
      ),
    0,
  );
  const expected = renderReadmeCountsBlock({ manifest, withDecisions, withoutDecisions, factionRows });

  const files = ["README.md", "apps/politiek/README.md"];
  const problems = [];
  for (const file of files) {
    const filePath = path.join(repoRoot, file);
    if (!fs.existsSync(filePath)) {
      problems.push(`${file} missing`);
      continue;
    }
    const text = fs.readFileSync(filePath, "utf8");
    if (!text.includes(README_BLOCK_START) || !text.includes(README_BLOCK_END)) {
      problems.push(`${file} missing counts block markers`);
      continue;
    }
    const rendered = replaceReadmeCountsBlock(text, expected);
    if (rendered !== text) {
      problems.push(`${file} counts block out of sync (run update:data-counts)`);
    }
  }
  if (problems.length) throw new Error(problems.join("; "));
  return `${files.length} readme block(s) in sync`;
});

// 404.html is a real static error page served by Cloudflare Pages with HTTP
// 404 for any unknown URL. It must be noindex and has no canonical — the
// opposite of every indexable page — so skip it in both counts below.
const isErrorPage = (relPath) => relPath === "404.html";

// Compute the expected number of indexable pages from the snapshot alone,
// so this check stays green when the snapshot grows (250 → 500 → 5000
// motions, more unique debates, more fracties) without a code edit.
// Mirrors every route under src/pages/.
async function expectedIndexableCount() {
  const data = readJson(dataPath);
  const { debateName, debateSlug, factionSlug } = await import(
    `file://${path.resolve(appRoot, "src/lib/motion-text.mjs")}`
  );
  const debates = new Set(
    data.items.map((item) => debateSlug(debateName(item))).filter(Boolean),
  );
  const fracties = new Set();
  for (const item of data.items) {
    const stemming = Array.isArray(item.stemmingen) ? item.stemmingen[0] : null;
    if (!stemming) continue;
    for (const f of stemming.fracties || []) {
      const slug = factionSlug(f.naam);
      if (slug) fracties.add(slug);
    }
  }
  const dossiers = new Set();
  for (const item of data.items) {
    const d = item.dossier;
    if (!d || !d.nummer) continue;
    dossiers.add(`${d.nummer}|${d.toevoeging || ""}`);
  }
  const wetData = readJson(path.resolve(appRoot, "src/data/wet-koppeling.json"));
  const wetten = Array.isArray(wetData?.wetten) ? wetData.wetten.length : 0;
  // Static page count = home, actueel, overzicht, privacy, zoeken,
  // verkiezing/2025, kabinetsadvies, uitslag/krap, dossier (index),
  // fractie (index), plus 3 uitslag landings. Update this literal only
  // when a new site-level route is added; routes keyed off the data
  // stay dynamic.
  const staticPages = 10 + 3;
  return staticPages + debates.size + fracties.size + dossiers.size + data.items.length + wetten;
}

await check("build output", async () => {
  if (!fs.existsSync(distPath)) throw new Error("dist/ missing; run npm run build first");
  const pages = walkHtml(distPath).filter((p) => !isErrorPage(path.relative(distPath, p)));
  const expected = await expectedIndexableCount();
  if (pages.length !== expected) throw new Error(`expected ${expected} indexable HTML pages, found ${pages.length}`);
  for (const required of ["index.html",
    "actueel/index.html",
    "overzicht/index.html",
    "privacy/index.html",
    "zoeken/index.html",
    "404.html"]) {
    if (!fs.existsSync(path.join(distPath, required))) {
      throw new Error(`missing dist/${required}`);
    }
  }
  counts.pages = pages.length;
  return `${pages.length} indexable HTML pages (expected ${expected}), 404.html present`;
});

await check("indexability and canonicals", () => {
  const pages = walkHtml(distPath).filter((p) => !isErrorPage(path.relative(distPath, p)));
  const problems = [];
  for (const file of pages) {
    const html = fs.readFileSync(file, "utf8");
    if (/name=["']robots["'][^>]*noindex/i.test(html)) {
      problems.push(path.relative(distPath, file));
    }
    const robots = html.match(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i);
    if (!robots || !robots[1].includes("index,follow")) {
      problems.push(`${path.relative(distPath, file)} robots=${robots?.[1] ?? "(none)"}`);
    }
    if (!/rel=["']canonical["']/i.test(html)) {
      problems.push(`${path.relative(distPath, file)} missing canonical`);
    }
  }
  if (problems.length) throw new Error(`${problems.length} page(s) failed: ${problems.slice(0, 5).join("; ")}`);
  const errorPage = fs.readFileSync(path.join(distPath, "404.html"), "utf8");
  if (!/name=["']robots["'][^>]*noindex/i.test(errorPage)) {
    throw new Error("404.html is missing robots=noindex");
  }
  if (/rel=["']canonical["']/i.test(errorPage)) {
    throw new Error("404.html must not carry a canonical link");
  }
  return `${pages.length} pages indexable with canonical; 404.html noindex`;
});

await check("sitemap and robots", async () => {
  const sitemapPath = path.join(distPath, "sitemap.xml");
  const robotsPath = path.join(distPath, "robots.txt");
  if (!fs.existsSync(sitemapPath)) throw new Error("missing dist/sitemap.xml");
  if (!fs.existsSync(robotsPath)) throw new Error("missing dist/robots.txt");
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  const urls = (sitemap.match(/<url>/g) || []).length;
  const expected = await expectedIndexableCount();
  if (urls !== expected) throw new Error(`expected ${expected} sitemap URLs, found ${urls}`);
  const robots = fs.readFileSync(robotsPath, "utf8");
  if (!/Sitemap:\s*https:\/\/politiekeduiding\.nl\/sitemap\.xml/i.test(robots)) {
    throw new Error("robots.txt does not point to the sitemap");
  }
  counts.sitemapUrls = urls;
  return `${urls} sitemap URLs`;
});

await check("structured data", () => {
  const scripts = (html) =>
    [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/g)]
      .map((match) => {
        try {
          return JSON.parse(match[1]);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  const hasType = (node, type) =>
    node?.["@type"] === type ||
    (Array.isArray(node?.["@graph"]) && node["@graph"].some((entry) => entry?.["@type"] === type));

  const home = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
  const homeScripts = scripts(home);
  if (!homeScripts.some((node) => hasType(node, "WebSite"))) {
    throw new Error("homepage lacks WebSite structured data");
  }
  if (!homeScripts.some((node) => hasType(node, "Organization"))) {
    throw new Error("homepage lacks Organization structured data");
  }

  const detailPages = walkHtml(distPath).filter((file) => file.includes(`${path.sep}moties${path.sep}`));
  const problems = [];
  for (const file of detailPages) {
    const nodes = scripts(fs.readFileSync(file, "utf8"));
    if (!nodes.some((node) => node?.["@type"] === "BreadcrumbList")) {
      problems.push(`${path.relative(distPath, file)} lacks BreadcrumbList`);
    }
    if (!nodes.some((node) => node?.["@type"] === "CreativeWork")) {
      problems.push(`${path.relative(distPath, file)} lacks CreativeWork`);
    }
  }
  if (problems.length) {
    throw new Error(`${problems.length} detail page(s) failed: ${problems.slice(0, 5).join("; ")}`);
  }
  counts.structuredDetailPages = detailPages.length;
  return `${detailPages.length} details with BreadcrumbList + CreativeWork`;
});

await check("detail with a vote", () => {
  const data = readJson(dataPath);
  const item = data.items.find((entry) => entry.stemmingen?.length);
  if (!item) throw new Error("no item with a direct decision");
  const file = path.join(distPath, "moties", item.nummer, "index.html");
  if (!fs.existsSync(file)) throw new Error(`missing dist/moties/${item.nummer}/index.html`);
  const html = fs.readFileSync(file, "utf8");
  if (!/fracties voor|fracties tegen/.test(html)) {
    throw new Error("detail page lacks the per-side faction list");
  }
  if (!html.includes("76")) throw new Error("detail page lacks the majority-threshold context");
  if (!/class="votebar votebar--large votebar--h\d+"/.test(html)) {
    throw new Error("detail page lacks the large VoteBar");
  }
  counts.detailVote = item.nummer;
  return `checked ${item.nummer}`;
});

const failed = checks.filter((entry) => entry.status === "fail");
const status = {
  generatedAt: new Date().toISOString(),
  overall: failed.length ? "fail" : "pass",
  counts,
  checks,
};

const number = new Intl.NumberFormat("en-GB");
const generatedLabel = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "long",
  timeZone: "Europe/Amsterdam",
}).format(new Date(status.generatedAt));

if (write) {
  fs.mkdirSync(path.dirname(statusJsonPath), { recursive: true });
  fs.writeFileSync(statusJsonPath, `${JSON.stringify(status, null, 2)}\n`, "utf8");
  const rows = checks
    .map((entry) => `| ${entry.status === "pass" ? "pass" : "FAIL"} | ${entry.name} | ${entry.detail} |`)
    .join("\n");
  const markdown = `# Status

Generated by npm run check:docs on ${generatedLabel}.

**Overall: ${status.overall.toUpperCase()}**

- Items: ${number.format(counts.items ?? 0)}
- Source: ${number.format(counts.sourceCount ?? 0)} motions
- With/without a vote: ${counts.withDecisions ?? "-"}/${counts.withoutDecisions ?? "-"}
- Faction rows: ${number.format(counts.factionRows ?? 0)}
- HTML pages: ${number.format(counts.pages ?? 0)}
- Sitemap URLs: ${number.format(counts.sitemapUrls ?? 0)}
- Detail with a vote: ${counts.detailVote ?? "-"}

| Status | Check | Detail |
|---|---|---|
${rows}
`;

  fs.writeFileSync(statusMdPath, markdown, "utf8");
}

for (const entry of checks) {
  console.log(`${entry.status === "pass" ? "pass" : "FAIL"} ${entry.name}: ${entry.detail}`);
}
console.log(`Overall: ${status.overall}`);
console.log(`Status: ${path.relative(repoRoot, statusJsonPath)}`);
if (failed.length) process.exit(1);