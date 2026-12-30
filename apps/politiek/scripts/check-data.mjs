import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);
const dataPath = path.resolve(
  args.data || path.join(here, "../src/data/recent-moties.json"),
);
const manifestPath = path.resolve(
  args.manifest || path.join(here, "../src/data/recent-moties.manifest.json"),
);
const orderField = args["order-field"] || "gestartOp";
const checksumTarget = args["checksum-target"] || "src/data/recent-moties.json";
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
// Expected size defaults to the manifest's itemCount so the check stays green
// whenever the snapshot window grows; corruption of either file is still
// caught by the data-vs-manifest cross-checks below.
const expectedItems = Number(args["expected-items"] || manifest.itemCount);
// Floor on the snapshot window. Defaults to the manifest's itemCount so the
// script is snapshot-agnostic (the recent-changes 250-item snapshot and the
// full 3000-item snapshot both work with the same check). Callers that want
// a stealth-revert tripwire on top of the manifest declaration pass a
// higher explicit --min-items; the full snapshot does so from package.json
// to catch the PR #130-style case where both the data and the manifest get
// shrunk together. See docs/roadmap.md §"Scaling /moties/<nummer>/".
const minItems = args["min-items"] !== undefined
  ? Number(args["min-items"])
  : Number(manifest.itemCount);

const errors = [];
const items = Array.isArray(data.items) ? data.items : [];

if (!Array.isArray(data.items)) errors.push("items is not an array");
if (items.length !== expectedItems) {
  errors.push(`expected ${expectedItems} items, found ${items.length}`);
}
if (items.length < minItems) {
  errors.push(
    `snapshot shrank below floor: ${items.length} items < ${minItems} (roadmap §"Scaling /moties/<nummer>/"); if this is intentional, lower --min-items and update the roadmap`,
  );
}
if (typeof data.count !== "number" || data.count < items.length) {
  errors.push(`count must be a number >= ${items.length}, found ${data.count}`);
}

for (const [index, item] of items.entries()) {
  const label = `items[${index}] (${item.nummer || "no number"})`;
  if (!item.nummer) errors.push(`${label}: missing nummer`);
  if (!item[orderField]) errors.push(`${label}: missing ${orderField}`);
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
      if (typeof stemming.besluitSoort !== "string" || !/^Stemmen/i.test(stemming.besluitSoort)) {
        errors.push(`${stemLabel}: besluitSoort must be a vote decision`);
      }
      if (!Array.isArray(stemming.fracties) || stemming.fracties.length === 0) {
        errors.push(`${stemLabel}: fracties must be a non-empty array`);
        return;
      }
      const hasMeerdere = stemming.fracties.some((fractie) => fractie.stem === "Meerdere");
      const isRollCall = stemming.stemmingSoort === "Hoofdelijk";
      // A roll call collapses to one fractie row per fractie, like a hand
      // vote, with the member-level split in fractie.verdeling. A hand vote
      // without any 'Meerdere' is also one row per fractie. In both cases
      // the fractie row count is unrelated to the member total.
      if (!hasMeerdere && !isRollCall && stemming.total !== stemming.fracties.length) {
        errors.push(`${stemLabel}: total must equal the number of vote rows`);
      }
      if (!Number.isInteger(stemming.total) || stemming.total < 1) {
        errors.push(`${stemLabel}: total must be a positive integer`);
      }
      const parts = [stemming.voor, stemming.tegen, stemming.nietDeelgenomen, stemming.overig];
      if (parts.some((part) => !Number.isInteger(part) || part < 0)) {
        errors.push(`${stemLabel}: counts must be non-negative integers`);
      }
      if (stemming.total !== parts.reduce((sum, part) => sum + part, 0)) {
        errors.push(`${stemLabel}: total does not match the vote counts`);
      }
      if (stemming.fracties.length < 13) {
        errors.push(`${stemLabel}: expected at least 13 factions, found ${stemming.fracties.length}`);
      }

      const seen = new Set();
      const zetelSum = stemming.fracties.reduce((sum, fractie) => {
        if (typeof fractie.naam !== "string" || !fractie.naam) {
          errors.push(`${stemLabel}: every fractie needs a naam`);
        }
        if (!Number.isInteger(fractie.zetels) || fractie.zetels < 1) {
          errors.push(`${stemLabel}: fractie zetels must be a positive integer`);
        }
        if (!["Voor", "Tegen", "Niet deelgenomen", "Overig", "Meerdere"].includes(fractie.stem)) {
          errors.push(`${stemLabel}: unexpected fractie.stem ${JSON.stringify(fractie.stem)}`);
        }
        if (typeof fractie.vergissing !== "boolean") {
          errors.push(`${stemLabel}: fractie.vergissing must be a boolean`);
        }
        if (typeof fractie.id !== "string" || !fractie.id) {
          errors.push(`${stemLabel}: every fractie needs an id`);
        } else if (seen.has(fractie.id)) {
          errors.push(`${stemLabel}: duplicate fractie id ${fractie.id}`);
        } else {
          seen.add(fractie.id);
        }

        if (isRollCall) {
          const v = fractie.verdeling;
          if (!v || typeof v !== "object") {
            errors.push(`${stemLabel}: fractie ${fractie.id} needs a verdeling on a Hoofdelijk vote`);
          } else {
            const members = ["voor", "tegen", "nietDeelgenomen", "overig"];
            if (members.some((key) => !Number.isInteger(v[key]) || v[key] < 0)) {
              errors.push(`${stemLabel}: fractie ${fractie.id} verdeling must be non-negative integers`);
            }
            const verdelingSum = members.reduce((n, key) => n + (v[key] || 0), 0);
            if (verdelingSum !== fractie.zetels) {
              errors.push(`${stemLabel}: fractie ${fractie.id} verdeling sums to ${verdelingSum}, expected ${fractie.zetels}`);
            }
          }
        } else if (fractie.verdeling !== null && fractie.verdeling !== undefined) {
          errors.push(`${stemLabel}: fractie ${fractie.id} verdeling must be null outside a Hoofdelijk vote`);
        }
        return sum + fractie.zetels;
      }, 0);

      if (zetelSum !== 150) {
        errors.push(`${stemLabel}: fractie zetels sum to ${zetelSum}, expected 150`);
      }
      const seatParts = [
        stemming.zetelsVoor,
        stemming.zetelsTegen,
        stemming.zetelsNietDeelgenomen,
        stemming.zetelsOverig
      ];
      if (seatParts.some((part) => !Number.isInteger(part) || part < 0)) {
        errors.push(`${stemLabel}: seat counts must be non-negative integers`);
      }
      // Seat totals must always add up, 'Meerdere' and Hoofdelijk included.
      // For a roll call the fix lands the split-faction seats via verdeling;
      // for a hand vote without 'Meerdere' this is the simple sum.
      if (seatParts.reduce((sum, part) => sum + part, 0) !== zetelSum) {
        errors.push(`${stemLabel}: seat counts do not match the fractie zetels`);
      }

      if (isRollCall) {
        // Member tallies are the sum of per-faction verdeling.
        const verdelingTotals = stemming.fracties.reduce(
          (acc, fractie) => {
            const v = fractie.verdeling || {};
            acc.voor += v.voor || 0;
            acc.tegen += v.tegen || 0;
            acc.nietDeelgenomen += v.nietDeelgenomen || 0;
            acc.overig += v.overig || 0;
            return acc;
          },
          { voor: 0, tegen: 0, nietDeelgenomen: 0, overig: 0 },
        );
        if (
          verdelingTotals.voor !== stemming.voor ||
          verdelingTotals.tegen !== stemming.tegen ||
          verdelingTotals.nietDeelgenomen !== stemming.nietDeelgenomen ||
          verdelingTotals.overig !== stemming.overig
        ) {
          errors.push(`${stemLabel}: Hoofdelijk counts do not match the verdeling totals`);
        }
      } else if (!hasMeerdere) {
        const stemCounts = stemming.fracties.reduce(
          (counts, fractie) => {
            counts[fractie.stem] = (counts[fractie.stem] || 0) + 1;
            return counts;
          },
          { Voor: 0, Tegen: 0, "Niet deelgenomen": 0, Overig: 0 },
        );
        if (stemCounts.Voor !== stemming.voor || stemCounts.Tegen !== stemming.tegen || stemCounts["Niet deelgenomen"] !== stemming.nietDeelgenomen) {
          errors.push(`${stemLabel}: counts do not match the fractie stems`);
        }
      }
    });
  }
  if (!item.vergaderjaar) {
    errors.push(`${label}: missing vergaderjaar`);
  }
}

