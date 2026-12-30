/* YIIA — View 7: Transparent Agent Activity Log */

import { t } from './i18n.js';
import { escapeHtml, formatIsoTime } from './security.js';
import { showToast } from './toast.js';

const viewState = {
  moduleFilter: 'all',
  sessionFilter: 'all'
};

export function renderActivityView(container, store) {
  const lang = store.prefs.lang;
  const modules = Array.from(new Set(store.activity.map((a) => a.module).filter(Boolean))).sort();
  const sessions = Array.from(new Set(store.activity.map((a) => a.sessionId).filter(Boolean))).sort();

  const filtered = store.activity.filter((ev) => {
    if (viewState.moduleFilter !== 'all' && ev.module !== viewState.moduleFilter) return false;
    if (viewState.sessionFilter !== 'all' && ev.sessionId !== viewState.sessionFilter) return false;
    return true;
  });

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'activity.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'activity.subtitle'))}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="btn btn-danger btn-sm" id="act-clear-btn">${escapeHtml(t(lang, 'activity.clearLog'))}</button>
      </div>
    </div>

    <div class="panel" style="margin-bottom:20px;">
      <div class="field-grid">
        <label class="field">
          <span class="field-label">${escapeHtml(t(lang, 'activity.filterModule'))}</span>
          <select id="act-module-filter" class="select">
            <option value="all" ${viewState.moduleFilter === 'all' ? 'selected' : ''}>${escapeHtml(t(lang, 'common.all'))}</option>
            ${modules
              .map((m) => `<option value="${escapeHtml(m)}" ${viewState.moduleFilter === m ? 'selected' : ''}>${escapeHtml(m)}</option>`)
              .join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">${escapeHtml(t(lang, 'activity.filterSession'))}</span>
          <select id="act-session-filter" class="select">
            <option value="all" ${viewState.sessionFilter === 'all' ? 'selected' : ''}>${escapeHtml(t(lang, 'common.all'))}</option>
            ${sessions
              .map((s) => `<option value="${escapeHtml(s)}" ${viewState.sessionFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`)
              .join('')}
          </select>
        </label>
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="panel"><div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'activity.empty'))}</p></div></div>`
        : `<div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Module</th>
                  <th>Event</th>
                  <th>Operation</th>
                  <th>Input</th>
                  <th>Output Summary</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map(
                    (ev) => `
                  <tr>
                    <td class="mono tabular" style="white-space:nowrap;font-size:11.5px;color:var(--text-secondary);">${escapeHtml(formatIsoTime(ev.timestamp))}</td>
                    <td class="mono" style="font-size:12px;">${escapeHtml(ev.module)}</td>
                    <td class="mono" style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(ev.eventType)}</td>
                    <td style="font-size:12.5px;">${escapeHtml(ev.operation)}</td>
                    <td style="font-size:12px;color:var(--text-secondary);max-width:220px;">${escapeHtml(ev.input || '—')}</td>
                    <td style="font-size:12px;max-width:280px;">
                      ${escapeHtml(ev.outputSummary || '')}
                      ${ev.error ? `<div class="tone-contradicted mono" style="font-size:11px;margin-top:4px;">${escapeHtml(ev.error)}</div>` : ''}
                    </td>
                    <td class="mono ${ev.status === 'failed' ? 'tone-contradicted' : ev.status === 'sample' ? 'tone-partial' : 'tone-supported'}" style="font-size:11.5px;white-space:nowrap;">${escapeHtml(ev.status)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
    }
  `;

  container.querySelector('#act-module-filter')?.addEventListener('change', (e) => {
    viewState.moduleFilter = e.target.value;
    renderActivityView(container, store);
  });
  container.querySelector('#act-session-filter')?.addEventListener('change', (e) => {
    viewState.sessionFilter = e.target.value;
    renderActivityView(container, store);
  });
  container.querySelector('#act-clear-btn')?.addEventListener('click', async () => {
    await store.clearActivityLog();
    showToast(lang === 'fa' ? 'گزارش فعالیت پاک شد.' : 'Activity log cleared.');
    renderActivityView(container, store);
  });
}
