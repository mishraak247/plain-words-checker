#!/usr/bin/env node
// Usage: node src/cli.mjs <file.txt> [--json] [--min-words N]
//        cat script.txt | node src/cli.mjs -
// Exit codes: 0 = SIMPLE/CLEAR, 1 = HEAVY/VERY_HEAVY, 2 = too short / error.
import { readFileSync } from "node:fs";
import { analyze, reportMarkdown } from "./core.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const mwIdx = args.indexOf("--min-words");
const minWords = mwIdx >= 0 ? Number(args[mwIdx + 1]) : undefined;
const file = args.find(a => !a.startsWith("--") && a !== String(minWords));

let text;
try {
  text = !file || file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
} catch (e) {
  console.error(`plain-words-checker: cannot read ${file || "stdin"}: ${e.message}`);
  process.exit(2);
}
const result = analyze(text, { minWords });
console.log(json ? JSON.stringify(result, null, 2) : reportMarkdown(result));
process.exit(result.score === null ? 2 : result.score >= 60 ? 0 : 1);