const withDecisions = items.filter((item) => (item.stemmingen || []).length > 0).length;

const decisionCount = items.reduce((sum, item) => sum + item.stemmingen.length, 0);
const fractieRowCount = items.reduce(
  (sum, item) =>
    sum + item.stemmingen.reduce((rows, decision) => rows + decision.fracties.length, 0),
  0,
);

if (manifest.version !== 1) {
  errors.push(`manifest version must be 1, found ${manifest.version}`);
}
if (manifest.itemCount !== items.length) {
  errors.push(`manifest itemCount ${manifest.itemCount} != ${items.length}`);
}
if (manifest.decisionCount !== decisionCount) {
  errors.push(`manifest decisionCount ${manifest.decisionCount} != ${decisionCount}`);
}
if (manifest.fractieRowCount !== fractieRowCount) {
  errors.push(`manifest fractieRowCount ${manifest.fractieRowCount} != ${fractieRowCount}`);
}
if (manifest.sourceCount !== data.count) {
  errors.push(`manifest sourceCount ${manifest.sourceCount} != ${data.count}`);
}
if (manifest.fetchedAt !== data.fetchedAt) {
  errors.push("manifest fetchedAt does not match snapshot fetchedAt");
}
if (manifest.checksumTarget !== checksumTarget) {
  errors.push(`manifest checksumTarget is not ${checksumTarget}`);
}
const json = fs.readFileSync(dataPath, "utf8");
const checksum = crypto.createHash("sha256").update(json).digest("hex");
if (manifest.checksum !== checksum) {
  errors.push(`manifest checksum ${manifest.checksum} != snapshot checksum ${checksum}`);
}

if (errors.length > 0) {
  console.error("Data check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Data check passed: ${items.length} items, ${data.count} total Moties in source.`);
console.log(`With direct decisions: ${withDecisions}; without: ${items.length - withDecisions}.`);
console.log(`Manifest checksum (sha256): ${manifest.checksum}`);
