/* YIIA — View 6: Source Library & Web Reader (IndexedDB) */

import { t } from './i18n.js';
import { escapeHtml, formatIsoDate, normalizeUrlKey, sanitizeUrl } from './security.js';
import { searchLibraryLocal } from './database.js';
import { buildManualSource, fetchRemoteDocument, parseLocalFile } from './documentReader.js';
import { openModal, showToast } from './toast.js';

const viewState = {
  search: '',
  collection: 'all',
  readerTab: 'normalized',
  fetchError: null,
  fetching: false
};

export function renderLibraryView(container, store) {
  const lang = store.prefs.lang;
  const collections = Array.from(new Set(store.sources.map((s) => s.collection || 'general'))).sort();

  const renderAfterFilter = async () => {
    const filtered = await searchLibraryLocal(store.sources, viewState.search, {
      collection: viewState.collection
    });
    const active =
      filtered.find((s) => s.id === store.selectedSourceId) ||
      store.sources.find((s) => s.id === store.selectedSourceId) ||
      filtered[0] ||
      null;

    const safeHref = active ? sanitizeUrl(active.url) : null;

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h2 class="section-heading">${escapeHtml(t(lang, 'library.title'))}</h2>
          <p class="section-subtitle">${escapeHtml(t(lang, 'library.subtitle'))}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <label class="btn btn-accent-outline" style="cursor:pointer;">
            ${escapeHtml(t(lang, 'library.importFile'))}
            <input type="file" id="lib-file-input" accept=".html,.htm,.md,.markdown,.txt,.pdf,.json" hidden />
          </label>
          <button type="button" class="btn" id="lib-manual-btn">${escapeHtml(t(lang, 'library.addManual'))}</button>
        </div>
      </div>

      <div class="panel" style="margin-bottom:20px;display:flex;flex-direction:column;gap:12px;">
        <form id="lib-fetch-form" class="command-form">
          <input type="url" id="lib-url-input" class="input" placeholder="${escapeHtml(t(lang, 'library.urlPlaceholder'))}" required />
          <button type="submit" class="btn" ${viewState.fetching ? 'disabled' : ''}>${escapeHtml(t(lang, 'library.fetchUrl'))}</button>
        </form>
        <div class="meta-line" style="font-size:11.5px;">
          <span>${escapeHtml(t(lang, 'library.corsNotice'))}</span>
        </div>
        ${viewState.fetchError ? `<div class="notice" style="border-color:var(--tone-contradicted);color:var(--tone-contradicted);">${escapeHtml(viewState.fetchError)}</div>` : ''}
      </div>

      <div class="split-grid-sidebar">
        <div class="panel" style="display:flex;flex-direction:column;gap:12px;">
          <input type="text" id="lib-search-input" class="input" value="${escapeHtml(viewState.search)}" placeholder="${escapeHtml(t(lang, 'library.searchPlaceholder'))}" />
          <select id="lib-collection-select" class="select">
            <option value="all" ${viewState.collection === 'all' ? 'selected' : ''}>${escapeHtml(t(lang, 'library.collection'))}: ${escapeHtml(t(lang, 'common.all'))}</option>
            ${collections
              .map((col) => `<option value="${escapeHtml(col)}" ${viewState.collection === col ? 'selected' : ''}>${escapeHtml(col)}</option>`)
              .join('')}
          </select>

          <div class="list-ledger" style="max-height:540px;overflow-y:auto;">
            ${
              filtered.length === 0
                ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'common.noResults'))}</p></div>`
                : filtered
                    .map(
                      (src) => `
                    <button
                      type="button"
                      class="ledger-row"
                      style="display:block;width:100%;text-align:start;background:${active?.id === src.id ? 'var(--bg-surface-2)' : 'transparent'};border:none;border-bottom:1px solid var(--border-hairline);padding:11px 8px;"
                      data-select-source="${escapeHtml(src.id)}"
                    >
                      <div style="font-size:13px;font-weight:500;color:var(--text-primary);line-height:1.35;">${escapeHtml(src.title)}</div>
                      <div class="meta-line" style="margin-top:4px;">
                        <span>${escapeHtml(src.documentType)}</span>
                        <span class="meta-sep">·</span>
                        <span>${escapeHtml(src.domain)}</span>
                        ${src.sampleData ? `<span class="meta-sep">·</span><span class="tone-partial">SAMPLE</span>` : ''}
                      </div>
                    </button>`
                    )
                    .join('')
            }
          </div>
        </div>

        <div class="panel" style="min-width:0;">
          ${
            !active
              ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'common.noResults'))}</p></div>`
              : `
                <div class="panel-header" style="align-items:start;flex-wrap:wrap;">
                  <div style="min-width:0;flex:1;">
                    <h3 class="panel-title" style="font-size:17px;margin-bottom:6px;">${escapeHtml(active.title)}</h3>
                    <div class="meta-line">
                      <span>${escapeHtml(active.domain)}</span>
                      <span class="meta-sep">·</span>
                      <span>${escapeHtml(active.documentType)}</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(active.publishedAt || t(lang, 'common.dateUnknown'))}</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(formatIsoDate(active.retrievedAt))}</span>
                      ${active.author ? `<span class="meta-sep">·</span><span>${escapeHtml(active.author)}</span>` : ''}
                      ${active.isSyndicated ? `<span class="meta-sep">·</span><span class="tone-partial">${escapeHtml(t(lang, 'evidence.syndicated'))}</span>` : ''}
                      ${active.securityFlags?.length ? `<span class="meta-sep">·</span><span class="tone-contradicted">Untrusted data warning: prompt-injection pattern detected</span>` : ''}
                    </div>
                  </div>
                  <div style="display:flex;gap:8px;">
                    ${safeHref ? `<a class="btn btn-sm" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'common.openSource'))}</a>` : ''}
                    <button type="button" class="btn btn-danger btn-sm" id="lib-delete-source">${escapeHtml(t(lang, 'common.delete'))}</button>
                  </div>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
                  <div class="segmented" role="tablist">
                    <button type="button" class="seg-btn ${viewState.readerTab === 'normalized' ? 'active' : ''}" data-reader-tab="normalized">${escapeHtml(t(lang, 'library.readerNormalized'))}</button>
                    <button type="button" class="seg-btn ${viewState.readerTab === 'original' ? 'active' : ''}" data-reader-tab="original">${escapeHtml(t(lang, 'library.readerOriginal'))}</button>
                    <button type="button" class="seg-btn ${viewState.readerTab === 'structure' ? 'active' : ''}" data-reader-tab="structure">${escapeHtml(t(lang, 'library.readerStructure'))}</button>
                  </div>
                  <div class="meta-line">
                    <span>${escapeHtml((active.tags || []).join(' · ') || 'untagged')}</span>
                  </div>
                </div>

                ${
                  viewState.readerTab === 'original'
                    ? `<pre class="code-block" style="white-space:pre-wrap;max-height:460px;">${escapeHtml(active.originalContent || '')}</pre>`
                    : viewState.readerTab === 'structure'
                      ? `<div style="display:flex;flex-direction:column;gap:18px;">
                          <div>
                            <div class="field-label" style="margin-bottom:6px;">Headings (${(active.structure?.headings || []).length})</div>
                            ${(active.structure?.headings || []).map((h) => `<div style="padding:4px 0;font-size:13px;border-bottom:1px solid var(--border-hairline);">${escapeHtml(h)}</div>`).join('') || '<span class="tone-muted">None</span>'}
                          </div>
                          <div>
                            <div class="field-label" style="margin-bottom:6px;">Paragraphs (${(active.structure?.paragraphs || []).length})</div>
                            ${(active.structure?.paragraphs || []).slice(0, 12).map((p) => `<p style="margin:0 0 8px;font-size:13px;color:#cfcfcf;">${escapeHtml(p)}</p>`).join('') || '<span class="tone-muted">None</span>'}
                          </div>
                          ${
                            (active.structure?.tables || []).length > 0
                              ? `<div>
                                  <div class="field-label" style="margin-bottom:6px;">Extracted Tables</div>
                                  ${active.structure.tables
                                    .map(
                                      (tbl) => `<div class="table-wrap" style="margin-bottom:10px;"><table class="data-table">
                                        ${tbl
                                          .map(
                                            (row, rIdx) =>
                                              `<tr>${row.map((cell) => (rIdx === 0 ? `<th>${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`)).join('')}</tr>`
                                          )
                                          .join('')}
                                      </table></div>`
                                    )
                                    .join('')}
                                </div>`
                              : ''
                          }
                        </div>`
                      : `<article class="reader-article" dir="${active.language === 'fa' ? 'rtl' : 'ltr'}">
                          <p>${escapeHtml(active.normalizedContent || active.originalContent || '')}</p>
                        </article>`
                }
              `
          }
        </div>
      </div>
    `;

    // Bind handlers
    container.querySelector('#lib-search-input')?.addEventListener('input', (e) => {
      viewState.search = e.target.value;
      renderAfterFilter();
    });
    container.querySelector('#lib-collection-select')?.addEventListener('change', (e) => {
      viewState.collection = e.target.value;
      renderAfterFilter();
    });
    container.querySelectorAll('[data-select-source]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.selectedSourceId = btn.dataset.selectSource;
        renderAfterFilter();
      });
    });
    container.querySelectorAll('[data-reader-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.readerTab = btn.dataset.readerTab;
        renderAfterFilter();
      });
    });
    container.querySelector('#lib-delete-source')?.addEventListener('click', async () => {
      if (!active) return;
      await store.removeSource(active.id);
      await store.logActivity({
        module: 'library',
        eventType: 'SOURCE_DELETED',
        operation: 'removeSource()',
        input: active.title,
        outputSummary: 'Removed document from IndexedDB.',
        status: 'completed'
      });
      showToast(lang === 'fa' ? 'سند حذف شد.' : 'Document removed.');
      renderAfterFilter();
    });

    container.querySelector('#lib-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await parseLocalFile(file);
        await store.saveSource(parsed);
        await store.logActivity({
          module: 'reader',
          eventType: 'DOCUMENT_IMPORTED',
          operation: 'parseLocalFile()',
          input: file.name,
          outputSummary: `Imported ${parsed.documentType} (${parsed.normalizedContent.length} chars normalized).`,
          status: 'completed'
        });
        showToast(lang === 'fa' ? 'فایل وارد و ذخیره شد.' : `Imported "${file.name}" into IndexedDB.`);
      } catch (err) {
        showToast(err.message || 'Import failed.', { type: 'error' });
      }
      renderAfterFilter();
    });

    container.querySelector('#lib-fetch-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawUrl = container.querySelector('#lib-url-input')?.value?.trim();
      if (!rawUrl) return;
      const dupKey = normalizeUrlKey(rawUrl);
      const exists = store.sources.find((s) => s.url && normalizeUrlKey(s.url) === dupKey);
      if (exists) {
        showToast(lang === 'fa' ? 'این نشانی قبلاً در کتابخانه موجود است.' : 'URL already exists in Source Library.');
        store.selectedSourceId = exists.id;
        renderAfterFilter();
        return;
      }

      viewState.fetching = true;
      viewState.fetchError = null;
      renderAfterFilter();
      try {
        const doc = await fetchRemoteDocument(rawUrl, store.prefs.requestTimeoutMs);
        await store.saveSource(doc);
        await store.logActivity({
          module: 'reader',
          eventType: 'REMOTE_URL_FETCHED',
          operation: 'fetchRemoteDocument()',
          input: rawUrl,
          outputSummary: `Fetched ${doc.documentType} directly in browser.`,
          status: 'completed'
        });
        showToast(lang === 'fa' ? 'سند اینترنتی دریافت شد.' : 'Remote document fetched and saved.');
      } catch (err) {
        viewState.fetchError = err.message;
        await store.logActivity({
          module: 'reader',
          eventType: 'REMOTE_FETCH_BLOCKED',
          operation: 'fetchRemoteDocument()',
          input: rawUrl,
          outputSummary: 'Direct browser fetch failed or blocked by CORS.',
          status: 'failed',
          error: err.message
        });
      } finally {
        viewState.fetching = false;
        renderAfterFilter();
      }
    });

    container.querySelector('#lib-manual-btn')?.addEventListener('click', () => {
      openModal({
        title: t(lang, 'library.addManual'),
        bodyHtml: `
          <form id="modal-doc-form" style="display:flex;flex-direction:column;gap:12px;">
            <label class="field">
              <span class="field-label">Title</span>
              <input class="input" name="title" required placeholder="Document title" />
            </label>
            <div class="field-grid">
              <label class="field">
                <span class="field-label">Source URL (optional)</span>
                <input class="input" name="url" placeholder="https://example.org/doc" />
              </label>
              <label class="field">
                <span class="field-label">${escapeHtml(t(lang, 'library.collection'))}</span>
                <input class="input" name="collection" value="manual" />
              </label>
            </div>
            <label class="field">
              <span class="field-label">Tags (comma-separated)</span>
              <input class="input" name="tags" placeholder="notes, research, yazdi" />
            </label>
            <label class="field">
              <span class="field-label">HTML, Markdown, or Plain Text Content</span>
              <textarea class="textarea" name="content" style="min-height:140px;" required></textarea>
            </label>
          </form>
        `,
        actionsHtml: `
          <button type="button" class="btn" data-modal-close>${escapeHtml(t(lang, 'common.cancel'))}</button>
          <button type="submit" form="modal-doc-form" class="btn btn-accent-outline">${escapeHtml(t(lang, 'common.save'))}</button>
        `,
        onMount: (backdrop, close) => {
          backdrop.querySelector('#modal-doc-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const doc = buildManualSource({
              title: fd.get('title'),
              url: fd.get('url'),
              collection: fd.get('collection') || 'manual',
              tags: fd.get('tags'),
              content: fd.get('content')
            });
            await store.saveSource(doc);
            await store.logActivity({
              module: 'reader',
              eventType: 'MANUAL_DOC_SAVED',
              operation: 'buildManualSource()',
              input: doc.title,
              outputSummary: 'Stored manually entered document in IndexedDB.',
              status: 'completed'
            });
            showToast(lang === 'fa' ? 'سند ذخیره شد.' : 'Document saved to IndexedDB.');
            close();
            renderAfterFilter();
          });
        }
      });
    });
  };

  renderAfterFilter();
}
