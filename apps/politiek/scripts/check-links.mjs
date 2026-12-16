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
  if (value.startsWith("/")) {
    let candidate = path.join(dist, value);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    if (fs.existsSync(`${candidate}.html`)) return `${candidate}.html`;
    if (fs.existsSync(path.join(candidate, "index.html"))) return path.join(candidate, "index.html");
    return null;
  }
  const file = path.resolve(dist, value);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  if (fs.existsSync(`${file}.html`)) return `${file}.html`;
  return null;
}

const external = [...links].filter((value) => /^https?:\/\//i.test(value));
const internal = [...links].filter((value) => !/^https?:\/\//i.test(value));
const failures = [];
const warnings = [];

for (const value of internal) {
  if (!resolveInternal(value)) failures.push(`internal link not found: ${value}`);
}

async function checkExternal(url) {
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(15_000)
    });
    if (response.status === 405 || response.status === 501 || response.status === 403) {
      response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { Range: "bytes=0-0" },
        signal: AbortSignal.timeout(15_000)
      });
    }
    if (response.status === 429 || response.status === 403) {
      warnings.push(`external ${response.status} (allowed warning): ${url}`);
      return;
    }
    if (!response.ok) failures.push(`external ${response.status}: ${url}`);
  } catch (error) {
    failures.push(`external request failed: ${url} (${error.message})`);
  }
}

let index = 0;
async function worker() {
  while (index < external.length) {
    const url = external[index];
    index += 1;
    await checkExternal(url);
  }
}

await Promise.all(Array.from({ length: 4 }, worker));

if (warnings.length > 0) {
  console.log("Warnings:");
  for (const warning of warnings) console.log(`- ${warning}`);
}
if (failures.length > 0) {
  console.error("Link check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Link check passed: ${internal.length} internal, ${external.length} external links.`);
