/* YIIA — Modular Search Provider Architecture
 * No API secrets are embedded in browser JavaScript.
 */

import { federatedSearch } from './fusion.js';
import { extractDomain, fetchWithTimeout, normalizeUrlKey, sanitizeUrl } from './security.js';

export class SearchProvider {
  constructor(id, displayName, mode = 'demo') {
    this.id = id;
    this.displayName = displayName;
    this.mode = mode;
  }

  // eslint-disable-next-line no-unused-vars
  async search(_query, _options = {}) {
    throw new Error('SearchProvider.search() must be implemented by subclass.');
  }
}

export function normalizeSearchResult(raw, providerName, fallbackStatus = 'metadata_only') {
  const safeUrl = sanitizeUrl(raw.url) || '';
  const domain = raw.domain || extractDomain(safeUrl);
  return {
    title: String(raw.title || safeUrl || 'Untitled result').trim(),
    url: safeUrl,
    normalizedKey: normalizeUrlKey(safeUrl || raw.title || ''),
    domain,
    snippet: String(raw.snippet || '').trim(),
    publishedAt: raw.publishedAt || null,
    retrievedAt: raw.retrievedAt || new Date().toISOString(),
    provider: raw.provider || providerName,
    relevanceScore: typeof raw.relevanceScore === 'number' ? Number(raw.relevanceScore.toFixed(2)) : null,
    retrievalStatus: raw.retrievalStatus || fallbackStatus,
    language: raw.language || 'en',
    sampleData: Boolean(raw.sampleData)
  };
}

export function deduplicateResults(results) {
  const seen = new Set();
  const unique = [];
  let duplicatesRemoved = 0;

  for (const item of results) {
    const key = item.normalizedKey || normalizeUrlKey(item.url);
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }
  return { unique, duplicatesRemoved };
}

const SAMPLE_CORPUS = [
  {
    title: '[SAMPLE] Sparse Mixture-of-Experts Routing Stability Notes',
    url: 'https://arxiv.example.org/abs/2601.00412',
    snippet: 'Sample record examining load-balancing auxiliary loss and router z-loss stabilization on 1.3B and 3B sparse transformer checkpoints.',
    publishedAt: '2026-01-14',
    language: 'en',
    tags: ['moe', 'routing', 'z-loss', 'transformer', 'yazdi', 'llm', 'stability']
  },
  {
    title: '[SAMPLE] Digest Mirror: Routing Collapse Eliminated Completely',
    url: 'https://digest-mirror.example.net/moe-auxiliary-loss-summary',
    snippet: 'Sample syndicated summary claiming auxiliary loss eliminates all router collapse regardless of penalty weight. Kept for contradiction testing.',
    publishedAt: '2026-02-02',
    language: 'en',
    tags: ['moe', 'routing', 'collapse', 'syndicated', 'mirror']
  },
  {
    title: '[SAMPLE] Duplicate Tracking-Param Copy — MoE Routing Stability',
    url: 'https://arxiv.example.org/abs/2601.00412?utm_source=digest&utm_medium=feed',
    snippet: 'Sample duplicate URL carrying tracking parameters to verify URL normalization and duplicate detection.',
    publishedAt: '2026-01-14',
    language: 'en',
    tags: ['moe', 'routing', 'duplicate', 'z-loss']
  },
  {
    title: '[SAMPLE] Retrieval-Augmented Verification Benchmarks for Persian Technical QA',
    url: 'https://research.example.ir/reports/persian-rag-verification',
    snippet: 'گزارش نمونه درباره ارزیابی استناد در پرسش‌وپاسخ فنی فارسی و تفکیک منابع مستقل از بازنشرها.',
    publishedAt: '2026-04-08',
    language: 'fa',
    tags: ['persian', 'فارسی', 'rag', 'verification', 'شواهد', 'یزدی', 'yazdi', 'qa']
  },
  {
    title: '[SAMPLE] IndexedDB Quotas and Storage Constraints in Mobile Safari',
    url: 'https://webkit-notes.example.org/storage-eviction-2025',
    snippet: 'Sample engineering note detailing persistent browser-native storage, offline PWA behavior, and JSON backup exports for Safari.',
    publishedAt: '2025-09-19',
    language: 'en',
    tags: ['indexeddb', 'safari', 'pwa', 'browser', 'offline', 'storage']
  },
  {
    title: '[SAMPLE] Prompt Injection Boundaries for Web-Reading Agents',
    url: 'https://security-lab.example.org/notes/untrusted-web-data',
    snippet: 'Sample memo recommending strict separation between untrusted Internet text and model system instructions during automated extraction.',
    publishedAt: '2026-03-11',
    language: 'en',
    tags: ['security', 'prompt', 'injection', 'agent', 'html', 'untrusted']
  },
  {
    title: '[SAMPLE] Structured Evidence Graphs Without Heavyweight Canvas Libraries',
    url: 'https://viz-notes.example.org/svg-provenance-graphs',
    snippet: 'Sample note on rendering interactive entity-relation provenance graphs using pure SVG geometry in low-memory environments.',
    publishedAt: '2025-11-27',
    language: 'en',
    tags: ['svg', 'graph', 'knowledge', 'provenance', 'visualization']
  },
  {
    title: '[SAMPLE] Independent Source Provenance vs Syndicated Copy Counting',
    url: 'https://epistemics.example.org/papers/syndication-bias',
    snippet: 'Sample methodological paper demonstrating why raw source counts overestimate certainty when multiple mirrors republish a single upstream release.',
    publishedAt: '2026-05-03',
    language: 'en',
    tags: ['evidence', 'syndication', 'verification', 'source', 'count', 'fact']
  },
  {
    title: '[SAMPLE] معماری آداپتور مستقل از مدل برای بازیابی دانش وب',
    url: 'https://yazdi-notes.example.ir/architecture/lm-adapter-spec',
    snippet: 'یادداشت نمونه درباره طراحی واسط استاندارد JSON برای اتصال آینده عامل پژوهش به هسته زبانی یزدی.',
    publishedAt: '2026-06-15',
    language: 'fa',
    tags: ['یزدی', 'yazdi', 'adapter', 'json', 'آداپتور', 'معماری', 'دانش']
  }
];

