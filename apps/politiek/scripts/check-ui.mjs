import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { getMotionTitle } from "../src/lib/motion-title.mjs";
import { splitSubject } from "../src/lib/motion-text.mjs";
import { startDistServer } from "./dist-server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const chromePath =
  process.env.CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const server = await startDistServer();
const appPath = `${server.base}/actueel/`;
const rootPath = `${server.base}/`;
const designPath = `${server.base}/overzicht/`;
const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(here, "../src/data/recent-moties.json"), "utf8"),
);
const changes = JSON.parse(
  fs.readFileSync(path.resolve(here, "../src/data/recent-changes.json"), "utf8"),
);
const totalItems = snapshot.items.length;
const totalChanges = changes.items.length;
const noDetailItem = changes.items.find(
  (item) => !snapshot.items.some((snapshotItem) => snapshotItem.nummer === item.nummer),
);
const firstItem = snapshot.items[0];
const firstChange = changes.items[0];

const voteItem =
  snapshot.items.find((item) => (item.stemmingen || []).length > 0) || firstItem;
const itemLabel = (item) => getMotionTitle(item);
const searchNumber = firstItem.nummer;
const detailPath = `${server.base}/moties/${firstItem.nummer}/`;
const voteDetailPath = `${server.base}/moties/${voteItem.nummer}/`;

const countFor = ({
  afgedaan = [],
  cabinets = [],
  stemmings = [],
  query = ""
} = {}) =>
  snapshot.items.filter((item) => {
    if (afgedaan.length && !afgedaan.includes(item.afgedaan ? "yes" : "no")) return false;
    if (cabinets.length) {
      const cabinet =
        item.kabinetsappreciatie === "Nog niet bekend"
          ? "unknown"
          : "not-available";
      if (!cabinets.includes(cabinet)) return false;
    }
    if (stemmings.length) {
      const hasStemingen = (item.stemmingen || []).length > 0;
      const value = hasStemingen ? "yes" : "no";
      if (!stemmings.includes(value)) return false;
    }
    if (query) {
      const search = [
        item.nummer,
        item.titel,
        item.onderwerp,
        item.citeertitel,
        item.status,
        item.kabinetsappreciatie,
        item.document?.DocumentNummer
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!search.includes(query)) return false;
    }
    return true;
  }).length;

const expectedFor = (filters = {}) => {
  const visible = countFor(filters);
  return {
    count: `${visible} van ${totalItems} moties`,
    visible,
    hidden: totalItems - visible
  };
};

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

