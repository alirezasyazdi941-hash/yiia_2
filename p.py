def edit(n,pairs):
    s=open(n,encoding='utf-8').read()
    for a,b in pairs:
        assert a in s,(n,a); s=s.replace(a,b,1)
    open(n,'w',encoding='utf-8').write(s)
edit('providers.js',[
("import { extractDomain,","import { federatedSearch } from './fusion.js';\nimport { extractDomain,"),
("export function createActiveSearchProvider(prefs) {\n","""export class FusionSearchProvider extends SearchProvider {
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
""")])
edit('state.js',[
("activeSearchProvider: 'mock',","activeSearchProvider: 'fusion',\n  semantic: false,"),
("activeSearchProvider: parsed.activeSearchProvider === 'http' ? 'http' : 'mock',","activeSearchProvider: ['http', 'mock'].includes(parsed.activeSearchProvider) && parsed.fusionReady ? parsed.activeSearchProvider : parsed.activeSearchProvider === 'http' ? 'http' : 'fusion',\n      fusionReady: true,\n      semantic: Boolean(parsed.semantic),"),
("this.prefs = { ...this.prefs, ...partial };","this.prefs = { ...this.prefs, ...partial, fusionReady: true };"),
("    const hasEndpoint = Boolean(this.prefs.externalSearchEndpoint.trim());\n","""    const hasEndpoint = Boolean(this.prefs.externalSearchEndpoint.trim());
    if (this.prefs.activeSearchProvider === 'fusion') {
      return { connected: true, mode: 'fusion', labelKey: 'status.fusion', providerName: 'Fusion Search' };
    }
""")])
edit('app.js',[("searchInfo.mode === 'demo' ? 'DEMO' : 'CFG'","{ demo: 'DEMO', fusion: 'LIVE' }[searchInfo.mode] || 'CFG'")])
edit('i18n.js',[
("demo: 'DEMO / NOT CONNECTED',","demo: 'DEMO / NOT CONNECTED',\n      fusion: 'LIVE WEB',"),
("demo: 'دمو / متصل نیست',","demo: 'دمو / متصل نیست',\n      fusion: 'وب زنده',")])
edit('settingsView.js',[('<select class="select" name="activeSearchProvider">\n','''<select class="select" name="activeSearchProvider">
              <option value="fusion" ${store.prefs.activeSearchProvider === 'fusion' ? 'selected' : ''}>Fusion Search — Wikipedia + Crossref + Library (live)</option>
''')])
edit('searchView.js',[
("createActiveSearchProvider(store.prefs);","createActiveSearchProvider(store.prefs, { sources: store.sources });"),
('''    <div class="panel" style="margin-bottom:20px;">
      <form id="search-form"''','''    ${
      provider.mode === 'fusion'
        ? `<div class="notice" style="margin-bottom:20px;">
            <p>${lang === 'fa' ? 'عبارت جست‌وجو به Wikipedia و Crossref ارسال می‌شود. نتایج با کتابخانهٔ شما ادغام و با BM25 و تشابه نویسه‌ای رتبه‌بندی می‌شوند.' : 'Your query is sent to Wikipedia and Crossref. Results are merged with your library and ranked with BM25 and character similarity.'}</p>
            <button type="button" class="btn btn-sm btn-accent-outline" id="semantic-toggle">${
              store.prefs.semantic
                ? lang === 'fa' ? 'رتبه‌بندی معنایی: روشن' : 'Semantic ranking: ON'
                : lang === 'fa' ? 'فعال‌سازی رتبه‌بندی معنایی (دانلود مدل، حجیم)' : 'Enable semantic ranking (large model download)'
            }</button>
            <span id="semantic-status" class="mono" style="font-size:12px;margin-inline-start:8px;" role="status">${escapeHtml(viewState.semanticStatus || '')}</span>
            ${res?.semanticError ? `<p class="tone-partial">${lang === 'fa' ? 'مدل معنایی اجرا نشد؛ نتایج با رتبه‌بندی واژگانی نمایش داده شده‌اند' : 'Semantic model failed; showing lexical ranking'}: ${escapeHtml(res.semanticError)}</p>` : ''}
            ${res?.failed?.length ? `<p class="tone-partial">${lang === 'fa' ? 'منابع بدون پاسخ' : 'Unavailable sources'}: ${escapeHtml(res.failed.join(', '))}</p>` : ''}
          </div>`
        : ''
    }

    <div class="panel" style="margin-bottom:20px;">
      <form id="search-form"'''),
("""  container.querySelector('#search-goto-settings')""","""  container.querySelector('#semantic-toggle')?.addEventListener('click', async () => {
    const enable = !store.prefs.semantic;
    store.updatePrefs({ semantic: enable });
    viewState.semanticStatus = enable ? (lang === 'fa' ? 'در حال دانلود مدل…' : 'Downloading model…') : '';
    renderSearchView(container, store);
    if (!enable) return;
    try {
      await loadSemanticModel((percent) => {
        viewState.semanticStatus = `${percent}%`;
        const el = container.querySelector('#semantic-status');
        if (el) el.textContent = viewState.semanticStatus;
      });
      viewState.semanticStatus = lang === 'fa' ? 'مدل آماده است' : 'Model ready';
    } catch (err) {
      store.updatePrefs({ semantic: false });
      viewState.semanticStatus = `${lang === 'fa' ? 'بارگیری ناموفق' : 'Load failed'}: ${err.message}`;
    }
    if (store.activeRoute !== 'search') return;
    if (store.prefs.semantic && viewState.query.trim()) runSearch(1);
    else renderSearchView(container, store);
  });

  container.querySelector('#search-goto-settings')"""),
("import { navigateTo }","import { loadSemanticModel } from './semantic.js';\nimport { navigateTo }"),
("(lang === 'fa' ? 'امتیاز هم‌پوشانی' : 'Relevance')}: ${item.relevanceScore.toFixed(2)}</span>`","(lang === 'fa' ? 'امتیاز' : 'Relevance')}: ${item.relevanceScore.toFixed(2)}${item.similarity != null ? ` · ${lang === 'fa' ? 'معنایی' : 'semantic'} ${item.similarity.toFixed(2)}` : ''}</span>`"),
])
s=open('searchView.js',encoding='utf-8').read()
# sample-corpus button only makes sense for the demo provider
s=s.replace('<button type="button" class="btn btn-accent-outline" id="search-show-sample">','<button type="button" class="btn btn-accent-outline" id="search-show-sample" ${provider.mode !== \'demo\' ? \'hidden\' : \'\'}>')
s=s.replace("escapeHtml(t(lang, 'search.connectHint'))","escapeHtml(provider.mode === 'fusion' ? (lang === 'fa' ? 'پرسش خود را بنویسید و جست‌وجو را بزنید.' : 'Type a question and run the search.') : t(lang, 'search.connectHint'))")
open('searchView.js','w',encoding='utf-8').write(s)
edit('researchAgent.js',[
("store.prefs);","store.prefs, { sources: store.sources });") if False else ("createActiveSearchProvider(store.prefs)","createActiveSearchProvider(store.prefs, { sources: store.sources })"),
("provider.mode === 'demo' ? 'local sample corpus' : 'external HTTP proxy'","{ demo: 'local sample corpus', fusion: 'federated web search + RRF' }[provider.mode] || 'external HTTP proxy'"),
("let allRaw = [];","let allRaw = [];\n    const rankedLists = [];"),
("allRaw.push(...res.results);","allRaw.push(...res.results);\n        rankedLists.push(res.results);"),
("""    const rankedResp = await lm.evaluateRelevance({ question: cleanQuestion, results: unique });
    const ranked = Array.isArray(rankedResp.ranked) ? rankedResp.ranked : unique;""","""    let ranked;
    if (provider.mode === 'fusion') {
      // Keep the fused ranking across subqueries instead of the mock re-ranker.
      const scores = rrf(rankedLists.map((list) => list.map((r) => r.normalizedKey)));
      ranked = [...unique].sort((a, b) => scores.get(b.normalizedKey) - scores.get(a.normalizedKey));
    } else {
      const rankedResp = await lm.evaluateRelevance({ question: cleanQuestion, results: unique });
      ranked = Array.isArray(rankedResp.ranked) ? rankedResp.ranked : unique;
    }"""),
("import { safeId }","import { rrf } from './textrank.js';\nimport { safeId }")])
edit('sw.js',[("'yiia-shell-v0.1.1'","'yiia-shell-v0.2.0'"),("  './evidenceModel.js',","  './evidenceModel.js',\n  './fusion.js',\n  './semantic.js',\n  './textrank.js',"),
("url.hostname === 'fonts.gstatic.com'","url.hostname === 'fonts.gstatic.com' ||\n      url.hostname === 'cdn.jsdelivr.net'")])
