# Contributing

Thanks for helping make plain language checkable in more languages.

- Run `npm test` before opening a PR; add a test for every behaviour change.
- Lexicon additions: function words only, with a note on ambiguity (to/he/me class as English).
- Penalty-weight changes must keep the example verdicts (Hinglish/Marathi SIMPLE, legalese VERY_HEAVY) or justify the change with graded samples.
- Never add a grade-level claim without a human-graded corpus behind it.
- Keep zero dependencies and offline/no-upload behaviour.
