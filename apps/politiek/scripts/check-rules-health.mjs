#!/usr/bin/env node
// Enforces word-count caps on the human-owned policy files, defined in
// apps/politiek/src/data/rules-budget.json.
//
// Rationale: AGENTS.md declares "a new rule needs space, so remove an old
// one". Without a hard check, rules pile up and the quarterly review
// never happens. This script makes the maintenance invariant executable:
// if a policy file grows past its cap, CI fails and the PR author must
// either remove an old rule or lift the cap in the same PR (which is
// a conscious editorial decision, not an accident).
//
// Word count is the metric. It is a crude proxy for "rule complexity",
// but it is deterministic and blockable. It catches the most common drift
// mode: adding a well-intentioned bullet that nobody later removes.
//
// Exit codes:
//   0 — all files within cap
//   1 — one or more files over cap

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(appRoot, "..", "..");
const budgetPath = path.join(appRoot, "src/data/rules-budget.json");

const { limits } = JSON.parse(fs.readFileSync(budgetPath, "utf8"));

const countWords = (text) =>
  text.replace(/```[\s\S]*?```/g, "").trim().split(/\s+/).filter(Boolean).length;

const results = [];

for (const [relPath, budget] of Object.entries(limits)) {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) {
    results.push({ relPath, status: "MISSING", words: 0, limit: budget.words });
    continue;
  }
  const words = countWords(fs.readFileSync(full, "utf8"));
  results.push({
    relPath,
    status: words > budget.words ? "OVER" : "ok",
    words,
    limit: budget.words,
  });
}

for (const r of results) {
  const tag = r.status === "ok" ? "[ok]" : `[${r.status}]`;
  console.log(`${tag} ${r.relPath}: ${r.words} words (limit ${r.limit})`);
}

const problems = results.filter((r) => r.status !== "ok");
if (problems.length) {
  console.error("");
  console.error("Policy file(s) over cap. Either remove an old rule in the same PR, or");
  console.error("lift the cap in apps/politiek/src/data/rules-budget.json with a reason.");
  process.exit(1);
}

console.log(`Rules health OK: ${results.length} policy files within cap.`);
