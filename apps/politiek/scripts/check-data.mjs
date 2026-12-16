import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.resolve(here, "../src/data/recent-moties.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const errors = [];
const items = Array.isArray(data.items) ? data.items : [];

if (!Array.isArray(data.items)) errors.push("items is not an array");
const EXPECTED_ITEMS = 250;
if (items.length !== EXPECTED_ITEMS) {
  errors.push(`expected ${EXPECTED_ITEMS} items, found ${items.length}`);
}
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
  if (!Array.isArray(item.stemmingen)) {
    errors.push(`${label}: stemmingen must be an array`);
  } else {
    item.stemmingen.forEach((stemming, index) => {
      const stemLabel = `${label}.stemmingen[${index}]`;
      if (typeof stemming.agendapunt !== "string") {
        errors.push(`${stemLabel}: agendapunt must be a string`);
      }
      if (!/^Stemmen/i.test(stemming.besluitSoort || "")) {
        errors.push(`${stemLabel}: besluitSoort must be a vote decision`);
      }
      const parts = [stemming.voor, stemming.tegen, stemming.nietDeelgenomen, stemming.overig];
      if (parts.some((part) => !Number.isInteger(part) || part < 0)) {
        errors.push(`${stemLabel}: counts must be non-negative integers`);
      }
      if (stemming.total !== parts.reduce((sum, part) => sum + part, 0)) {
        errors.push(`${stemLabel}: total does not match the vote counts`);
      }
    });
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
