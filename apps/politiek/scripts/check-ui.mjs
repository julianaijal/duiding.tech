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
        h1: document.querySelector("h1")?.textContent?.trim() || "",
        searchAction: document.querySelector("form.search-form")?.getAttribute("action") || "",
        statLinks: [...document.querySelectorAll(".stat")].map((el) => el.getAttribute("href")),
        navLinks: [...document.querySelectorAll(".site-header a")].map((link) => link.getAttribute("href")),
        hasLatestSection: Boolean(document.querySelector('[aria-labelledby="latest-title"]')),
        hasDebates: document.querySelectorAll('.debates-grid a').length,
        closestHref: document.querySelector('.closest-head h2 a')?.getAttribute("href") || "",
      }));
      if (!root.title.includes("Duiding politiek")) {
        failures.push(`/ root: unexpected title ${JSON.stringify(root.title)}`);
      }
      if (!root.h1.includes("Wat besloot de Tweede Kamer?")) {
        failures.push(`/ root: unexpected h1 ${JSON.stringify(root.h1)}`);
      }
      if (root.searchAction !== "/overzicht/") {
        failures.push(`/ root: search form action ${JSON.stringify(root.searchAction)}, expected /overzicht/`);
      }
      const expectedStats = ["/overzicht/aangenomen/", "/overzicht/verworpen/", "/overzicht/zonder-stemming/"];
      for (const href of expectedStats) {
        if (!root.statLinks.includes(href)) {
          failures.push(`/ root: missing stat link ${href}`);
        }
      }
      if (!root.navLinks.includes("/overzicht/") || !root.navLinks.includes("/actueel/")) {
        failures.push(`/ root: shared Header is missing expected links ${JSON.stringify(root.navLinks)}`);
      }
      if (!root.hasLatestSection) {
        failures.push("/ root: missing Laatst ingediend section");
      }
      if (!root.hasDebates) {
        failures.push("/ root: missing debates grid");
      }
      if (!root.closestHref.startsWith("/moties/")) {
        failures.push(`/ root: krapste stemming does not link to a motion, got ${JSON.stringify(root.closestHref)}`);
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

      const snapshot = await page.evaluate(() => {
        const days = [...document.querySelectorAll(".day")];
        const first = days[0];
        return {
          title: document.querySelector("h1")?.textContent?.trim() || "",
          dayCount: days.length,
          firstDayTotal: first ? Number(first.dataset.total) : 0,
          firstDayVisible: first
            ? [...first.querySelectorAll(".day-row")].filter(
                (row) => !row.classList.contains("day-row--extra"),
              ).length
            : 0,
          firstToonShortLabel: first?.querySelector("[data-toon-for]")?.dataset.shortLabel || "",
          firstRowHref:
            first?.querySelector('.day-row:not(.day-row--extra) h3 a')?.getAttribute("href") || "",
          externalCount: document.querySelectorAll('.day-row a[rel~="noopener"]').length,
          hasOpentBij: document.body.innerText.includes("opent bij de Tweede Kamer"),
        };
      });

      if (!snapshot.title.includes("Laatst gewijzigd")) {
        failures.push(`/actueel: unexpected h1 ${JSON.stringify(snapshot.title)}`);
      }
      if (snapshot.dayCount === 0) {
        failures.push("/actueel: no day groups rendered");
      }
      if (snapshot.firstDayTotal > 4 && snapshot.firstDayVisible !== 4) {
        failures.push(
          `/actueel: first day visible ${snapshot.firstDayVisible}, expected 4 of ${snapshot.firstDayTotal}`,
        );
      }
      if (snapshot.firstDayTotal <= 4 && snapshot.firstDayVisible !== snapshot.firstDayTotal) {
        failures.push(
          `/actueel: first day (${snapshot.firstDayTotal} rows) should show all when ≤4`,
        );
      }
      if (snapshot.firstDayTotal > 4 && !snapshot.firstToonShortLabel) {
        failures.push("/actueel: first day missing Toon-alle button short label");
      }
      if (!snapshot.firstRowHref) {
        failures.push("/actueel: first visible row has no link");
      }
      if (noDetailItem && !snapshot.hasOpentBij) {
        failures.push("/actueel: 'opent bij de Tweede Kamer' label is missing for an external motion");
      }

      if (snapshot.firstDayTotal > 4) {
        await page.evaluate(() => {
          const first = document.querySelector(".day");
          first?.querySelector("[data-toon-for]")?.click();
        });
        await new Promise((resolve) => setTimeout(resolve, 60));
        const expanded = await page.evaluate(() => {
          const first = document.querySelector(".day");
          return {
            visible: first
              ? [...first.querySelectorAll(".day-row")].filter(
                  (row) => !row.classList.contains("day-row--extra"),
                ).length
              : 0,
            buttonGone: !first?.querySelector("[data-toon-for]"),
            focused: document.activeElement?.closest(".day-row")?.getAttribute("data-index") || "",
          };
        });
        if (expanded.visible !== snapshot.firstDayTotal) {
          failures.push(
            `/actueel Toon alle: visible ${expanded.visible}, expected ${snapshot.firstDayTotal}`,
          );
        }
        if (!expanded.buttonGone) {
          failures.push("/actueel Toon alle: button did not disappear after click");
        }
        if (expanded.focused !== "4") {
          failures.push(
            `/actueel Toon alle: focus moved to row ${JSON.stringify(expanded.focused)}, expected index 4`,
          );
        }
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(designPath);
    try {
      // The redesigned overzicht no longer opens a dialog: the title itself
      // is the link to /moties/<nummer>/. Keyboard reaches it through the
      // normal tab order.
      await page.evaluate(() => {
        document.querySelector('#list .motion-list__row:not([hidden]) h3 a')?.focus();
      });
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => location.pathname.startsWith("/moties/"));
      const h1 = await page.evaluate(() => document.querySelector("h1")?.innerText || "");
      const nummer = await page.evaluate(() => location.pathname.split("/")[2] || "");
      const expected = snapshot.items.find((item) => item.nummer === nummer);
      if (expected) {
        const expectedSubject = splitSubject({
          onderwerp: expected.onderwerp,
          titel: expected.titel,
          nummer: expected.nummer,
        }).subject;
        if (expectedSubject && !h1.includes(expectedSubject.slice(0, 40))) {
          failures.push(`/overzicht keyboard: unexpected detail title ${JSON.stringify(h1.slice(0, 120))}`);
        }
      } else {
        failures.push(`/overzicht keyboard: landed on unknown motion ${JSON.stringify(nummer)}`);
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(designPath);
    try {
      const readOverzicht = () =>
        page.evaluate(() => {
          const count = document.getElementById("count-status")?.textContent?.trim() || "";
          const rows = [...document.querySelectorAll("#list .motion-list__row")];
          return {
            count,
            visible: rows.filter((row) => !row.hidden && !row.classList.contains("motion-list__row--extra")).length,
            matched: rows.filter((row) => !row.hidden).length,
            emptyShown: !document.getElementById("empty").hidden,
            query: location.search,
          };
        });
      const setUitslag = (value) =>
        page.evaluate((v) => {
          const el = document.querySelector(`input[name="uitslag"][value="${v}"]`);
          el.checked = true;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }, value);
      const setSelect = (id, value) =>
        page.evaluate(
          ({ id, value }) => {
            const el = document.getElementById(id);
            el.value = value;
            el.dispatchEvent(new Event("change", { bubbles: true }));
          },
          { id, value },
        );
      const typeSearch = async (value) => {
        await setSearch(page, "#search", value);
        await new Promise((resolve) => setTimeout(resolve, 260));
      };
      const clickShowMore = () => page.click("#show-more");
      const clickClearAll = () =>
        page.evaluate(() => {
          document.querySelector("#chips .chip--clear")?.click();
        });

      const robots = await page.evaluate(
        () => document.querySelector('meta[name="robots"]')?.content || "",
      );
      if (robots !== "index,follow") {
        failures.push(`/overzicht: robots is ${JSON.stringify(robots)}, expected index,follow`);
      }

      const initial = await readOverzicht();
      if (initial.count !== `${totalItems} moties`) {
        failures.push(`/overzicht initial: count expected "${totalItems} moties", got ${JSON.stringify(initial.count)}`);
      }
      if (initial.visible !== 12) {
        failures.push(`/overzicht initial: expected 12 visible rows, got ${initial.visible}`);
      }
      if (initial.matched !== totalItems) {
        failures.push(`/overzicht initial: expected ${totalItems} matched rows, got ${initial.matched}`);
      }
      if (initial.query) {
        failures.push(`/overzicht initial: unexpected query string ${JSON.stringify(initial.query)}`);
      }

      const detailHref = await page.evaluate(() =>
        document.querySelector('#list .motion-list__row:not([hidden]) h3 a')?.getAttribute("href") || "",
      );
      if (!detailHref.startsWith("/moties/")) {
        failures.push(`/overzicht: missing motion detail link, got ${JSON.stringify(detailHref)}`);
      }

      await setUitslag("a");
      const aangenomenExpected = snapshot.items.filter((item) => {
        const bs = (item.stemmingen?.[0]?.besluitSoort || "").toLowerCase();
        return bs.includes("aangenomen");
      }).length;
      const aangenomen = await readOverzicht();
      if (aangenomen.matched !== aangenomenExpected) {
        failures.push(`/overzicht uitslag=a: matched ${aangenomen.matched}, expected ${aangenomenExpected}`);
      }
      if (aangenomen.count !== `${aangenomenExpected} van ${totalItems} moties`) {
        failures.push(`/overzicht uitslag=a: count ${JSON.stringify(aangenomen.count)}`);
      }
      const uitslagQuery = await page.evaluate(() => location.search);
      if (!uitslagQuery.includes("uitslag=a")) {
        failures.push(`/overzicht uitslag=a: URL missing uitslag param, got ${JSON.stringify(uitslagQuery)}`);
      }

      await clickShowMore();
      const afterShowMore = await readOverzicht();
      if (afterShowMore.visible <= initial.visible) {
        failures.push(`/overzicht Toon meer: visible did not grow (${initial.visible} -> ${afterShowMore.visible})`);
      }

      await clickClearAll();
      await new Promise((resolve) => setTimeout(resolve, 60));
      const cleared = await readOverzicht();
      if (cleared.count !== `${totalItems} moties`) {
        failures.push(`/overzicht Wis alles: count ${JSON.stringify(cleared.count)}`);
      }
      if (cleared.query) {
        failures.push(`/overzicht Wis alles: unexpected query ${JSON.stringify(cleared.query)}`);
      }

      await typeSearch("zzzzzzzz");
      const noMatch = await readOverzicht();
      if (noMatch.matched !== 0) {
        failures.push(`/overzicht no match: matched ${noMatch.matched}`);
      }
      if (!noMatch.emptyShown) {
        failures.push("/overzicht no match: empty state not shown");
      }
      if (noMatch.count !== `0 van ${totalItems} moties`) {
        failures.push(`/overzicht no match: count ${JSON.stringify(noMatch.count)}`);
      }

      await page.click("#clear-all-empty");
      await new Promise((resolve) => setTimeout(resolve, 60));
      const cleared2 = await readOverzicht();
      if (cleared2.count !== `${totalItems} moties`) {
        failures.push(`/overzicht clear empty: count ${JSON.stringify(cleared2.count)}`);
      }

      await typeSearch(searchNumber);
      const searched = await readOverzicht();
      if (searched.matched !== 1) {
        failures.push(`/overzicht search ${searchNumber}: expected 1 match, got ${searched.matched}`);
      }
      const searchQuery = await page.evaluate(() => location.search);
      if (!searchQuery.includes(`q=${searchNumber.toLowerCase()}`)) {
        failures.push(`/overzicht search: URL missing q param, got ${JSON.stringify(searchQuery)}`);
      }

      await typeSearch("");
      await setSelect("volgorde", "krap");
      const krapQuery = await page.evaluate(() => location.search);
      if (!krapQuery.includes("volgorde=krap")) {
        failures.push(`/overzicht volgorde=krap: URL missing param, got ${JSON.stringify(krapQuery)}`);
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

  const fractiePath = `${server.base}/fractie/${firstItem.stemmingen?.[0]?.fracties?.[0]?.naam ? firstItem.stemmingen[0].fracties[0].naam.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "d66"}/`;
  const verkiezingPath = `${server.base}/verkiezing/2025/`;

  for (const [label, url] of [
    ["detail", detailPath],
    ["fractie", fractiePath],
    ["verkiezing", verkiezingPath],
  ]) {
    const { browser, page } = await open(url);
    try {
      const marker = await page.evaluate(() => {
        const el = document.querySelector(".snapshot-marker");
        if (!el) return null;
        return {
          classes: el.className,
          text: el.textContent?.trim() || "",
        };
      });
      if (!marker) {
        failures.push(`${label}: missing .snapshot-marker element`);
      } else if (!marker.classes.includes("snapshot-marker--")) {
        failures.push(`${label}: snapshot-marker without state modifier (${marker.classes})`);
      } else if (!/Snapshot van|Deze gegevens staan stil|Snapshot-datum onbekend/.test(marker.text)) {
        failures.push(`${label}: snapshot-marker text unexpected (${JSON.stringify(marker.text)})`);
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(appPath);
    try {
      const band = await page.evaluate(() => {
        const el = document.querySelector(".snapshot-band");
        return el ? { classes: el.className, text: el.textContent?.trim() || "" } : null;
      });
      // With today's fetchedAt the band is hidden (fresh state). Only
      // assert absence here; a future test with an artificially stale
      // snapshot would assert presence instead.
      if (band) {
        failures.push(`actueel: snapshot-band unexpectedly rendered on a fresh snapshot (${band.classes})`);
      }
    } finally {
      await browser.close();
    }
  }

  {
    const { browser, page } = await open(detailPath);
    try {
      const ctx = await page.evaluate(() => {
        const el = document.querySelector(".dossier-context");
        if (!el) return null;
        const link = el.querySelector("a");
        const pill = el.querySelector(".dossier-pill");
        return {
          text: el.textContent?.trim() || "",
          href: link?.getAttribute("href") || "",
          pillClasses: pill?.className || "",
        };
      });
      if (!ctx) {
        failures.push("detail: missing .dossier-context on a motion with a dossier");
      } else if (!/^\/dossier\/[0-9a-z-]+\/$/.test(ctx.href)) {
        failures.push(`detail: dossier-context link shape unexpected (${ctx.href})`);
      } else if (!ctx.pillClasses.includes("dossier-pill--")) {
        failures.push(`detail: dossier-context pill without state modifier (${ctx.pillClasses})`);
      } else if (!ctx.text.includes("Hoort bij") || !ctx.text.includes("Dossier ")) {
        failures.push(`detail: dossier-context copy unexpected (${JSON.stringify(ctx.text.slice(0, 120))})`);
      }
    } finally {
      await browser.close();
    }
  }

  {
    // Dossier canonical page: pick the dossier the sample motion belongs to
    // and verify it builds and lists its motions, including the sample.
    const dossier = firstItem.dossier;
    if (dossier && dossier.nummer) {
      const toev = (dossier.toevoeging || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
      const slug = toev ? `${dossier.nummer}-${toev}` : String(dossier.nummer);
      const dossierPath = `${server.base}/dossier/${slug}/`;
      const { browser, page } = await open(dossierPath);
      try {
        const hit = await page.evaluate((nummer) => {
          const h1 = document.querySelector("h1")?.textContent?.trim() || "";
          const rows = Array.from(document.querySelectorAll(".motion-row a")).map((a) =>
            a.getAttribute("href"),
          );
          const marker = document.querySelector(".snapshot-marker");
          return {
            h1,
            hasSample: rows.includes(`/moties/${nummer}/`),
            rowCount: rows.length,
            hasMarker: Boolean(marker),
          };
        }, firstItem.nummer);
        if (!hit.h1) failures.push("dossier: missing h1");
        if (!hit.hasSample) {
          failures.push(
            `dossier ${slug}: sample motion ${firstItem.nummer} not listed (rows=${hit.rowCount})`,
          );
        }
        if (!hit.hasMarker) failures.push(`dossier ${slug}: missing SnapshotMarker in bron block`);
      } finally {
        await browser.close();
      }
    }
  }

  if (failures.length > 0) {
    console.error("UI check failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }

  console.log(
      "UI check passed: / home hero + stat grid + Krapste + debates, /actueel day groups with Toon alle, /overzicht filters + sort + Toon meer with URL state, motion detail pages with site header/footer, large VoteBar and citation copy, SnapshotMarker on motion/fractie/verkiezing (fresh state), /actueel band absent on a fresh snapshot, DossierContext on motion detail + /dossier/<slug>/ page lists sample motion with SnapshotMarker.",
    );
}

try {
  await main();
} finally {
  await server.close();
}