export class MockSearchProvider extends SearchProvider {
  constructor() {
    super('mock', 'MockSearchProvider (DEMO / NOT CONNECTED)', 'demo');
  }

  async search(query, options = {}) {
    const {
      page = 1,
      pageSize = 5,
      domainFilter = '',
      languageFilter = 'all',
      publishedAfter = '',
      signal
    } = options;

    if (signal?.aborted) {
      throw new DOMException('Search cancelled by user', 'AbortError');
    }

    const q = String(query || '').trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    const domain = String(domainFilter || '').trim().toLowerCase();

    let scored = SAMPLE_CORPUS.map((item) => {
      const hay = `${item.title} ${item.snippet} ${item.url} ${item.tags.join(' ')}`.toLowerCase();
      let matchCount = 0;
      for (const term of terms) {
        if (hay.includes(term)) matchCount += 1;
      }
      // Lexical overlap score calculated honestly from query tokens
      const relevanceScore = terms.length > 0 ? matchCount / terms.length : 0.5;
      return {
        ...item,
        relevanceScore: Math.max(0, Math.min(1, relevanceScore)),
        matched: terms.length === 0 || matchCount > 0
      };
    });

    if (terms.length > 0) {
      scored = scored.filter((r) => r.matched);
    }
    if (domain) {
      scored = scored.filter((r) => extractDomain(r.url).toLowerCase().includes(domain));
    }
    if (languageFilter && languageFilter !== 'all') {
      scored = scored.filter((r) => r.language === languageFilter);
    }
    if (publishedAfter) {
      scored = scored.filter((r) => r.publishedAt && r.publishedAt >= publishedAfter);
    }

    scored.sort((a, b) => b.relevanceScore - a.relevanceScore);

    const normalized = scored.map((r) =>
      normalizeSearchResult(
        {
          ...r,
          provider: 'MockSearchProvider (DEMO)',
          retrievalStatus: 'sample_demo',
          sampleData: true
        },
        'MockSearchProvider (DEMO)'
      )
    );

    const { unique, duplicatesRemoved } = deduplicateResults(normalized);
    const total = unique.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.max(1, Math.min(page, totalPages));
    const start = (safePage - 1) * pageSize;

    return {
      provider: this.displayName,
      isDemo: true,
      liveInternetUsed: false,
      query,
      total,
      page: safePage,
      totalPages,
      duplicatesRemoved,
      results: unique.slice(start, start + pageSize),
      warning: 'DEMO / NOT CONNECTED: displaying labeled local sample records.'
    };
  }
}

export class HttpSearchAdapter extends SearchProvider {
  constructor({ endpoint, vendor = 'brave', timeoutMs = 8000 }) {
    super('http', `HttpSearchAdapter (${vendor})`, 'http');
    this.endpoint = endpoint;
    this.vendor = vendor;
    this.timeoutMs = timeoutMs;
  }

