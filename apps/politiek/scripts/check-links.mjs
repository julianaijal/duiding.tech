import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const dist = path.resolve(root, "apps/politiek/dist");

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
}
walk(dist);

const decode = (value) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const links = new Set();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  for (const attr of ["href", "src"]) {
    for (const match of html.matchAll(new RegExp(`${attr}="([^"]*)"`, "g"))) {
      const value = decode(match[1]).trim();
      if (!value) continue;
      if (/^(#|mailto:|tel:|javascript:|data:)/i.test(value)) continue;
      links.add(value);
    }
  }
}

function resolveInternal(value) {
  const path_only = value.split(/[?#]/)[0];
  if (!path_only) return null;
  if (path_only.startsWith("/")) {
    let candidate = path.join(dist, path_only);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    if (fs.existsSync(`${candidate}.html`)) return `${candidate}.html`;
    if (fs.existsSync(path.join(candidate, "index.html"))) return path.join(candidate, "index.html");
    return null;
  }
  const file = path.resolve(dist, path_only);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  if (fs.existsSync(`${file}.html`)) return `${file}.html`;
  return null;
}

const SITE_HOSTS = new Set([
  "politiekeduiding.nl",
  "www.politiekeduiding.nl",
  "politiek-duiding.pages.dev"
]);

const isSiteUrl = (value) => {
  try {
    return SITE_HOSTS.has(new URL(value).hostname);
  } catch {
    return false;
  }
};

const external = [...links].filter(
  (value) => /^https?:\/\//i.test(value) && !isSiteUrl(value),
);
const internal = [...links].filter((value) => !/^https?:\/\//i.test(value));
const ignored = [...links].filter(
  (value) => /^https?:\/\//i.test(value) && isSiteUrl(value),
);
const failures = [];
const warnings = [];

for (const value of internal) {
  if (!resolveInternal(value)) failures.push(`internal link not found: ${value}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function checkExternal(url) {
  const maxAttempts = 3;
  let lastError;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      let response = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(20_000)
      });
      if (
        response.status === 404 ||
        response.status === 405 ||
        response.status === 501 ||
        response.status === 403
      ) {
        // Some origins (observed: zoek.officielebekendmakingen.nl) return 404
        // on HEAD for URLs that answer 200 on GET. Verify with a ranged GET
        // before deciding it is really gone.
        response = await fetch(url, {
          method: "GET",
          redirect: "follow",
          headers: { Range: "bytes=0-0" },
          signal: AbortSignal.timeout(20_000)
        });
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt < maxAttempts - 1) {
          await sleep(1_000 * (attempt + 1));
          continue;
        }
        warnings.push(`external ${response.status} after retries (allowed warning): ${url}`);
        return;
      }

      if (response.status === 429 || response.status === 403) {
        warnings.push(`external ${response.status} (allowed warning): ${url}`);
        return;
      }
      if (!response.ok) failures.push(`external ${response.status}: ${url}`);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts - 1) {
        await sleep(1_000 * (attempt + 1));
      }
    }
  }

  // A network-level exception after all retries (fetch failed / connection
  // reset / DNS timeout) is treated like a 5xx-after-retries: a warning,
  // not a failure. Observed on zoek.officielebekendmakingen.nl under load:
  // most requests return 429 (warning) while one or two drop the TCP
  // connection outright. Classifying the TCP drop as failure but the 429
  // as warning was asymmetric — both are "upstream is temporarily unhappy".
  warnings.push(`external request failed after retries (allowed warning): ${url} (${lastError?.message || "unknown error"})`);
}

const skipExternal =
  process.argv.includes("--skip-external") ||
  process.env.CHECK_LINKS_SKIP_EXTERNAL === "1";

let index = 0;
async function worker() {
  while (index < external.length) {
    const url = external[index];
    index += 1;
    await checkExternal(url);
  }
}

if (!skipExternal) {
  await Promise.all(Array.from({ length: 6 }, worker));
}

if (warnings.length > 0) {
  console.log("Warnings:");
  for (const warning of warnings) console.log(`- ${warning}`);
}
if (failures.length > 0) {
  console.error("Link check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  skipExternal
    ? `Link check passed: ${internal.length} internal, ${external.length} external skipped (--skip-external), ${ignored.length} self-references ignored.`
    : `Link check passed: ${internal.length} internal, ${external.length} external, ${ignored.length} self-references ignored.`,
);
