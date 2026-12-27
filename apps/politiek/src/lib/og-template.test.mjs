import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeXml, wrapLines, buildOgSvg } from "./og-template.mjs";

test("escapeXml escapes the five XML entities", () => {
  assert.equal(escapeXml(`a&b<c>d"e'f`), "a&amp;b&lt;c&gt;d&quot;e&apos;f");
});

test("escapeXml coerces nullish to empty string", () => {
  assert.equal(escapeXml(null), "");
  assert.equal(escapeXml(undefined), "");
});

test("wrapLines wraps on spaces up to maxChars", () => {
  const out = wrapLines("one two three four five", 10, 10);
  assert.deepEqual(out, ["one two", "three four", "five"]);
});

test("wrapLines truncates with ellipsis when maxLines reached", () => {
  const out = wrapLines("one two three four five six seven", 8, 2);
  assert.equal(out.length, 2);
  assert.match(out[1], /…$/);
});

test("wrapLines hard-cuts oversized words", () => {
  const out = wrapLines("xxxxxxxxxxxxxxxxxxxxxxxxxxxx end", 10, 2);
  assert.equal(out[0].length, 10);
});

test("buildOgSvg returns a valid 1200×630 SVG with escaped values", () => {
  const svg = buildOgSvg({
    eyebrow: "Dossier 35471",
    title: 'Regels inzake "ambulancezorg"',
    footerLabel: "Aangenomen",
    footerSub: "2 moties in snapshot",
    accentColor: "#0E1B2A",
  });
  assert.match(svg, /width="1200"/);
  assert.match(svg, /height="630"/);
  assert.match(svg, /Dossier 35471/);
  assert.match(svg, /&quot;ambulancezorg&quot;/);
  assert.match(svg, /Aangenomen/);
  assert.match(svg, /2 moties in snapshot/);
});

test("buildOgSvg omits footerSub <text> element when empty", () => {
  const svg = buildOgSvg({ eyebrow: "E", title: "T", footerLabel: "L" });
  const hits = svg.match(/<text /g) || [];
  assert.equal(hits.length, 4);
});

test("buildOgSvg returns deterministic string for identical input", () => {
  const a = buildOgSvg({ eyebrow: "E", title: "Longer title here", footerLabel: "L" });
  const b = buildOgSvg({ eyebrow: "E", title: "Longer title here", footerLabel: "L" });
  assert.equal(a, b);
});
