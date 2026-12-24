import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { startDistServer } from "./dist-server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const axePath = path.resolve(here, "../node_modules/axe-core/axe.min.js");
const chromePath =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const server = await startDistServer();
const toUrl = (url) => (url.startsWith("http://") || url.startsWith("https://") ? url : server.toUrl(url));

const cliUrls = process.argv.slice(2).map(toUrl);
const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(here, "../src/data/recent-moties.json"), "utf8"),
);
const voteItem = snapshot.items.find((item) => (item.stemmingen || []).length > 0);
const rollCallItem = snapshot.items.find(
  (item) => (item.stemmingen || []).some((s) => s.stemmingSoort === "Hoofdelijk"),
);
const defaultUrls = [
  toUrl("file://" + path.resolve(here, "../dist/index.html")),
  toUrl("file://" + path.resolve(here, "../dist/actueel/index.html")),
  toUrl("file://" + path.resolve(here, "../dist/overzicht/index.html")),
  toUrl("file://" + path.resolve(here, "../dist/privacy/index.html")),
  toUrl("file://" + path.resolve(here, `../dist/moties/${snapshot.items[0].nummer}/index.html`)),
];
if (voteItem) {
  defaultUrls.push(
    toUrl("file://" + path.resolve(here, `../dist/moties/${voteItem.nummer}/index.html`)),
  );
}
if (rollCallItem && rollCallItem.nummer !== voteItem?.nummer) {
  defaultUrls.push(
    toUrl("file://" + path.resolve(here, `../dist/moties/${rollCallItem.nummer}/index.html`)),
  );
}
const urls = cliUrls.length ? cliUrls : defaultUrls;

if (!fs.existsSync(axePath)) {
  console.error(`axe-core not found at ${axePath}. Run npm install first.`);
  process.exit(1);
}
if (!fs.existsSync(chromePath)) {
  console.error(`Chrome not found at ${chromePath}. Set CHROME_PATH.`);
  process.exit(1);
}

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox"]
});

let failed = false;

try {
  for (const url of urls) {
    console.log(`\n== ${url} ==`);
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle0" });
    await page.addScriptTag({ path: axePath });

    const results = await page.evaluate(async () => {
      return axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
        }
      });
    });

    const summary = {
      violations: results.violations.length,
      incomplete: results.incomplete.length,
      passes: results.passes.length
    };
    console.log(JSON.stringify(summary, null, 2));

    if (results.violations.length > 0) {
      failed = true;
      for (const violation of results.violations) {
        console.log(`\n[${violation.impact}] ${violation.id}: ${violation.help}`);
        for (const node of violation.nodes.slice(0, 5)) {
          console.log(`  ${node.target.join(" ")}`);
          console.log(`  ${node.failureSummary?.split("\n")[0] ?? ""}`);
        }
      }
    }

    await page.close();
  }
} finally {
  await browser.close();
}

await server.close();

if (failed) process.exit(1);
