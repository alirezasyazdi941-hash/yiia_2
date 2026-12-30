/* YIIA — Persian/English lexical ranking: normalizer, BM25, character trigrams, RRF. No dependencies. */

const STOP = new Set('و در به از که را با این آن است برای یا تا هم بر می های ها یک شود شده the a an of in on to and or is are for with by as at be how what'.split(' '));

export function normalizeFa(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإٱ]/g, 'ا')
    .replace(/ۀ/g, 'ه')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\s*\u200c+\s*/g, '\u200c')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function tokenize(text) {
  // «می‌شود» و «می شود»: نیم‌فاصله مانند فاصله در نظر گرفته می‌شود.
  return (normalizeFa(text).replace(/\u200c/g, ' ').match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !STOP.has(w));
}

function counts(items) {
  const m = new Map();
  for (const x of items) m.set(x, (m.get(x) || 0) + 1);
  return m;
}

export function bm25(query, docs, k1 = 1.5, b = 0.75) {
  const toks = docs.map(tokenize);
  const tfs = toks.map(counts);
  const avg = toks.reduce((s, t) => s + t.length, 0) / (docs.length || 1) || 1;
  const terms = [...new Set(tokenize(query))];
  return tfs.map((tf, i) =>
    terms.reduce((score, term) => {
      const f = tf.get(term) || 0;
      if (!f) return score;
      const n = tfs.filter((d) => d.has(term)).length;
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      return score + (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks[i].length) / avg));
    }, 0)
  );
}

function grams(text) {
  const out = [];
  for (const w of tokenize(text)) {
    const s = ` ${w} `;
    for (let i = 0; i + 3 <= s.length; i++) out.push(s.slice(i, i + 3));
  }
  return counts(out);
}

/** تشابه نویسه‌ای: غلط املایی و صورت‌های صرفی را پوشش می‌دهد (معنایی نیست). */
export function trigramScores(query, docs) {
  const q = grams(query);
  const norm = (m) => Math.sqrt([...m.values()].reduce((s, v) => s + v * v, 0)) || 1;
  return docs.map((doc) => {
    const d = grams(doc);
    let dot = 0;
    for (const [g, v] of q) dot += v * (d.get(g) || 0);
    return dot / (norm(q) * norm(d));
  });
}

/** اندیس‌ها به ترتیب امتیاز؛ امتیاز صفر وارد فهرست نمی‌شود. */
export function rankOf(scores) {
  return scores.map((s, i) => [s, i]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
}

/** Reciprocal Rank Fusion: lists = [[key, key, ...], ...] */
export function rrf(lists, k = 60) {
  const scores = new Map();
  for (const list of lists) {
    list.forEach((key, rank) => scores.set(key, (scores.get(key) || 0) + 1 / (k + rank + 1)));
  }
  return scores;
}
