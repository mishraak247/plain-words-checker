// Plain Words Checker — plain-language heuristic for Hindi, Marathi,
// Hinglish/Minglish (Roman code-mixed) and English text.
// Zero dependencies. Runs in Node and the browser. Nothing is uploaded.
//
// Honest limits: this is a transparent heuristic, NOT a validated grade
// level. No corpus-validated readability formula exists yet for Marathi or
// for Hinglish/Minglish code-mixed text, so we refuse to print a grade.
// Under `minWords` words we refuse to score at all ("TOO SHORT TO SCORE"):
// a two-line caption cannot carry a readability verdict.

const VIRAMA = "्"; // U+094D
const MATRAS = new Set([..."ािीुूृेैोौॅॉँंः"]); // dependent signs
const DEV = /[ऀ-ॿ]/;
const LATIN = /[A-Za-z]/;
const DIGIT = /^[0-9०-९]+$/;

// Small curated function-word lexicons for Roman-script classification.
// Content words stay "unknown" on purpose: guessing language from content
// words would invent certainty we do not have.
export const ROMAN_HINDI = new Set(("hai hain nahi nahin kya aur mera meri mere aap tum hum ye yeh woh wo bhi ke ki ka ko se me mein par lekin agar jab tab phir abhi bahut accha achha theek thik karo karna chahiye wala wali liye bina saath baad pehle aaj kal log baat kaam paisa ghar dost bhai doston video dekho suno samjho batao").split(" "));
export const ROMAN_MARATHI = new Set(("aahe ahet nahi kay ani maza majha majhi tumhi amhi he te ti to pan suddha sathi madhe varun nantar aadhi aaj udya khup changla changli barobar kara karaycha pahije wala wali shivay sobat lok gosht kaam paise ghar mitra bhau video bagha aika samja sanga").split(" "));
export const ENGLISH = new Set(("the a an and or but if when then than so because you your we our they their this that these those is are was were be been have has had will would can could should do does did not no yes with without for from into about after before over under more most other some any each every please note use using used click tap open close read write to of in on at by as it its he she me him her us them my mine ours yours").split(" "));

export function graphemes(str) {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(str)].map(s => s.segment);
  }
  return [...str];
}

export function wordsOf(text) {
  return text.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}]+)?/gu) || [];
}

export function sentencesOf(text) {
  return text.split(/[.!?।॥\n]+/).map(s => s.trim()).filter(s => wordsOf(s).length > 0);
}

export function classifyWord(word) {
  if (DIGIT.test(word)) return "numeric";
  const dev = DEV.test(word), lat = LATIN.test(word);
  if (dev && lat) return "mixed-script";
  if (dev) return "devanagari";
  if (lat) {
    const w = word.toLowerCase();
    if (ENGLISH.has(w)) return "english";
    if (ROMAN_MARATHI.has(w) && !ROMAN_HINDI.has(w)) return "roman-marathi";
    if (ROMAN_HINDI.has(w) && !ROMAN_MARATHI.has(w)) return "roman-hindi";
    if (ROMAN_HINDI.has(w) && ROMAN_MARATHI.has(w)) return "roman-indic";
    return "latin-unknown";
  }
  return "other";
}

const countChar = (s, ch) => [...s].filter(c => c === ch).length;
const isLongWord = w => graphemes(w).length >= 8;

