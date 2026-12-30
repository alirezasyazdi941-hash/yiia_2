/* YIIA — Chat engine: search → (retry with keywords) → quote evidence → optional on-device model answer. */

import { federatedSearch } from './fusion.js';
import { generateAnswer, isOnTopic, splitSentences } from './yazdiLocal.js';
import { bm25, rankOf, tokenize, normalizeFa } from './textrank.js';
import { fetchWithTimeout } from './security.js';

const FILLER = new Set('چیست کیست کجاست چیه کیه کجا چطور چگونه چرا چقدر چند آیا درباره توضیح بده بدهید لطفا بگو هست می کنم کنید شود دارد'.split(' '));
const SMALL_TALK = /^(سلام|درود|خوبی|حالت چطوره|ممنون|مرسی|تشکر|خداحافظ|تو کی هستی|اسمت چیه)[\s!؟?.]*$/;

export const keywordsOf = (question) => [...new Set(tokenize(question).filter((w) => !FILLER.has(w)))];

/** جمله‌هایی که دست‌کم نیمی از کلیدواژه‌ها را (همراه عنوان) دارند، به ترتیب BM25. */
export function pickEvidence(keywords, docs, limit = 3) {
  const all = [];
  for (const doc of docs) {
    for (const sentence of splitSentences(doc.text)) all.push({ sentence, title: doc.title, url: doc.url });
  }
  const need = Math.ceil(keywords.length / 2);
  const hits = all.filter((s) => {
    const words = new Set(tokenize(`${s.title} ${s.sentence}`));
    return need > 0 && keywords.filter((k) => words.has(k)).length >= need;
  });
  const seen = new Set();
  return rankOf(bm25(keywords.join(' '), hits.map((s) => `${s.title} ${s.sentence}`)))
    .map((i) => hits[i])
    .filter((s) => {
      const key = normalizeFa(s.sentence);
      return seen.has(key) ? false : seen.add(key);
    })
    .slice(0, limit);
}

/** متن کامل‌تر نخستین مقالهٔ ویکی‌پدیا؛ در صورت خطا همان خلاصه استفاده می‌شود. */
async function fullArticle(result, timeoutMs) {
  const match = /^https:\/\/(fa|en)\.wikipedia\.org\//.exec(result.url || '');
  if (!match) return null;
  const params = new URLSearchParams({ action: 'query', format: 'json', origin: '*', prop: 'extracts', explaintext: '1', titles: result.title });
  try {
    const res = await fetchWithTimeout(`https://${match[1]}.wikipedia.org/w/api.php?${params}`, {}, timeoutMs);
    const page = Object.values((await res.json()).query?.pages || {})[0];
    return page?.extract ? page.extract.replace(/^=+.*=+$/gm, '').slice(0, 12000) : null;
  } catch {
    return null;
  }
}

export async function chatReply(question, { prefs, sources, onStatus = () => {}, generate = generateAnswer } = {}) {
  const q = String(question).trim();
  const persian = /[\u0600-\u06FF]/.test(q);
  const model = async () => {
    if (!persian) return '';
    onStatus('مدل در حال نوشتن است…');
    try {
      return await generate(q);
    } catch {
      return '';
    }
  };

  if (SMALL_TALK.test(q)) {
    return { model: (await model()) || 'سلام. پرسشت را بنویس.', evidence: [], note: '' };
  }

  const keywords = keywordsOf(q);
  const attempts = [...new Set([q.replace(/[?؟]/g, ''), keywords.join(' ')].filter(Boolean))];
  let evidence = [];
  let searchError = '';
  for (const [n, query] of attempts.entries()) {
    onStatus(n ? 'شواهد کافی نبود؛ جست‌وجو با کلیدواژه‌ها…' : 'در حال جست‌وجو…');
    try {
      const { results } = await federatedSearch(query, { sources, semantic: prefs.semantic, timeoutMs: prefs.requestTimeoutMs });
      const docs = results.slice(0, 5).map((r) => ({ title: r.title, url: r.url, text: r.snippet }));
      const top = results.slice(0, 3).find((r) => r.url?.includes('.wikipedia.org/'));
      if (top) {
        onStatus('در حال خواندن متن مقاله…');
        const text = await fullArticle(top, prefs.requestTimeoutMs);
        const doc = docs.find((d) => d.url === top.url);
        if (text && doc) doc.text = text;
      }
      evidence = pickEvidence(keywords, docs);
      searchError = '';
    } catch (err) {
      searchError = err.message;
    }
    if (evidence.length >= 2) break;
  }

  const answer = await model();
  const relevant = answer && isOnTopic(q, answer) ? answer : '';
  const note = searchError
    ? `جست‌وجوی وب ناموفق بود: ${searchError}`
    : evidence.length
      ? ''
      : relevant
        ? 'در منابع وب شاهد مرتبطی پیدا نشد.'
        : 'نمی‌دانم: نه در منابع شاهد مرتبطی پیدا شد و نه مدل پاسخ مرتبطی داشت.';
  return { model: relevant, evidence, note };
}
