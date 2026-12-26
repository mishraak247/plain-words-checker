# Plain Words Checker

**Plain-language checker for Hindi, Marathi, Hinglish and English text — Devanagari-aware, code-mix aware, offline, EN/HI/MR. Too short? No fake score.**

[![CI](https://github.com/mishraak247/plain-words-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/mishraak247/plain-words-checker/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Version](https://img.shields.io/badge/version-0.1.0-blue)

![Plain Words Checker](docs/social-preview.svg)

**Live demo:** https://mishraak247.github.io/plain-words-checker/ · **Status:** v0.1.0, working heuristic — not a validated grade level, not legal advice.

## Why now

Two audiences must write simply, and neither has a checker for the language they actually write in:

- **Creators and small businesses** script in Hinglish/Minglish and Marathi every day. English readability formulas (Flesch and friends) are blind to Devanagari: matras, conjunct consonants (क्ष, त्र, ज्ञ), and Roman-script code-mixing.
- **Every Indian business collecting personal data** must, from **13 May 2027**, give a consent notice in "clear and plain language", understandable on its own, with the option to read it in English or any Eighth Schedule language (DPDP Act 2023 ss. 5–6; DPDP Rules 2025, Rule 3). Hindi and Marathi notices will need plain-language checking, not just translation.

Existing work stops short: the `hindi-readability` Python package covers Devanagari Hindi only and lists **Marathi extension and Hinglish (code-mixed) readability as still open**. Generic web readability tools apply English formulas to Devanagari text and print a grade anyway.

## What it does

Paste a script, caption, notice or post (30+ words) and get:

- A **SIMPLE / CLEAR / HEAVY / VERY_HEAVY** stamp with a 0–100 heuristic ease score — every penalty printed, so you know what to fix first.
- **Script mix**: Devanagari vs Roman Hindi vs Roman Marathi vs English shares, plus a **Code-Mixing Index**. Mixing is reported, never penalised — Hinglish is how the audience talks.
- **Devanagari features** English formulas cannot see: grapheme-correct word length (नमस्ते = 3 graphemes, not 6 code points), conjunct density, matra density.
- **Flagged sentences** (long, long-word-heavy, conjunct-heavy) with fix hints, and speaking-time estimate for scripts.
- **Refusal to fake it**: under 30 words it returns `TOO_SHORT_TO_SCORE` with statistics only. No school-grade claim anywhere — no corpus-validated grade formula exists yet for Marathi or Hinglish, so we do not print one.

## Quickstart

```bash
node src/cli.mjs examples/hinglish-script.txt     # SIMPLE 99/100, exit 0
node src/cli.mjs examples/marathi-notice.txt      # SIMPLE, exit 0
node src/cli.mjs examples/heavy-legal.txt         # VERY_HEAVY, exit 1
cat script.txt | node src/cli.mjs - --json
npm test
```

Or open the live demo / `index.html` and paste text in English, हिन्दी or मराठी UI. Everything runs locally; nothing is uploaded, stored, or sent anywhere.

Exit codes: `0` SIMPLE/CLEAR · `1` HEAVY/VERY_HEAVY · `2` too short or unreadable input — usable as a CI gate for notice/script text in a repo.

## How it works

- `src/core.mjs` — pure functions, zero dependencies: `analyze()`, `reportMarkdown()`, grapheme counting via `Intl.Segmenter` (UAX #29), curated Roman Hindi/Marathi/English function-word lexicons (content words stay "unknown" — never guessed), transparent capped penalty model.
- `src/cli.mjs` — file/stdin, `--json`, `--min-words N`.
- `src/i18n.mjs` — EN/HI/MR UI strings, parity-tested.
- Tests: grapheme known values, classification, sample verdicts, refusal, monotonicity (adding heavy text never raises the score), 300-case seeded property test, i18n parity. 10/10.

## Honest limits

- Heuristic, not validated: penalty weights are documented judgement, calibrated so everyday Hindi/Marathi/Hinglish samples score SIMPLE and legalese scores VERY_HEAVY. Human-graded corpus validation is roadmap issue #1.
- Roman lexicons are small function-word lists; most Latin content words report as unknown, so script shares are a floor, not a census. Ambiguous words (to/he/me) classify as English.
- Sentence splitting is punctuation-based; abbreviations can split early.
- A SIMPLE stamp does not make a DPDP notice compliant — contents, itemisation and withdrawal paths are separate legal requirements.

## Sources

- DPDP Act 2023, ss. 5–6; DPDP Rules 2025 (G.S.R. 846(E)), Rule 3 — plain-language notice, Eighth Schedule language option, in force 13 May 2027.
- `hindi-readability` (PyPI) and HRS paper (2026) — Devanagari features matter; Marathi and Hinglish listed as open problems. We implement our own heuristic; no code or formula copied.
- Gambäck & Das, code-mixing metrics — Code-Mixing Index definition.
- Unicode UAX #29 — grapheme cluster segmentation.

## Roadmap

See issues: human-graded validation corpus, larger Roman lexicons with spelling variants, Bengali/Gujarati Devanagari-family support, notice-mode checklist pairing.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md). MIT licensed — see [LICENSE](LICENSE).
