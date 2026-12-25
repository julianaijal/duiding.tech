#!/usr/bin/env node
// Fetch the PDF for every motion in src/data/recent-moties.json via the
// OData Document(<id>)/resource endpoint, extract its text with pdfjs-dist,
// and write the results to src/data/motion-documents.json keyed by motion
// nummer. Pagefind then indexes that text on the motion detail page via a
// data-pagefind-body block.
//
// Idempotent: if a motion's PDF already has extracted text in the output
// file AND the document Id matches, it is reused and not re-fetched. Pass
// --force to re-extract everything.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const dataPath = path.join(appRoot, "src/data/recent-moties.json");
const outputPath = path.join(appRoot, "src/data/motion-documents.json");

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v = "true"] = arg.replace(/^--/, "").split("=");
    return [k, v];
  }),
);
const force = args.force === "true";
const concurrency = Number(args.concurrency || 4);
const requestDelayMs = Number(args["delay-ms"] || 200);

const dataURL = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Document";

// pdfjs-dist ships both a "legacy" build for Node and a modern browser build;
// we need the Node one, which skips worker + canvas assumptions.
const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function fetchPdfBytes(documentId) {
  const url = `${dataURL}(${documentId})/resource`;
  const res = await fetch(url, {
    headers: { Accept: "application/pdf" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

async function extractText(bytes) {
  const doc = await getDocument({ data: bytes, verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const line = content.items.map((item) => item.str).join(" ");
    pages.push(line);
  }
  return pages.join("\n\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function processOne(item, cache) {
  const doc = item.document || {};
  const docId = doc.Id;
  const docNummer = doc.DocumentNummer || null;
  if (!docId) return { nummer: item.nummer, skipped: "no document id" };
  const prev = cache[item.nummer];
  if (!force && prev && prev.documentId === docId && prev.text) {
    return { nummer: item.nummer, cached: true };
  }
  try {
    const bytes = await fetchPdfBytes(docId);
    const text = await extractText(bytes);
    if (!text) {
      return {
        nummer: item.nummer,
        error: "pdf has no extractable text (scanned? OCR not yet in pipeline)",
        write: {
          documentId: docId,
          documentNummer: docNummer,
          contentLength: doc.ContentLength || null,
          extractedAt: new Date().toISOString(),
          text: "",
          needsOcr: true,
        },
      };
    }
    return {
      nummer: item.nummer,
      bytes: bytes.length,
      chars: text.length,
      write: {
        documentId: docId,
        documentNummer: docNummer,
        contentLength: doc.ContentLength || null,
        extractedAt: new Date().toISOString(),
        text,
      },
    };
  } catch (error) {
    return { nummer: item.nummer, error: String(error.message || error) };
  }
}

async function main() {
  const data = readJson(dataPath);
  const cache = fs.existsSync(outputPath) ? readJson(outputPath) : {};
  const next = { ...cache };
  const items = data.items;
  console.log(`Found ${items.length} motions; cache has ${Object.keys(cache).length} entries`);

  let done = 0;
  let cached = 0;
  let extracted = 0;
  let errors = 0;
  let ocrNeeded = 0;

  const workers = Array.from({ length: concurrency }, async (_, workerIndex) => {
    for (let i = workerIndex; i < items.length; i += concurrency) {
      const item = items[i];
      const result = await processOne(item, cache);
      if (result.write) {
        next[item.nummer] = result.write;
        if (result.write.needsOcr) ocrNeeded += 1;
        else extracted += 1;
      }
      if (result.cached) cached += 1;
      if (result.error) {
        errors += 1;
        console.warn(`  [${item.nummer}] ${result.error}`);
      }
      done += 1;
      if (done % 25 === 0) {
        console.log(`  ... ${done}/${items.length} (cached ${cached}, extracted ${extracted}, ocr-needed ${ocrNeeded}, errors ${errors})`);
      }
      if (!result.cached) await sleep(requestDelayMs);
    }
  });

  await Promise.all(workers);
  writeJson(outputPath, next);
  console.log(`Wrote ${outputPath}`);
  console.log(`cached=${cached} extracted=${extracted} ocr-needed=${ocrNeeded} errors=${errors}`);
  if (errors > items.length / 10) {
    console.error("More than 10% errors; exiting non-zero");
    process.exit(1);
  }
}

await main();