export function analyze(text, opts = {}) {
  const minWords = opts.minWords ?? 30;
  const words = wordsOf(text);
  const sentences = sentencesOf(text);
  const classes = words.map(classifyWord);
  const n = words.length;

  const share = c => n ? classes.filter(x => x === c).length / n : 0;
  const devWords = words.filter((_, i) => classes[i] === "devanagari");
  const conjuncts = devWords.reduce((a, w) => a + countChar(w, VIRAMA), 0);
  const matras = devWords.reduce((a, w) => a + [...w].filter(c => MATRAS.has(c)).length, 0);

  // Code-Mixing Index (Gamback & Das style): 1 - share of the largest
  // language group among classifiable words. Unknown Latin words are
  // excluded rather than guessed. Mixing is reported, never penalised:
  // Hinglish is how the audience actually talks.
  const groups = {
    devanagari: classes.filter(c => c === "devanagari").length,
    romanIndic: classes.filter(c => c.startsWith("roman-")).length,
    english: classes.filter(c => c === "english").length,
  };
  const classified = groups.devanagari + groups.romanIndic + groups.english;
  const codeMixIndex = classified ? 1 - Math.max(...Object.values(groups)) / classified : null;

  const sentWords = sentences.map(s => wordsOf(s));
  const avgWordsPerSentence = sentences.length ? n / sentences.length : 0;
  const longSentenceShare = sentences.length
    ? sentWords.filter(w => w.length > 20).length / sentences.length : 0;
  const avgGraphemesPerWord = n ? words.reduce((a, w) => a + graphemes(w).length, 0) / n : 0;
  const longWordShare = n ? words.filter(isLongWord).length / n : 0;
  const conjunctPerDevWord = devWords.length ? conjuncts / devWords.length : 0;
  const matraPerDevWord = devWords.length ? matras / devWords.length : 0;

  // Script switches inside a sentence (Devanagari <-> Latin), averaged.
  let switches = 0;
  for (const ws of sentWords) {
    let prev = null;
    for (const w of ws) {
      const c = classifyWord(w);
      const script = c === "devanagari" ? "dev" : c === "numeric" || c === "other" ? prev : "lat";
      if (prev && script && script !== prev) switches++;
      if (script) prev = script;
    }
  }
  const avgSwitchesPerSentence = sentences.length ? switches / sentences.length : 0;

  const flags = [];
  sentWords.forEach((ws, i) => {
    const f = [];
    if (ws.length > 20) f.push("LONG_SENTENCE");
    if (ws.filter(isLongWord).length >= 3) f.push("LONG_WORDS");
    if (ws.reduce((a, w) => a + countChar(w, VIRAMA), 0) >= 6) f.push("CONJUNCT_HEAVY");
    if (f.length) flags.push({ sentence: i + 1, words: ws.length, flags: f, text: sentences[i].slice(0, 120) });
  });

  const stats = {
    words: n, sentences: sentences.length,
    avgWordsPerSentence: round2(avgWordsPerSentence),
    longSentenceShare: round2(longSentenceShare),
    avgGraphemesPerWord: round2(avgGraphemesPerWord),
    longWordShare: round2(longWordShare),
    conjunctPerDevWord: round2(conjunctPerDevWord),
    matraPerDevWord: round2(matraPerDevWord),
    scriptShares: {
      devanagari: round3(share("devanagari")),
      romanHindi: round3(share("roman-hindi") + share("roman-indic")),
      romanMarathi: round3(share("roman-marathi")),
      english: round3(share("english")),
      latinUnknown: round3(share("latin-unknown")),
    },
    codeMixIndex: codeMixIndex === null ? null : round2(codeMixIndex),
    avgSwitchesPerSentence: round2(avgSwitchesPerSentence),
    speakingMinutes: round2(n / 140),
  };

  if (n < minWords) {
    return { verdict: "TOO_SHORT_TO_SCORE", score: null, minWords, stats, flags, hints: ["ADD_MORE_TEXT"] };
  }

  // Transparent penalty model. Every term is capped and printed in the
  // report, so a writer can see exactly what to fix first.
  const penalties = {
    sentenceLength: Math.min(30, Math.max(0, avgWordsPerSentence - 12) * 1.2),
    longSentences: longSentenceShare * 20,
    longWords: longWordShare * 30,
    conjuncts: Math.min(20, Math.max(0, conjunctPerDevWord - 0.35) * 40),
    wordLength: Math.min(15, Math.max(0, avgGraphemesPerWord - 5) * 4),
    scriptSwitches: Math.min(10, Math.max(0, avgSwitchesPerSentence - 1) * 3),
  };
  const score = Math.max(0, Math.min(100, Math.round(100 - Object.values(penalties).reduce((a, b) => a + b, 0))));
  const verdict = score >= 80 ? "SIMPLE" : score >= 60 ? "CLEAR" : score >= 40 ? "HEAVY" : "VERY_HEAVY";

  const hints = [];
  if (avgWordsPerSentence > 16) hints.push("SPLIT_LONG_SENTENCES");
  if (longWordShare > 0.15) hints.push("REPLACE_LONG_WORDS");
  if (conjunctPerDevWord > 0.6) hints.push("PREFER_EVERYDAY_WORDS_OVER_TATSAM");
  if (avgSwitchesPerSentence > 2) hints.push("PICK_ONE_SCRIPT_PER_SENTENCE");
  if (!hints.length) hints.push("KEEP_IT_THIS_SIMPLE");

  return { verdict, score, minWords, stats, penalties: mapRound(penalties), flags, hints };
}

const round3 = x => Math.round(x * 1000) / 1000;
const round2 = x => Math.round(x * 100) / 100;
const mapRound = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round2(v)]));

export function reportMarkdown(result) {
  const s = result.stats;
  const lines = [
    `# Plain Words Checker — ${result.verdict}${result.score === null ? "" : ` (${result.score}/100)`}`,
    "",
    result.score === null
      ? `Only ${s.words} words: too short to score honestly (need ${result.minWords}+). Statistics below still apply.`
      : "Heuristic ease score, not a school grade. No validated grade formula exists yet for Marathi or Hinglish/Minglish text.",
    "",
    `- Words: ${s.words} · Sentences: ${s.sentences} · Avg words/sentence: ${s.avgWordsPerSentence}`,
    `- Long sentences (>20 words): ${Math.round(s.longSentenceShare * 100)}% · Long words: ${Math.round(s.longWordShare * 100)}%`,
    `- Script mix: Devanagari ${pct(s.scriptShares.devanagari)}, Roman Hindi ${pct(s.scriptShares.romanHindi)}, Roman Marathi ${pct(s.scriptShares.romanMarathi)}, English ${pct(s.scriptShares.english)}, unknown Latin ${pct(s.scriptShares.latinUnknown)}`,
    `- Code-Mixing Index: ${s.codeMixIndex === null ? "n/a" : s.codeMixIndex} (reported, not penalised)`,
    `- Conjuncts per Devanagari word: ${s.conjunctPerDevWord} · Speaking time ≈ ${s.speakingMinutes} min`,
  ];
  if (result.penalties) {
    lines.push("", "## Penalties (what to fix first)");
    for (const [k, v] of Object.entries(result.penalties).sort((a, b) => b[1] - a[1]))
      if (v > 0) lines.push(`- ${k}: −${v}`);
  }
  if (result.flags.length) {
    lines.push("", "## Flagged sentences");
    for (const f of result.flags) lines.push(`- #${f.sentence} (${f.words} words, ${f.flags.join(", ")}): ${f.text}`);
  }
  lines.push("", `Hints: ${result.hints.join(", ")}`, "", "Checked locally with plain-words-checker. Nothing was uploaded.");
  return lines.join("\n");
}
const pct = x => `${Math.round(x * 100)}%`;
