const target = new URL(
  process.env.SYNCFEED_URL || "https://gegevensmagazijn.tweedekamer.nl/SyncFeed/2.0/Feed",
);

if (process.env.SKIPTOKEN) {
  target.searchParams.set("skiptoken", process.env.SKIPTOKEN);
}

const response = await fetch(target, {
  headers: { accept: "application/xml" },
});

if (!response.ok) {
  console.error(`GET ${target} failed: ${response.status} ${response.statusText}`);
  process.exit(1);
}

const xml = await response.text();
const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((match) => {
  const block = match[1];
  const text = (tag) => block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? "";
  return {
    id: text("id"),
    updated: text("updated"),
    category: text("category"),
  };
});

const rootEnd = xml.indexOf("<entry>");
const rootXml = rootEnd === -1 ? xml : xml.slice(0, rootEnd);
const rootLinks = [...rootXml.matchAll(/<link\b([^>]*)>/g)].map((match) => {
  const attrs = match[1];
  const get = (name) => attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
  return { rel: get("rel"), href: get("href") };
});
const enclosures = [...xml.matchAll(/<link\b[^>]*\brel="enclosure"/g)].length;

const now = Date.now();
const latest = entries
  .map((entry) => Number.isNaN(Date.parse(entry.updated))
    ? Number.NEGATIVE_INFINITY
    : Date.parse(entry.updated))
  .reduce((max, value) => Math.max(max, value), Number.NEGATIVE_INFINITY);

const feedLinks = rootLinks.filter((link) => link.href.includes("/Feed"));

console.log(`Feed: ${target}`);
console.log(`Entries: ${entries.length}`);
console.log(`Enclosures in this page: ${enclosures}`);
if (entries[0]) console.log(`First updated: ${entries[0].updated}`);
if (entries.at(-1)) console.log(`Last updated: ${entries.at(-1).updated}`);
if (Number.isFinite(latest)) {
  const ageHours = (now - latest) / 3_600_000;
  console.log(`Latest age: ${ageHours.toFixed(1)} hours`);
}
console.log("Feed links:");
for (const link of feedLinks) {
  console.log(`  rel=${link.rel || "(none)"} href=${link.href}`);
}