import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const distRoot = path.resolve(here, "../dist");
const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(here, "../src/data/recent-moties.json"), "utf8")
);
const sampleMotion = snapshot.items[0].nummer;
const snapshotItemCount = snapshot.items.length;
const siteUrl = (process.env.SITE_URL || "https://politiek.duiding.tech").replace(/\/+$/, "");
const pagesUrl = (process.env.PAGES_URL || "https://politiek-duiding.pages.dev").replace(/\/+$/, "");
const redirectsEnabled = process.env.CHECK_REDIRECTS !== "0";

const results = [];
const add = (status, name, detail) => results.push({ status, name, detail });
const pass = (name, detail) => add("PASS", name, detail);
const warn = (name, detail) => add("WARN", name, detail);
const fail = (name, detail) => add("FAIL", name, detail);

async function fetchText(url, redirect = "follow") {
  const response = await fetch(url, {
    redirect,
    signal: AbortSignal.timeout(20000)
  });
  return { response, text: await response.text() };
}

async function checkPage(name, pagePath, markers) {
  try {
    const { response, text } = await fetchText(`${siteUrl}${pagePath}`);
    if (response.status !== 200) {
      return fail(name, `HTTP ${response.status}`);
    }
    const missing = markers.filter((marker) => !text.includes(marker));
    if (missing.length > 0) {
      return fail(name, `live bevat niet: ${missing.join(" | ")}`);
    }
    pass(name, "HTTP 200 en alle verwachte teksten aanwezig");
  } catch (error) {
    fail(name, error.message || String(error));
  }
}

async function checkDetailLinks(name, pagePath) {
  try {
    const { text } = await fetchText(`${siteUrl}${pagePath}`);
    const links = [
      ...new Set([...text.matchAll(/href="\/moties\/([^/"]+)\//g)].map((match) => match[1]))
    ];
    const missing = links.filter(
      (nummer) => !fs.existsSync(path.join(distRoot, "moties", nummer, "index.html"))
    );
    if (missing.length > 0) {
      return fail(
        name,
        `${missing.length} link(s) zonder pagina: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? " ..." : ""}`
      );
    }
    pass(name, `${links.length} unieke detaillinks, alle pagina's bestaan`);
  } catch (error) {
    fail(name, error.message || String(error));
  }
}

async function checkSitemap() {
  try {
    const { response, text } = await fetchText(`${siteUrl}/sitemap.xml`);
    if (response.status !== 200) {
      return fail("sitemap", `HTTP ${response.status}`);
    }
    const count = (text.match(/<url>/g) || []).length;
    const built = fs.readFileSync(path.join(distRoot, "sitemap.xml"), "utf8");
    const expected = (built.match(/<url>/g) || []).length;
    if (count !== expected) {
      return warn("sitemap", `live heeft ${count} URLs, build heeft ${expected}`);
    }
    if (!text.includes(`/moties/${sampleMotion}/`)) {
      return fail("sitemap", `detail ${sampleMotion} ontbreekt`);
    }
    pass("sitemap", `${count} URLs, detail ${sampleMotion} aanwezig`);
  } catch (error) {
    fail("sitemap", error.message || String(error));
  }
}

async function checkRobots() {
  try {
    const { response, text } = await fetchText(`${siteUrl}/robots.txt`);
    if (response.status !== 200) {
      return fail("robots", `HTTP ${response.status}`);
    }
    if (!text.includes("Sitemap: https://politiek.duiding.tech/sitemap.xml")) {
      return fail("robots", "verwachte Sitemap-regel ontbreekt");
    }
    pass("robots", "Sitemap-regel aanwezig");
  } catch (error) {
    fail("robots", error.message || String(error));
  }
}

async function checkRedirects() {
  if (!redirectsEnabled) {
    warn("redirects", "overgeslagen (CHECK_REDIRECTS=0)");
    return;
  }
  const checks = [
    [`${pagesUrl}/`, `${siteUrl}/`],
    [`${pagesUrl}/moties/${sampleMotion}/`, `${siteUrl}/moties/${sampleMotion}/`]
  ];
  for (const [from, to] of checks) {
    try {
      const { response } = await fetchText(from, "manual");
      const location = response.headers.get("location") || "";
      if (response.status !== 301 || location !== to) {
        fail(
          `redirect ${from}`,
          `HTTP ${response.status} -> ${location || "(geen)"}, verwacht 301 -> ${to}`
        );
      } else {
        pass(`redirect ${from}`, `301 naar ${to}`);
      }
    } catch (error) {
      fail(`redirect ${from}`, error.message || String(error));
    }
  }
}

async function checkHeaders() {
  try {
    const { response } = await fetchText(`${siteUrl}/`);
    const required = [
      ["x-content-type-options", "nosniff"],
      ["x-frame-options", "DENY"],
      ["strict-transport-security", "max-age="],
      ["referrer-policy", "strict-origin-when-cross-origin"]
    ];
    for (const [header, expected] of required) {
      const value = response.headers.get(header);
      if (!value) {
        warn(`header ${header}`, "niet aanwezig");
      } else if (!value.includes(expected)) {
        warn(`header ${header}`, `waarde "${value}" bevat niet "${expected}"`);
      } else {
        pass(`header ${header}`, value);
      }
    }
    const csp =
      response.headers.get("content-security-policy-report-only") ||
      response.headers.get("content-security-policy");
    if (!csp) {
      warn("header content-security-policy", "niet aanwezig");
    } else {
      pass("header content-security-policy", csp.slice(0, 80) + (csp.length > 80 ? " ..." : ""));
    }
  } catch (error) {
    fail("headers", error.message || String(error));
  }
}

await checkPage("/", "/", [
  "Wat besloot de Tweede Kamer?",
  "Laatst ingediend",
  "Kies een debat",
  '"@type":"WebSite"',
  '"@type":"Organization"'
]);
await checkPage("/overzicht/", "/overzicht/", [
  "Alle moties",
  `${snapshotItemCount} moties`,
  "Toon meer"
]);
await checkPage("/actueel/", "/actueel/", [
  "Laatst gewijzigd",
  "opent bij de Tweede Kamer"
]);
await checkPage("/privacy/", "/privacy/", ["geen accounts"]);
await checkPage(`/moties/${sampleMotion}/`, `/moties/${sampleMotion}/`, [
  `Motie ${sampleMotion}`,
  '"@type":"CreativeWork"',
  '"@type":"BreadcrumbList"'
]);
await checkDetailLinks("/overzicht/", "/overzicht/");
await checkDetailLinks("/actueel/", "/actueel/");
await checkSitemap();
await checkRobots();
await checkRedirects();
await checkHeaders();

const failed = results.filter((result) => result.status === "FAIL");
const warned = results.filter((result) => result.status === "WARN");
const passed = results.length - failed.length - warned.length;

console.log(`Deploy review — ${siteUrl}`);
console.log(`Build: apps/politiek/dist | Check: ${new Date().toISOString()}\n`);
for (const result of results) {
  console.log(`${result.status.padEnd(4)}  ${result.name}: ${result.detail}`);
}
console.log(
  `\nSamenvatting: ${passed} ok, ${warned.length} waarschuwing(en), ${failed.length} probleem(en).`
);
console.log(
  "Rollback: Cloudflare dashboard → Workers & Pages → politiek-duiding → Deployments."
);
console.log("Kies de vorige deployment en gebruik 'Restore deployment' / 'Rollback'. Bewaar vóór de deploy de deployment-ID van de vorige versie.");

process.exit(failed.length > 0 ? 1 : 0);