// Invoke the #clear button's click handler directly in the page context
// so the reset runs synchronously before this call resolves. Compared to
// `page.click("#clear")` + `waitForFunction`, this bypasses CDP input
// dispatch entirely — no renderer-tick race, no dependency on how fast a
// given Chromium snapshot delivers mouse events. The `reset()` handler
// (overzicht.astro) clears the search, re-checks every box and calls
// `update()` synchronously; `page.evaluate()` only resolves after the
// browser has finished executing the function, so readState afterwards
// is guaranteed to see the reset state.
async function clearFilters(page) {
  await page.evaluate(() => {
    document.querySelector("#clear").click();
  });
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

async function readList(page, listId, countSelector) {
  return page.evaluate(
    ({ listId, countSelector }) => {
      const list = document.getElementById(listId);
      const items = [...list.querySelectorAll(".item")];
      return {
        count: document.querySelector(countSelector)?.textContent?.trim() || "",
        hidden: list.hidden,
        visible: items.filter((item) => !item.hidden && item.offsetParent !== null).length,
        total: items.length
      };
    },
    { listId, countSelector }
  );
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
      const robots = await page.evaluate(
        () => document.querySelector('meta[name="robots"]')?.content || "",
      );
      if (robots !== "index,follow") {
        failures.push(`/actueel: robots is ${JSON.stringify(robots)}, expected index,follow`);
      }
      await expectState(
        "/actueel initial",
        await readState(page, "#filter-count", "#started-list .item"),
        expectedFor()
      );

      const detailHref = await page.evaluate(() =>
        document.querySelector("#started-list .item a[href^='/moties/']")?.getAttribute("href") || ""
      );
      if (!detailHref.startsWith("/moties/")) {
        failures.push(`/actueel: missing motion detail link, got ${JSON.stringify(detailHref)}`);
      }

      await setSearch(page, "#motie-search", searchNumber);
      await expectState(
        "/actueel match",
        await readState(page, "#filter-count", "#started-list .item"),
        expectedFor({ query: searchNumber.toLowerCase() })
      );

      await setSearch(page, "#motie-search", "zzzz");
      await expectState(
        "/actueel no match",
        await readState(page, "#filter-count", "#started-list .item"),
        { count: `0 van ${totalItems} moties`, visible: 0, hidden: totalItems }
      );

      await setSearch(page, "#motie-search", "");
      await expectState(
        "/actueel cleared",
        await readState(page, "#filter-count", "#started-list .item"),
        expectedFor()
      );

      await page.evaluate(() =>
        document.querySelector('[data-dataset="changes"]').click()
      );
      await expectState(
        "/actueel changes initial",
        await readState(page, "#filter-count", "#changes-list .item"),
        { count: `250 van ${totalChanges} moties`, visible: 250, hidden: 0 }
      );
      const changesNotice = await page.evaluate(
        () => document.body.innerText.includes("vallen buiten die set")
      );
      if (!changesNotice) {
        failures.push("/actueel: missing detail-scope notice for motions without a detail page");
      }
      if (noDetailItem) {
        const row = await page.evaluate((nummer) => {
          const item = [...document.querySelectorAll("#changes-list .item")].find((el) =>
            el.innerText.includes(nummer),
          );
          if (!item) return null;
          return {
            text: item.innerText,
            detailLink:
              item.querySelector("a[href^='/moties/']")?.getAttribute("href") || "",
          };
        }, noDetailItem.nummer);
        if (!row) {
          failures.push(`/actueel: missing row for ${noDetailItem.nummer}`);
        } else {
          if (!row.text.includes("Geen deelpagina")) {
            failures.push(`/actueel: ${noDetailItem.nummer} missing 'Geen deelpagina'`);
          }
          if (row.detailLink) {
            failures.push(`/actueel: ${noDetailItem.nummer} still links to ${row.detailLink}`);
          }
        }
      }
      await expectState(
        "/actueel changes hides started",
        await readList(page, "started-list", "#filter-count"),
        { count: `250 van ${totalChanges} moties`, hidden: true, visible: 0, total: 250 }
      );

      const changeDetailHref = await page.evaluate(() =>
        document.querySelector("#changes-list .item a[href^='/moties/']")?.getAttribute("href") || ""
      );
      if (!changeDetailHref.startsWith("/moties/")) {
        failures.push(`/actueel: missing changes detail link, got ${JSON.stringify(changeDetailHref)}`);
      }

      await setSearch(page, "#motie-search", firstChange.nummer);
      await expectState(
        "/actueel changes match",
        await readState(page, "#filter-count", "#changes-list .item"),
        { count: `1 van ${totalChanges} moties`, visible: 1, hidden: totalChanges - 1 }
      );

      await setSearch(page, "#motie-search", "");
      await expectState(
        "/actueel changes cleared",
        await readState(page, "#filter-count", "#changes-list .item"),
        { count: `250 van ${totalChanges} moties`, visible: 250, hidden: 0 }
      );

      await page.evaluate(() =>
        document.querySelector('[data-dataset="started"]').click()
      );
      await expectState(
        "/actueel back to started",
        await readList(page, "started-list", "#filter-count"),
        { count: `250 van ${totalItems} moties`, hidden: false, visible: 250, total: 250 }
      );
      await expectState(
        "/actueel started hides changes",
        await readList(page, "changes-list", "#filter-count"),
        { count: `250 van ${totalChanges} moties`, hidden: true, visible: 0, total: 250 }
      );
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(appPath);
    try {
      await page.focus('[data-dataset="changes"]');
      await page.keyboard.press("Enter");
      await expectState(
        "/actueel keyboard changes",
        await readList(page, "changes-list", "#filter-count"),
        { count: `250 van ${totalChanges} moties`, hidden: false, visible: 250, total: 250 }
      );

      await page.focus('[data-dataset="started"]');
      await page.keyboard.press("Enter");
      await expectState(
        "/actueel keyboard started",
        await readList(page, "started-list", "#filter-count"),
        { count: `250 van ${totalItems} moties`, hidden: false, visible: 250, total: 250 }
      );
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(designPath);
    try {
      await page.focus("#list .open-btn");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector("#detail")?.open);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => document.activeElement?.id || "");
      if (focused !== "detail-page-link") {
        failures.push(`/overzicht keyboard: expected detail-page-link, got ${JSON.stringify(focused)}`);
      }
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        (nummer) => location.pathname.startsWith(`/moties/${nummer}/`),
        {},
        firstItem.nummer
      );
      const h1 = await page.evaluate(() => document.querySelector("h1")?.innerText || "");
      const expectedH1 = splitSubject({
        onderwerp: firstItem.onderwerp,
        titel: firstItem.titel,
        nummer: firstItem.nummer,
      }).subject;
      if (expectedH1 && !h1.includes(expectedH1.slice(0, 40))) {
        failures.push(`/overzicht keyboard: unexpected detail title ${JSON.stringify(h1.slice(0, 120))}`);
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(designPath);
    try {
      const robots = await page.evaluate(
        () => document.querySelector('meta[name="robots"]')?.content || "",
      );
      if (robots !== "index,follow") {
        failures.push(`/overzicht: robots is ${JSON.stringify(robots)}, expected index,follow`);
      }
      await expectState(
        "/overzicht initial",
        await readState(page, "#count", "#list .item"),
        expectedFor()
      );

      const detailHref = await page.evaluate(() =>
        document.querySelector("#list .item a.detail-link")?.getAttribute("href") || ""
      );
      if (!detailHref.startsWith("/moties/")) {
        failures.push(`/overzicht: missing motion detail link, got ${JSON.stringify(detailHref)}`);
      }

      const initialSearch = await page.evaluate(() => location.search);
      if (initialSearch) {
        failures.push(`/overzicht initial: unexpected query string ${JSON.stringify(initialSearch)}`);
      }

      await page.click("#list .open-btn");
      await page.waitForFunction(() => document.querySelector("#detail")?.open);
      const detail = await page.evaluate(() => ({
        title: document.querySelector("#detail-title")?.textContent || "",
        meta: document.querySelector("#detail-meta")?.textContent || "",
        href: document.querySelector("#detail-link")?.href || "",
        pageHref: document.querySelector("#detail-page-link")?.href || "",
        summary: document.querySelector("#detail-summary")?.textContent || ""
      }));
      const expectedItem = snapshot.items[0];
      if (!detail.title.includes(itemLabel(expectedItem))) {
        failures.push(`/overzicht dialog: unexpected title ${JSON.stringify(detail.title)}`);
      }
      if (!detail.meta.includes("Niet beschikbaar in deze snapshot")) {
        failures.push("/overzicht dialog: missing honest 'not available' state");
      }
      if (!detail.pageHref.includes(`/moties/${expectedItem.nummer}/`)) {
        failures.push(`/overzicht dialog: missing detail page link, got ${JSON.stringify(detail.pageHref)}`);
      }
      if (!detail.summary.includes("vlag uit de bron")) {
        failures.push("/overzicht dialog: missing 'afgedaan' explanation");
      }
      if (
        !detail.href.includes(expectedItem.nummer) ||
        !detail.href.includes(expectedItem.document?.DocumentNummer || "")
      ) {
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
        expectedFor({ afgedaan: ["yes"] })
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await setChecked(page, 'input[data-filter="cabinet"][value="not-available"]', true);
      await expectState(
        "/overzicht afgedaan Ja + kabinet niet beschikbaar",
        await readState(page, "#count", "#list .item"),
        expectedFor({ afgedaan: ["yes"], cabinets: ["not-available"] })
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', true);
      await setChecked(page, 'input[data-filter="cabinet"][value="not-available"]', false);
      await expectState(
        "/overzicht afgedaan Ja + kabinet nog niet bekend",
        await readState(page, "#count", "#list .item"),
        expectedFor({ afgedaan: ["yes"], cabinets: ["unknown"] })
      );

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await expectState(
        "/overzicht afgedaan Ja zonder kabinetfilter",
        await readState(page, "#count", "#list .item"),
        expectedFor({ afgedaan: ["yes"] })
      );

      await clearFilters(page);
      await expectState(
        "/overzicht reset",
        await readState(page, "#count", "#list .item"),
        expectedFor()
      );

      await setChecked(page, 'input[data-filter="stemming"][value="no"]', false);
      await expectState(
        "/overzicht stemming met",
        await readState(page, "#count", "#list .item"),
        expectedFor({ stemmings: ["yes"] })
      );

      await setChecked(page, 'input[data-filter="stemming"][value="yes"]', false);
      await setChecked(page, 'input[data-filter="stemming"][value="no"]', true);
      await expectState(
        "/overzicht stemming zonder",
        await readState(page, "#count", "#list .item"),
        expectedFor({ stemmings: ["no"] })
      );

      await clearFilters(page);

      await setChecked(page, 'input[data-filter="cabinet"][value="unknown"]', false);
      await expectState(
        "/overzicht kabinet niet beschikbaar",
        await readState(page, "#count", "#list .item"),
        expectedFor({ cabinets: ["not-available"] })
      );

      await clearFilters(page);
      await setSearch(page, "#search", searchNumber);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await expectState(
        "/overzicht search",
        await readState(page, "#count", "#list .item"),
        expectedFor({ query: searchNumber.toLowerCase() })
      );

      await setSearch(page, "#search", "zzzz");
      await new Promise((resolve) => setTimeout(resolve, 600));
      await expectState(
        "/overzicht no match",
        await readState(page, "#count", "#list .item"),
        { count: `0 van ${totalItems} moties`, visible: 0, hidden: totalItems }
      );

      await clearFilters(page);
      await expectState(
        "/overzicht cleared",
        await readState(page, "#count", "#list .item"),
        expectedFor()
      );
      const clearedSearch = await page.evaluate(() => location.search);
      if (clearedSearch) {
        failures.push(`/overzicht cleared: unexpected query string ${JSON.stringify(clearedSearch)}`);
      }

      const voteId = await page.evaluate(() =>
        document.querySelector('#list .item[data-stemming="yes"]')?.dataset.id || ""
      );
      if (!voteId) {
        failures.push("/overzicht dialog: no item with stemming found");
      } else {
        await page.evaluate((id) => {
          document.querySelector(`#list .item[data-id="${id}"] .open-btn`).click();
        }, voteId);
        await page.waitForFunction(() => document.querySelector("#detail")?.open);
        const voteDetail = await page.evaluate(() => ({
          rows: document.querySelectorAll("#detail-stemming .stemming-row").length,
          text: document.querySelector("#detail-stemming")?.textContent || "",
          meta: document.querySelector("#detail-meta")?.textContent || ""
        }));
        if (voteDetail.rows === 0) {
          failures.push("/overzicht dialog: no stemming rows rendered");
        }
        if (!voteDetail.text.includes("fracties") || !voteDetail.text.includes("zetels")) {
          failures.push("/overzicht dialog: missing faction/seat counts");
        }
        if (!voteDetail.text.includes("Voor") || !voteDetail.text.includes("Tegen")) {
          failures.push("/overzicht dialog: missing vote counts");
        }
        if (!voteDetail.meta.includes("stemmingbesluit")) {
          failures.push("/overzicht dialog: missing stemming count in meta");
        }
        await page.keyboard.press("Escape");
        await new Promise((resolve) => setTimeout(resolve, 150));
        const voteFocus = await page.evaluate(() => document.activeElement?.className || "");
        if (!voteFocus.includes("open-btn")) {
          failures.push(`/overzicht dialog: focus did not return, got ${JSON.stringify(voteFocus)}`);
        }
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(detailPath);
    try {
      const detail = await page.evaluate(() => ({
        title: document.title,
        h1: document.querySelector("h1")?.textContent?.trim() || "",
        breadcrumb: document.querySelector(".breadcrumb")?.textContent || "",
        hasHeader: Boolean(document.querySelector(".site-header")),
        hasFooter: Boolean(document.querySelector(".site-footer")),
        bronregel: document.getElementById("bronregel")?.textContent || "",
        copyButton: Boolean(document.getElementById("copy-citation")),
        robots: document.querySelector('meta[name="robots"]')?.content || "",
        hasOverzichtLink: Boolean(
          document.querySelector('.breadcrumb a[href="/overzicht/"]'),
        ),
      }));
      if (!detail.title.includes(firstItem.nummer)) {
        failures.push(`detail: unexpected title ${JSON.stringify(detail.title)}`);
      }
      if (!detail.h1 || detail.h1.length < 5) {
        failures.push(`detail: unexpected h1 ${JSON.stringify(detail.h1)}`);
      }
      if (!detail.hasHeader) failures.push("detail: missing site header");
      if (!detail.hasFooter) failures.push("detail: missing site footer");
      if (!detail.copyButton) failures.push("detail: missing citation copy button");
      if (!detail.bronregel.includes(firstItem.nummer)) {
        failures.push("detail: bronregel missing motion number");
      }
      if (detail.robots !== "index,follow") {
        failures.push("detail: robots is niet index,follow");
      }
      if (!detail.hasOverzichtLink) {
        failures.push("detail: breadcrumb missing /overzicht/ link");
      }
    } finally {
      await browser.close();
    }
  }

  if (voteItem.nummer !== firstItem.nummer) {
    const { browser, page } = await open(voteDetailPath);
    try {
      const voteStemming = voteItem.stemmingen?.[0] || {};
      const expectedVoor = voteStemming.zetelsVoor || 0;
      const expectedTegen = voteStemming.zetelsTegen || 0;
      const voteDetail = await page.evaluate(() => ({
        outcome: document.getElementById("uitslag-kop")?.textContent?.trim() || "",
        counts: [...document.querySelectorAll(".count-num")].map((el) =>
          Number(el.textContent?.trim() || "0"),
        ),
        voorHeading: document.querySelector(".facties h3")?.textContent || "",
        hasLargeBar: Boolean(document.querySelector(".votebar--large")),
        barLabel:
          document.querySelector(".votebar--large")?.getAttribute("aria-label") || "",
        factionItems: document.querySelectorAll(".facties li").length,
      }));
      if (!/Aangenomen|Verworpen/.test(voteDetail.outcome)) {
        failures.push(
          `detail vote: unexpected outcome ${JSON.stringify(voteDetail.outcome)}`,
        );
      }
      if (voteDetail.counts[0] !== expectedVoor || voteDetail.counts[1] !== expectedTegen) {
        failures.push(
          `detail vote: expected ${expectedVoor}/${expectedTegen}, got ${JSON.stringify(voteDetail.counts)}`,
        );
      }
      if (!voteDetail.hasLargeBar) failures.push("detail vote: missing large VoteBar");
      if (!voteDetail.barLabel.includes(`${expectedVoor} zetels voor`)) {
        failures.push(
          `detail vote: aria-label mismatch, got ${JSON.stringify(voteDetail.barLabel)}`,
        );
      }
      if (voteDetail.factionItems < 1) {
        failures.push("detail vote: missing faction list rows");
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
      "UI check passed: / explanation links, /actueel search, /overzicht 250-item filters, stemming filter, vote dialog, motion detail pages with site header/footer, large VoteBar and citation copy.",
    );
}

try {
  await main();
} finally {
  await server.close();
}
