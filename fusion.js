/* YIIA — Federated search: Wikipedia (fa/en) + Crossref + local library (+ proxy), fused with RRF. */

import { fetchWithTimeout, normalizeUrlKey, stripHtmlToText } from './security.js';
import { bm25, trigramScores, rankOf, rrf, normalizeFa } from './textrank.js';
import { semanticScores } from './semantic.js';

const PER_SOURCE = 10;
const results_cache = new Map();

async function getJson(url, signal, timeoutMs) {
  const res = await fetchWithTimeout(url, { signal }, timeoutMs);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function searchWikipedia(lang, query, signal, timeoutMs) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search',
    gsrsearch: query, gsrlimit: String(PER_SOURCE),
    prop: 'extracts|info', exintro: '1', explaintext: '1', exlimit: 'max', inprop: 'url'
  });
  const data = await getJson(`https://${lang}.wikipedia.org/w/api.php?${params}`, signal, timeoutMs);
  if (data.error) throw new Error(data.error.info || 'Wikipedia API error');
  return Object.values(data.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .map((p) => ({ title: p.title, url: p.fullurl, snippet: String(p.extract || '').slice(0, 900), language: lang, provider: `Wikipedia (${lang})` }));
}

export async function searchCrossref(query, signal, timeoutMs) {
  const params = new URLSearchParams({ query, rows: String(PER_SOURCE), select: 'title,URL,abstract,issued,container-title' });
  const data = await getJson(`https://api.crossref.org/works?${params}`, signal, timeoutMs);
  return (data.message?.items || []).map((w) => {
    const title = stripHtmlToText(w.title?.[0] || '');
    const [y, m = 1, d = 1] = w.issued?.['date-parts']?.[0] || [];
    return {
      title,
      url: w.URL,
      snippet: stripHtmlToText(w.abstract || w['container-title']?.[0] || '').slice(0, 900),
      publishedAt: y ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null,
      language: /[\u0600-\u06FF]/.test(title) ? 'fa' : 'en',
      provider: 'Crossref'
    };
  }).filter((r) => r.title);
}

function searchLibrary(sources, query) {
  const own = sources.filter((s) => !s.sampleData);
  const scores = bm25(query, own.map((s) => `${s.title} ${s.title} ${s.normalizedContent || ''} ${(s.tags || []).join(' ')}`));
  return rankOf(scores).slice(0, PER_SOURCE).map((i) => {
    const s = own[i];
    return {
      title: s.title, url: s.url || '', domain: s.domain, snippet: String(s.normalizedContent || '').slice(0, 900),
      publishedAt: s.publishedAt, language: s.language, provider: 'Library'
    };
  });
}

/** ادغام فهرست‌ها، حذف تکرار، و رتبه‌بندی دوباره. */
export async function fuseAndRank(query, lists, { semantic = false, rank = semanticScores } = {}) {
  const items = new Map();
  let duplicatesRemoved = 0;
  const sourceLists = lists.map((list) => {
    const keys = [];
    for (const r of list) {
      const key = r.url ? normalizeUrlKey(r.url) : normalizeFa(r.title);
      const known = items.get(key);
      if (keys.includes(key)) { duplicatesRemoved += 1; continue; }
      if (known) {
        duplicatesRemoved += 1;
        if (!known.providers.includes(r.provider)) known.providers.push(r.provider);
      } else {
        items.set(key, { ...r, providers: [r.provider] });
      }
      keys.push(key);
    }
    return keys;
  });

  const keys = [...items.keys()];
  const docs = keys.map((k) => `${items.get(k).title}. ${items.get(k).snippet}`);
  const toKeys = (scores) => rankOf(scores).map((i) => keys[i]);
  // The sources' own orderings count as one signal, so they cannot outvote the content rankings.
  const sourceScores = rrf(sourceLists);
  const sourceOrder = [...sourceScores.keys()].sort((a, b) => sourceScores.get(b) - sourceScores.get(a));
  const rankings = [sourceOrder, toKeys(bm25(query, docs)), toKeys(trigramScores(query, docs))];

  let semanticUsed = false;
  let semanticError = null;
  let sims = null;
  if (semantic && keys.length) {
    try {
      sims = await rank(query, docs);
      const list = toKeys(sims);
      // وزن دوبرابر برای رتبهٔ معنایی
      rankings.push(list, list);
      semanticUsed = true;
    } catch (err) {
      semanticError = err.message || 'semantic model unavailable';
    }
  }

  const fused = rrf(rankings);
  const max = Math.max(0, ...fused.values()) || 1;
  const results = keys
    .map((key, i) => ({
      ...items.get(key),
      provider: items.get(key).providers.join(' + '),
      relevanceScore: (fused.get(key) || 0) / max,
      similarity: semanticUsed ? sims[i] : null
    }))
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
  return { results, duplicatesRemoved, semanticUsed, semanticError };
}

export async function federatedSearch(query, { sources = [], semantic = false, extra = [], signal, timeoutMs = 8000 } = {}) {
  const q = normalizeFa(query);
  const cacheKey = JSON.stringify([q, semantic, sources.length, extra.map((e) => e.name)]);
  const hit = results_cache.get(cacheKey);
  if (hit && Date.now() - hit.at < 120000) return hit.value;

  const jobs = [
    { name: 'Wikipedia (fa)', run: () => searchWikipedia('fa', q, signal, timeoutMs) },
    { name: 'Wikipedia (en)', run: () => searchWikipedia('en', q, signal, timeoutMs) },
    { name: 'Crossref', run: () => searchCrossref(q, signal, timeoutMs) },
    { name: 'Library', run: async () => searchLibrary(sources, q) },
    ...extra
  ];
  const settled = await Promise.allSettled(jobs.map((j) => j.run()));
  if (signal?.aborted) throw new DOMException('Search cancelled by user', 'AbortError');

  const failed = jobs.filter((_, i) => settled[i].status === 'rejected').map((j) => j.name);
  const lists = settled.map((s) => (s.status === 'fulfilled' ? s.value : []));
  // Library alone succeeding with nothing means the network sources all failed.
  if (failed.length === jobs.length - 1 && !lists.some((l) => l.length)) {
    throw new Error(`All web sources failed (${failed.join(', ')}). Check your connection.`);
  }
  const value = { ...(await fuseAndRank(q, lists, { semantic })), failed };
  if (!failed.length && !value.semanticError) results_cache.set(cacheKey, { at: Date.now(), value });
  return value;
}