  async search(query, options = {}) {
    const {
      page = 1,
      pageSize = 10,
      domainFilter = '',
      languageFilter = 'all',
      publishedAfter = '',
      signal
    } = options;

    if (!this.endpoint || !sanitizeUrl(this.endpoint)) {
      throw new Error('Invalid or missing external search proxy URL. Configure a valid https:// endpoint in Settings.');
    }

    const res = await fetchWithTimeout(
      this.endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendor: this.vendor,
          query,
          page,
          pageSize,
          filters: {
            domain: domainFilter || null,
            language: languageFilter === 'all' ? null : languageFilter,
            publishedAfter: publishedAfter || null
          }
        }),
        signal
      },
      this.timeoutMs
    );

    if (!res.ok) {
      throw new Error(`Search proxy responded with HTTP ${res.status} (${res.statusText || 'Error'}).`);
    }

    const data = await res.json();
    const rawItems = Array.isArray(data.results) ? data.results : [];
    const normalized = rawItems.map((item) =>
      normalizeSearchResult(
        {
          ...item,
          provider: item.provider || `${this.vendor} (proxy)`,
          retrievalStatus: item.retrievalStatus || 'fetched_live',
          sampleData: false
        },
        this.displayName
      )
    );
    const { unique, duplicatesRemoved } = deduplicateResults(normalized);

    return {
      provider: this.displayName,
      isDemo: false,
      liveInternetUsed: true,
      query,
      total: Number.isFinite(data.total) ? data.total : unique.length,
      page,
      totalPages: Math.max(1, Math.ceil((data.total || unique.length) / pageSize)),
      duplicatesRemoved,
      results: unique,
      warning: null
    };
  }
}

export class FusionSearchProvider extends SearchProvider {
  constructor({ prefs, sources }) {
    super('fusion', 'Fusion Search (Wikipedia + Crossref + Library)', 'fusion');
    this.prefs = prefs;
    this.sources = sources;
  }

  async search(query, options = {}) {
    const { page = 1, pageSize = 5, domainFilter = '', languageFilter = 'all', publishedAfter = '', signal } = options;
    const empty = { provider: this.displayName, isDemo: false, liveInternetUsed: false, query, total: 0, page: 1, totalPages: 1, duplicatesRemoved: 0, results: [], warning: null };
    if (!String(query || '').trim()) return empty;

    const extra = [];
    const endpoint = this.prefs.externalSearchEndpoint.trim();
    if (endpoint) {
      const proxy = new HttpSearchAdapter({ endpoint, vendor: this.prefs.externalSearchVendor, timeoutMs: this.prefs.requestTimeoutMs });
      extra.push({ name: 'Proxy', run: async () => (await proxy.search(query, { signal })).results });
    }
    const out = await federatedSearch(query, {
      sources: this.sources,
      semantic: this.prefs.semantic,
      extra,
      signal,
      timeoutMs: this.prefs.requestTimeoutMs
    });

    const domain = domainFilter.trim().toLowerCase();
    const all = out.results
      .map((r) => ({ ...normalizeSearchResult({ ...r, retrievalStatus: 'fetched_live' }, this.displayName), similarity: r.similarity }))
      .filter((r) => !domain || r.domain.toLowerCase().includes(domain))
      .filter((r) => languageFilter === 'all' || r.language === languageFilter)
      .filter((r) => !publishedAfter || (r.publishedAt && r.publishedAt >= publishedAfter));
    const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
    const safePage = Math.max(1, Math.min(page, totalPages));

    return {
      ...empty,
      liveInternetUsed: true,
      total: all.length,
      page: safePage,
      totalPages,
      duplicatesRemoved: out.duplicatesRemoved,
      results: all.slice((safePage - 1) * pageSize, safePage * pageSize),
      semanticUsed: out.semanticUsed,
      semanticError: out.semanticError,
      failed: out.failed
    };
  }
}

export function createActiveSearchProvider(prefs, { sources = [] } = {}) {
  if (prefs.activeSearchProvider === 'fusion') {
    return new FusionSearchProvider({ prefs, sources });
  }
  if (prefs.activeSearchProvider === 'http' && prefs.externalSearchEndpoint.trim()) {
    return new HttpSearchAdapter({
      endpoint: prefs.externalSearchEndpoint.trim(),
      vendor: prefs.externalSearchVendor || 'brave',
      timeoutMs: prefs.requestTimeoutMs || 8000
    });
  }
  return new MockSearchProvider();
}
