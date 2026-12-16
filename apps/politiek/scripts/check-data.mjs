import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.resolve(here, "../src/data/recent-moties.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const errors = [];
const items = Array.isArray(data.items) ? data.items : [];

if (!Array.isArray(data.items)) errors.push("items is not an array");
if (items.length !== 20) errors.push(`expected 20 items, found ${items.length}`);
if (typeof data.count !== "number" || data.count < items.length) {
  errors.push(`count must be a number >= ${items.length}, found ${data.count}`);
}

for (const [index, item] of items.entries()) {
  const label = `items[${index}] (${item.nummer || "no number"})`;
  if (!item.nummer) errors.push(`${label}: missing nummer`);
  if (!item.gestartOp) errors.push(`${label}: missing gestartOp`);
  if (!item.onderwerp && !item.titel && !item.citeertitel) {
    errors.push(`${label}: missing title/onderwerp`);
  }
  if (!item.document?.DocumentNummer) {
    errors.push(`${label}: missing document.DocumentNummer`);
  }
  if (!item.url) {
    errors.push(`${label}: missing url`);
  } else {
    const expected = `https://www.tweedekamer.nl/kamerstukken/moties/detail?id=${item.nummer}&did=${item.document?.DocumentNummer || ""}`;
    if (item.url !== expected) {
      errors.push(`${label}: unexpected url ${item.url}`);
    }
  }
  if (typeof item.status !== "string" || !item.status) {
    errors.push(`${label}: missing status`);
  }
  if (typeof item.kabinetsappreciatie !== "string" || !item.kabinetsappreciatie) {
    errors.push(`${label}: missing kabinetsappreciatie`);
  }
  if (typeof item.afgedaan !== "boolean") {
    errors.push(`${label}: afgedaan must be a boolean`);
  }
  if (!item.vergaderjaar) {
    errors.push(`${label}: missing vergaderjaar`);
  }
}

if (errors.length > 0) {
  console.error("Data check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Data check passed: ${items.length} items, ${data.count} total Moties in source.`);
