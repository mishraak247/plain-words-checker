import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze, graphemes, wordsOf, classifyWord, reportMarkdown } from "../src/core.mjs";
import { STRINGS } from "../src/i18n.mjs";

const ex = f => readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8");

test("grapheme counting is Devanagari-correct (UAX #29)", () => {
  assert.equal(graphemes("नमस्ते").length, 3); // न म स्ते, not 6 code points
  assert.equal(graphemes("क्षत्रिय").length, 3); // क्ष त्रि य
  assert.equal(wordsOf("नमस्ते दोस्तों।").length, 2);
});

test("word classification: scripts and Roman lexicons", () => {
  assert.equal(classifyWord("मराठी"), "devanagari");
  assert.equal(classifyWord("hai"), "roman-hindi");
  assert.equal(classifyWord("aahe"), "roman-marathi");
  assert.equal(classifyWord("the"), "english");
  assert.equal(classifyWord("to"), "english"); // ambiguous: English wins, documented
  assert.equal(classifyWord("zqxjk"), "latin-unknown"); // never guessed
  assert.equal(classifyWord("2027"), "numeric");
});

test("simple Hinglish script scores SIMPLE, code-mix reported not penalised", () => {
  const r = analyze(ex("hinglish-script.txt"));
  assert.equal(r.verdict, "SIMPLE");
  assert.ok(r.score >= 90, `score ${r.score}`);
  assert.ok(r.stats.scriptShares.romanHindi > 0.2);
  assert.ok(r.stats.codeMixIndex !== null && r.stats.codeMixIndex >= 0 && r.stats.codeMixIndex <= 1);
});

test("simple Marathi notice scores SIMPLE with Devanagari share 1", () => {
  const r = analyze(ex("marathi-notice.txt"));
  assert.equal(r.verdict, "SIMPLE");
  assert.equal(r.stats.scriptShares.devanagari, 1);
  assert.equal(r.stats.codeMixIndex, 0);
});

test("heavy legal English scores VERY_HEAVY with sentence flags", () => {
  const r = analyze(ex("heavy-legal.txt"));
  assert.equal(r.verdict, "VERY_HEAVY");
  assert.ok(r.flags[0].flags.includes("LONG_SENTENCE"));
  assert.ok(r.hints.includes("SPLIT_LONG_SENTENCES"));
});

test("refuses to score short text instead of inventing a verdict", () => {
  const r = analyze("Ye video bahut accha hai dosto.");
  assert.equal(r.verdict, "TOO_SHORT_TO_SCORE");
  assert.equal(r.score, null);
  assert.match(reportMarkdown(r), /too short to score/i);
});

test("adding a long heavy sentence never raises the score", () => {
  const base = analyze(ex("hindi-script.txt"));
  const worse = analyze(ex("hindi-script.txt") + " " + ex("heavy-legal.txt"));
  assert.ok(worse.score < base.score, `${worse.score} !< ${base.score}`);
});

test("property: score and shares stay in bounds on seeded word soup", () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const vocab = ["hai", "aahe", "the", "मराठी", "हिंदी", "notwithstanding", "paisa", "video", "क्षत्रिय", "simple", "aap", "tumhi"];
  for (let i = 0; i < 300; i++) {
    const words = Array.from({ length: 40 + Math.floor(rnd() * 80) }, () => vocab[Math.floor(rnd() * vocab.length)]);
    const text = words.map((w, j) => (j % 9 === 8 ? w + "." : w)).join(" ");
    const r = analyze(text);
    assert.ok(r.score >= 0 && r.score <= 100);
    const shareSum = Object.values(r.stats.scriptShares).reduce((a, b) => a + b, 0);
    assert.ok(shareSum <= 1.01, `shares ${shareSum}`);
    if (r.stats.codeMixIndex !== null) assert.ok(r.stats.codeMixIndex >= 0 && r.stats.codeMixIndex < 1);
  }
});

test("i18n parity EN/HI/MR", () => {
  const keys = Object.keys(STRINGS.en).sort();
  for (const lang of ["hi", "mr"]) assert.deepEqual(Object.keys(STRINGS[lang]).sort(), keys);
});

test("report names penalties and honest limits", () => {
  const md = reportMarkdown(analyze(ex("heavy-legal.txt")));
  assert.match(md, /not a school grade/);
  assert.match(md, /sentenceLength/);
  assert.match(md, /Nothing was uploaded/);
});
