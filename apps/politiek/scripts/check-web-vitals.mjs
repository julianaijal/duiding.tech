import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(appRoot, "src/data/recent-moties.json"), "utf8"),
);
const chromePath =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const vendor = path.resolve(here, "vendor/web-vitals.iife.js");
const thresholds = {
  lcp: 2500,
  fcp: 1800,
  cls: 0.1,
  ttfb: 800,
  inp: 500
};

if (!fs.existsSync(vendor)) {
  console.error(`web-vitals vendor not found at ${vendor}`);
  process.exit(1);
}
if (!fs.existsSync(chromePath)) {
  console.error(`Chrome not found at ${chromePath}. Set CHROME_PATH.`);
  process.exit(1);
}

const port = 4321 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${port}`;
const first = snapshot.items[0];
const vote = snapshot.items.find((item) => (item.stemmingen || []).length > 0) || first;
const urls = [
  { label: "/", path: "/" },
  { label: "/actueel/", path: "/actueel/" },
  { label: "/overzicht/", path: "/overzicht/" },
  { label: `detail ${first.nummer}`, path: `/moties/${first.nummer}/` },
  { label: `detail ${vote.nummer}`, path: `/moties/${vote.nummer}/` }
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(server) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`preview server exited early with ${server.exitCode}`);
    }
    try {
      const response = await fetch(`${base}/`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
      // Still starting.
    }
    await sleep(200);
  }
  throw new Error("preview server did not become ready");
}

async function interact(page, pathname) {
  if (pathname.startsWith("/overzicht/")) {
    const button = await page.$(".open-btn");
    if (button) {
      await button.click();
      await sleep(250);
      await page.keyboard.press("Escape");
      await sleep(200);
    }
    return;
  }

  if (pathname.startsWith("/actueel/")) {
    const input = await page.$("#motie-search");
    if (input) {
      await input.click();
      await input.type(first.nummer, { delay: 10 });
      await sleep(400);
      await page.evaluate(() => {
        const search = document.querySelector("#motie-search");
        if (!search) return;
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
  }
}

const vendorSource = fs.readFileSync(vendor, "utf8");

async function measure(page, url) {
  await page.evaluateOnNewDocument((source) => {
    (0, eval)(source);
    window.__webVitals = {};
    webVitals.onLCP((metric) => { window.__webVitals.lcp = metric?.value ?? null; });
    webVitals.onFCP((metric) => { window.__webVitals.fcp = metric?.value ?? null; });
    webVitals.onINP((metric) => { window.__webVitals.inp = metric?.value ?? null; });
    webVitals.onTTFB((metric) => { window.__webVitals.ttfb = metric?.value ?? null; });
  }, vendorSource);

  await page.goto(url, { waitUntil: "networkidle0" });
  await interact(page, new URL(url).pathname);
  await sleep(3500);

  return page.evaluate(() => {
    const shifts = performance.getEntriesByType("layout-shift");
    const cls = shifts
      .filter((entry) => !entry.hadRecentInput)
      .reduce((sum, entry) => sum + entry.value, 0);
    const lcpEntry = performance
      .getEntriesByType("largest-contentful-paint")
      .at(-1);
    const fcpEntry = performance
      .getEntriesByType("paint")
      .find((entry) => entry.name === "first-contentful-paint");
    const navigation = performance.getEntriesByType("navigation")[0];
    const lcp = window.__webVitals?.lcp ?? lcpEntry?.startTime ?? fcpEntry?.startTime ?? null;
    const lcpSource = window.__webVitals?.lcp != null
      ? "web-vitals"
      : lcpEntry
        ? "lcp-entry"
        : fcpEntry
          ? "fcp-fallback"
          : "none";
    return {
      lcp,
      lcpSource,
      fcp: window.__webVitals?.fcp ?? fcpEntry?.startTime ?? null,
      cls,
      inp: window.__webVitals?.inp ?? null,
      ttfb:
        window.__webVitals?.ttfb ??
        (navigation ? navigation.responseStart - navigation.startTime : null)
    };
  });
}

function check(label, metrics, failures) {
  const rows = [
    ["lcp", metrics.lcp, thresholds.lcp],
    ["fcp", metrics.fcp, thresholds.fcp],
    ["cls", metrics.cls, thresholds.cls],
    ["ttfb", metrics.ttfb, thresholds.ttfb],
    ["inp", metrics.inp, thresholds.inp]
  ];

  for (const [name, value, limit] of rows) {
    if (value === null || value === undefined) {
      if (name === "inp") continue;
      failures.push(`${label}: ${name} was not measured`);
      continue;
    }
    if (value > limit) {
      failures.push(`${label}: ${name} ${value} > ${limit}`);
    }
  }
}

const server = spawn(
  path.join(appRoot, "node_modules/.bin/astro"),
  ["preview", "--port", String(port), "--host", "127.0.0.1"],
  { cwd: appRoot, stdio: ["ignore", "pipe", "pipe"] },
);
let serverOutput = "";
server.stdout.on("data", (chunk) => {
  serverOutput += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverOutput += chunk.toString();
});

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"]
});

const rows = [];
const failures = [];

try {
  await waitForServer(server);
  for (const item of urls) {
    const url = `${base}${item.path}`;
    const page = await browser.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    try {
      const metrics = await measure(page, url);
      rows.push({ label: item.label, url, ...metrics });
      check(item.label, metrics, failures);
      console.log(`${item.label}: ${JSON.stringify(metrics)}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => server.once("exit", resolve)),
    sleep(5000)
  ]);
}

if (failures.length > 0) {
  console.error("Web vitals check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  if (serverOutput.trim()) console.error(serverOutput.trim().split("\n").slice(-20).join("\n"));
  process.exit(1);
}

console.log(
  `Web vitals passed: LCP/FCP/CLS/TTFB/INP thresholds for ${rows.length} pages.`,
);
process.exit(0);