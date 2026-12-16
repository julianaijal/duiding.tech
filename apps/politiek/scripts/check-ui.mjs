import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = path.dirname(fileURLToPath(import.meta.url));
const chromePath =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const appPath = "file://" + path.resolve(here, "../dist/actueel/index.html");
const rootPath = "file://" + path.resolve(here, "../dist/index.html");
const designPath = "file://" + path.resolve(here, "../dist/overzicht/index.html");

const failures = [];

async function open(url) {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle0" });
  return { browser, page };
}

async function setSearch(page, selector, value) {
  await page.evaluate(
    ({ selector, value }) => {
      const input = document.querySelector(selector);
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    },
    { selector, value }
  );
}

async function setChecked(page, selector, checked) {
  await page.evaluate(
    ({ selector, checked }) => {
      const input = document.querySelector(selector);
      input.checked = checked;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    { selector, checked }
  );
}

async function readState(page, countSelector, itemSelector) {
  return page.evaluate(
    ({ countSelector, itemSelector }) => {
      const count = document.querySelector(countSelector)?.textContent?.trim() || "";
      const items = [...document.querySelectorAll(itemSelector)];
      return {
        count,
        visible: items.filter((item) => !item.hidden).length,
        hidden: items.filter((item) => item.hidden).length
      };
    },
    { countSelector, itemSelector }
  );
}

async function expectState(label, actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (actual[key] !== value) {
      failures.push(`${label}: ${key} expected ${JSON.stringify(value)}, got ${JSON.stringify(actual[key])}`);
    }
  }
}

async function main() {
  {
    const { browser, page } = await open(rootPath);
    try {
      const root = await page.evaluate(() => ({
        title: document.title,
        pathname: location.pathname,
        links: [...document.querySelectorAll("main a[href]")].map((link) => link.getAttribute("href")),
        text: document.body.innerText
      }));
      if (!root.title.includes("Duiding.tech")) {
        failures.push(`/ root: unexpected title ${JSON.stringify(root.title)}`);
      }
      const looksLikeRoot =
        root.pathname === "/" || root.pathname.endsWith("/index.html");
      if (!looksLikeRoot) {
        failures.push(`/ root: unexpected pathname ${JSON.stringify(root.pathname)}`);
      }
      if (!root.links.includes("/overzicht/") || !root.links.includes("/actueel/")) {
        failures.push(`/ root: missing page links ${JSON.stringify(root.links)}`);
      }
      if (!root.text.includes("Wat je nu kunt openen")) {
        failures.push("/ root: missing explanation section");
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(appPath);
    try {
      await expectState(
        "/actueel initial",
        await readState(page, "#filter-count", "#moties .item"),
        { count: "20 van 20 moties", visible: 20, hidden: 0 }
      );

      await setSearch(page, "#motie-search", "2026Z28783");
      await expectState(
        "/actueel match",
        await readState(page, "#filter-count", "#moties .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await setSearch(page, "#motie-search", "zzzz");
      await expectState(
        "/actueel no match",
        await readState(page, "#filter-count", "#moties .item"),
        { count: "0 van 20 moties", visible: 0, hidden: 20 }
      );

      await setSearch(page, "#motie-search", "");
      await expectState(
        "/actueel cleared",
        await readState(page, "#filter-count", "#moties .item"),
        { count: "20 van 20 moties", visible: 20, hidden: 0 }
      );
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(designPath);
    try {
      await expectState(
        "/overzicht initial",
        await readState(page, "#count", "#list .item"),
        { count: "20 van 20 moties", visible: 20, hidden: 0 }
      );

      const initialSearch = await page.evaluate(() => location.search);
      if (initialSearch) {
        failures.push(`/overzicht initial: unexpected query string ${JSON.stringify(initialSearch)}`);
      }

      await page.click("#list .open-btn");
      await page.waitForFunction(() => document.querySelector("#detail")?.open);
      const detail = await page.evaluate(() => ({
        title: document.querySelector("#detail-title")?.textContent || "",
        meta: document.querySelector("#detail-meta")?.textContent || "",
        href: document.querySelector("#detail-link")?.href || ""
      }));
      if (!detail.title.includes("Tijs van den Brink")) {
        failures.push(`/overzicht dialog: unexpected title ${JSON.stringify(detail.title)}`);
      }
      if (!detail.meta.includes("Niet beschikbaar in deze snapshot")) {
        failures.push("/overzicht dialog: missing honest 'not available' state");
      }
      if (!detail.href.includes("2026Z28783")) {
        failures.push(`/overzicht dialog: unexpected document link ${detail.href}`);
      }
      await page.keyboard.press("Escape");
      await new Promise((resolve) => setTimeout(resolve, 150));
      const focus = await page.evaluate(() => document.activeElement?.className || "");
      if (!focus.includes("open-btn")) {
        failures.push(`/overzicht dialog: focus did not return, got ${JSON.stringify(focus)}`);
      }

      await setChecked(page, 'input[data-filter="afgedaan"][value="no"]', false);
      await expectState(
        "/overzicht afgedaan Ja",
        await readState(page, "#count", "#list .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await setChecked(page, 'input[data-filter="cabinet"][value="not-available"]', true);
      await expectState(
        "/overzicht afgedaan Ja + kabinet niet beschikbaar",
        await readState(page, "#count", "#list .item"),
        { count: "0 van 20 moties", visible: 0, hidden: 20 }
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', true);
      await setChecked(page, 'input[data-filter="cabinet"][value="not-available"]', false);
      await expectState(
        "/overzicht afgedaan Ja + kabinet nog niet bekend",
        await readState(page, "#count", "#list .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await expectState(
        "/overzicht afgedaan Ja zonder kabinetfilter",
        await readState(page, "#count", "#list .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await page.click("#clear");
      await expectState(
        "/overzicht reset",
        await readState(page, "#count", "#list .item"),
        { count: "20 van 20 moties", visible: 20, hidden: 0 }
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await expectState(
        "/overzicht kabinet niet beschikbaar",
        await readState(page, "#count", "#list .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await page.click("#clear");
      await setSearch(page, "#search", "2026Z28783");
      await new Promise((resolve) => setTimeout(resolve, 300));
      await expectState(
        "/overzicht search",
        await readState(page, "#count", "#list .item"),
        { count: "1 van 20 moties", visible: 1, hidden: 19 }
      );

      await setSearch(page, "#search", "zzzz");
      await new Promise((resolve) => setTimeout(resolve, 300));
      await expectState(
        "/overzicht no match",
        await readState(page, "#count", "#list .item"),
        { count: "0 van 20 moties", visible: 0, hidden: 20 }
      );

      await page.click("#clear");
      await expectState(
        "/overzicht cleared",
        await readState(page, "#count", "#list .item"),
        { count: "20 van 20 moties", visible: 20, hidden: 0 }
      );
      const clearedSearch = await page.evaluate(() => location.search);
      if (clearedSearch) {
        failures.push(`/overzicht cleared: unexpected query string ${JSON.stringify(clearedSearch)}`);
      }
    } finally {
      await browser.close();
    }
  }

  if (failures.length > 0) {
    console.error("UI check failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }

  console.log(
    "UI check passed: / explanation links, /actueel search and /overzicht filters/reset/search."
  );
}

await main();
