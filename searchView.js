/* YIIA — View 2: Live Search Engine */

import { t } from './i18n.js';
import { escapeHtml, extractDomain, formatIsoDate, normalizeUrlKey, safeId, sanitizeUrl } from './security.js';
import { createActiveSearchProvider } from './providers.js';
import { loadSemanticModel } from './semantic.js';
import { navigateTo } from './router.js';
import { showToast } from './toast.js';

const viewState = {
  query: '',
  domainFilter: '',
  languageFilter: 'all',
  publishedAfter: '',
  page: 1,
  response: null,
  error: null,
  loading: false,
  controller: null
};

export function renderSearchView(container, store) {
  const lang = store.prefs.lang;
  const searchInfo = store.getSearchConnectionInfo();
  const provider = createActiveSearchProvider(store.prefs, { sources: store.sources });

  const runSearch = async (page = 1) => {
    // Re-read prefs: the semantic toggle may have changed since this view was rendered.
    const provider = createActiveSearchProvider(store.prefs, { sources: store.sources });
    if (viewState.controller) viewState.controller.abort();
    const controller = new AbortController();
    viewState.controller = controller;
    viewState.loading = true;
    viewState.error = null;
    viewState.page = page;
    renderSearchView(container, store);

    try {
      const response = await provider.search(viewState.query, {
        page,
        pageSize: 5,
        domainFilter: viewState.domainFilter,
        languageFilter: viewState.languageFilter,
        publishedAfter: viewState.publishedAfter,
        signal: controller.signal
      });
      viewState.response = response;
      viewState.loading = false;
      if (viewState.query.trim()) {
        await store.saveQuery({
          id: safeId('qry'),
          query: viewState.query.trim(),
          provider: provider.displayName,
          resultCount: response.total,
          timestamp: new Date().toISOString(),
          sampleData: response.isDemo
        });
      }
      await store.logActivity({
        module: 'search',
        eventType: 'SEARCH_EXECUTED',
        operation: `${provider.displayName}.search()`,
        input: viewState.query || '(empty query)',
        outputSummary: `${response.total} result(s), ${response.duplicatesRemoved} duplicate URL(s) filtered.`,
        status: response.isDemo ? 'sample' : 'completed'
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        viewState.error = lang === 'fa' ? 'جستجو لغو شد.' : 'Search cancelled.';
      } else {
        viewState.error = err.message || 'Search request failed.';
        await store.logActivity({
          module: 'search',
          eventType: 'SEARCH_ERROR',
          operation: `${provider.displayName}.search()`,
          input: viewState.query,
          outputSummary: 'Provider request failed.',
          status: 'failed',
          error: err.message
        });
      }
      viewState.loading = false;
    }
    renderSearchView(container, store);
  };

  const savedKeys = new Set(store.sources.map((s) => normalizeUrlKey(s.url || s.title)));
  const res = viewState.response;

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'search.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'search.subtitle'))}</p>
      </div>
      <div class="meta-line">
        <span class="tone-partial">${escapeHtml(t(lang, searchInfo.labelKey))}</span>
        <span class="meta-sep">·</span>
        <span>${escapeHtml(searchInfo.providerName)}</span>
        <span class="meta-sep">·</span>
        <button type="button" class="btn btn-sm" id="search-goto-settings">${escapeHtml(t(lang, 'nav.settings'))}</button>
      </div>
    </div>

    ${
      provider.mode === 'demo'
        ? `<div class="notice" style="margin-bottom:20px;">
            <strong>${escapeHtml(t(lang, 'status.demo'))}.</strong>
            ${escapeHtml(t(lang, 'search.demoNotice'))}
          </div>`
        : ''
    }

    ${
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
      <form id="search-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="command-form">
          <input
            type="text"
            id="search-query-input"
            class="command-input"
            value="${escapeHtml(viewState.query)}"
            placeholder="${escapeHtml(t(lang, 'search.placeholder'))}"
            autocomplete="off"
          />
          ${
            viewState.loading
              ? `<button type="button" class="btn btn-danger" id="search-cancel-btn">${escapeHtml(t(lang, 'search.cancel'))}</button>`
              : `<button type="submit" class="btn btn-primary">${escapeHtml(t(lang, 'search.run'))}</button>`
          }
        </div>
        <div class="field-grid">
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'search.domainFilter'))}</span>
            <input type="text" class="input" id="search-domain-filter" value="${escapeHtml(viewState.domainFilter)}" placeholder="example.org" />
          </label>
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'search.langFilter'))}</span>
            <select class="select" id="search-lang-filter">
              <option value="all" ${viewState.languageFilter === 'all' ? 'selected' : ''}>${escapeHtml(t(lang, 'common.all'))}</option>
              <option value="en" ${viewState.languageFilter === 'en' ? 'selected' : ''}>English (en)</option>
              <option value="fa" ${viewState.languageFilter === 'fa' ? 'selected' : ''}>فارسی (fa)</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'search.dateFilter'))}</span>
            <input type="date" class="input" id="search-date-filter" value="${escapeHtml(viewState.publishedAfter)}" />
          </label>
        </div>
      </form>
    </div>

    <div class="split-grid">
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">
            ${res ? `${res.total} ${escapeHtml(lang === 'fa' ? 'نتیجه' : 'result(s)')}` : escapeHtml(t(lang, 'search.title'))}
          </h3>
          ${
            res
              ? `<div class="meta-line">
                  <span>${escapeHtml(res.duplicatesRemoved)} ${escapeHtml(t(lang, 'search.duplicateDetected'))}</span>
                  <span class="meta-sep">·</span>
                  <span class="tabular">${escapeHtml(t(lang, 'search.page'))} ${res.page} / ${res.totalPages}</span>
                </div>`
              : ''
          }
        </div>

        ${viewState.error ? `<div class="notice" style="border-color:var(--tone-contradicted);color:var(--tone-contradicted);margin-bottom:14px;">${escapeHtml(viewState.error)}</div>` : ''}

        ${
          viewState.loading
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'common.loading'))}</p></div>`
            : !res
              ? `<div class="empty-state">
                  <p class="empty-state-title">${escapeHtml(searchInfo.providerName)}</p>
                  <p class="empty-state-desc">${escapeHtml(provider.mode === 'fusion' ? (lang === 'fa' ? 'پرسش خود را بنویسید و جست‌وجو را بزنید.' : 'Type a question and run the search.') : t(lang, 'search.connectHint'))}</p>
                  <button type="button" class="btn btn-accent-outline" id="search-show-sample" ${provider.mode !== 'demo' ? 'hidden' : ''}>${escapeHtml(lang === 'fa' ? 'مشاهده مجموعه نمونه' : 'Browse Sample Corpus')}</button>
                </div>`
              : res.results.length === 0
                ? `<div class="empty-state">
                    <p class="empty-state-desc">${escapeHtml(t(lang, 'common.noResults'))}</p>
                    <button type="button" class="btn btn-sm" id="search-reset-filters">${escapeHtml(t(lang, 'common.clearFilters'))}</button>
                  </div>`
                : `<div class="list-ledger">
                    ${res.results
                      .map((item, idx) => {
                        const safeHref = sanitizeUrl(item.url);
                        const isSaved = savedKeys.has(normalizeUrlKey(item.url || item.title));
                        return `
                        <article class="ledger-row">
                          <div style="display:flex;justify-content:space-between;gap:12px;align-items:start;">
                            <div style="min-width:0;">
                              <h4 class="ledger-row-title">
                                ${
                                  safeHref
                                    ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
                                    : escapeHtml(item.title)
                                }
                              </h4>
                              <div class="meta-line">
                                <span>${escapeHtml(item.domain)}</span>
                                <span class="meta-sep">·</span>
                                <span class="tabular">${escapeHtml(item.publishedAt || t(lang, 'common.dateUnknown'))}</span>
                                <span class="meta-sep">·</span>
                                <span class="tabular">${escapeHtml(lang === 'fa' ? 'بازیابی' : 'Retrieved')}: ${escapeHtml(formatIsoDate(item.retrievedAt))}</span>
                                ${
                                  item.relevanceScore !== null
                                    ? `<span class="meta-sep">·</span><span class="tabular">${escapeHtml(lang === 'fa' ? 'امتیاز' : 'Relevance')}: ${item.relevanceScore.toFixed(2)}${item.similarity != null ? ` · ${lang === 'fa' ? 'معنایی' : 'semantic'} ${item.similarity.toFixed(2)}` : ''}</span>`
                                    : ''
                                }
                              </div>
                            </div>
                            <button
                              type="button"
                              class="btn btn-sm ${isSaved ? 'btn-ghost' : 'btn-accent-outline'}"
                              data-save-result="${idx}"
                              ${isSaved ? 'disabled' : ''}
                            >
                              ${escapeHtml(isSaved ? t(lang, 'search.saved') : t(lang, 'search.saveToLibrary'))}
                            </button>
                          </div>
                          <p class="ledger-row-body">${escapeHtml(item.snippet)}</p>
                          <div class="meta-line">
                            <span>${escapeHtml(item.provider)}</span>
                            <span class="meta-sep">·</span>
                            <span class="${item.sampleData ? 'tone-partial' : 'tone-supported'}">${escapeHtml(item.retrievalStatus)}</span>
                            <span class="meta-sep">·</span>
                            <span>${escapeHtml(item.language)}</span>
                          </div>
                        </article>`;
                      })
                      .join('')}
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:12px;border-top:1px solid var(--border-hairline);">
                    <button type="button" class="btn btn-sm" id="search-prev-page" ${res.page <= 1 ? 'disabled' : ''}>${escapeHtml(t(lang, 'search.prev'))}</button>
                    <span class="mono" style="font-size:12px;color:var(--text-secondary);">${res.page} / ${res.totalPages}</span>
                    <button type="button" class="btn btn-sm" id="search-next-page" ${res.page >= res.totalPages ? 'disabled' : ''}>${escapeHtml(t(lang, 'search.next'))}</button>
                  </div>`
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'search.history'))}</h3>
        </div>
        ${
          store.queries.length === 0
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'common.noResults'))}</p></div>`
            : `<div class="list-ledger">
                ${store.queries
                  .slice(0, 12)
                  .map(
                    (q) => `
                  <div class="ledger-row">
                    <button type="button" class="prompt-link" style="color:var(--text-primary);font-size:13px;" data-replay-query="${escapeHtml(q.query)}">${escapeHtml(q.query)}</button>
                    <div class="meta-line" style="margin-top:4px;">
                      <span class="tabular">${escapeHtml(formatIsoDate(q.timestamp))}</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(q.resultCount)} results</span>
                      ${q.sampleData ? `<span class="meta-sep">·</span><span class="tone-partial">DEMO</span>` : ''}
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;

  container.querySelector('#semantic-toggle')?.addEventListener('click', async () => {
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

  container.querySelector('#search-goto-settings')?.addEventListener('click', () => navigateTo('settings'));
  container.querySelector('#search-cancel-btn')?.addEventListener('click', () => viewState.controller?.abort());
  container.querySelector('#search-show-sample')?.addEventListener('click', () => {
    viewState.query = '';
    runSearch(1);
  });
  container.querySelector('#search-reset-filters')?.addEventListener('click', () => {
    viewState.query = '';
    viewState.domainFilter = '';
    viewState.languageFilter = 'all';
    viewState.publishedAfter = '';
    runSearch(1);
  });

  container.querySelector('#search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    viewState.query = container.querySelector('#search-query-input')?.value || '';
    viewState.domainFilter = container.querySelector('#search-domain-filter')?.value || '';
    viewState.languageFilter = container.querySelector('#search-lang-filter')?.value || 'all';
    viewState.publishedAfter = container.querySelector('#search-date-filter')?.value || '';
    runSearch(1);
  });

  container.querySelector('#search-prev-page')?.addEventListener('click', () => runSearch(Math.max(1, viewState.page - 1)));
  container.querySelector('#search-next-page')?.addEventListener('click', () => runSearch(viewState.page + 1));

  container.querySelectorAll('[data-replay-query]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.query = btn.dataset.replayQuery;
      runSearch(1);
    });
  });

  container.querySelectorAll('[data-save-result]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.saveResult);
      const item = res?.results?.[idx];
      if (!item) return;
      const newSource = {
        id: safeId('src'),
        title: item.title,
        url: item.url,
        domain: item.domain || extractDomain(item.url),
        author: null,
        publisher: item.provider,
        documentType: 'url',
        collection: 'search-captures',
        language: item.language || 'en',
        tags: ['search', item.sampleData ? 'sample' : 'web'],
        publishedAt: item.publishedAt,
        retrievedAt: item.retrievedAt,
        syndicationGroup: null,
        isSyndicated: item.domain.includes('mirror'),
        sampleData: Boolean(item.sampleData),
        retrievalStatus: item.retrievalStatus,
        originalContent: item.snippet,
        normalizedContent: item.snippet,
        structure: { headings: [item.title], paragraphs: [item.snippet], tables: [] }
      };
      await store.saveSource(newSource);
      await store.logActivity({
        module: 'library',
        eventType: 'SOURCE_SAVED_FROM_SEARCH',
        operation: 'saveSource()',
        input: item.url || item.title,
        outputSummary: 'Stored search result metadata in IndexedDB.',
        status: item.sampleData ? 'sample' : 'completed'
      });
      showToast(lang === 'fa' ? 'منبع در کتابخانه ذخیره شد.' : 'Saved record to Source Library.');
      renderSearchView(container, store);
    });
  });
}
