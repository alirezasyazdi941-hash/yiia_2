/* YIIA — View 1: Intelligence Command Center */

import { t } from './i18n.js';
import { escapeHtml, formatIsoTime } from './security.js';
import { navigateTo } from './router.js';
import { runResearchSession } from './researchAgent.js';
import { showToast } from './toast.js';

export function renderIntelligenceView(container, store) {
  const lang = store.prefs.lang;
  const searchInfo = store.getSearchConnectionInfo();
  const lmInfo = store.getLmConnectionInfo();
  const hasSample = store.sources.some((s) => s.sampleData) || store.claims.some((c) => c.sampleData);

  const recentSessions = store.sessions.slice(0, 5);
  const recentActivity = store.activity.slice(0, 6);

  const samplePrompts = lang === 'fa'
    ? [
        'آیا router z-loss باعث پایداری آموزش مدل‌های MoE می‌شود؟',
        'چه روش‌هایی برای تفکیک منابع مستقل از بازنشر در شواهد علمی وجود دارد؟',
        'محدودیت‌های ذخیره‌سازی IndexedDB در iPhone Safari چیست؟'
      ]
    : [
        'Does router z-loss stabilize sparse Mixture-of-Experts training?',
        'How should independent sources be separated from syndicated copies?',
        'What are IndexedDB persistence constraints on iPhone Safari?'
      ];

  container.innerHTML = `
    <section class="command-hero">
      <div class="meta-line" style="margin-bottom:12px;">
        <span>${escapeHtml(t(lang, 'brandFull'))}</span>
        <span class="meta-sep">·</span>
        <span class="tone-partial">${escapeHtml(t(lang, searchInfo.labelKey))}</span>
        ${hasSample ? `<span class="meta-sep">·</span><span>${escapeHtml(t(lang, 'common.sampleLabel'))}</span>` : ''}
      </div>
      <h2 class="command-headline">${escapeHtml(t(lang, 'home.headline'))}</h2>
      <p class="command-lead">${escapeHtml(t(lang, 'home.lead'))}</p>

      <form class="command-form" id="home-command-form">
        <input
          type="text"
          id="home-command-input"
          class="command-input"
          placeholder="${escapeHtml(t(lang, 'home.commandPlaceholder'))}"
          autocomplete="off"
          required
        />
        <button type="submit" class="btn btn-primary" id="home-command-submit">
          ${escapeHtml(t(lang, 'home.startResearch'))}
        </button>
      </form>

      <div class="prompt-links">
        <span style="color:var(--text-tertiary);">${escapeHtml(t(lang, 'home.quickPromptsLabel'))}</span>
        ${samplePrompts
          .map(
            (p) =>
              `<button type="button" class="prompt-link" data-quick-prompt="${escapeHtml(p)}">${escapeHtml(p)}</button>`
          )
          .join('')}
      </div>
    </section>

    <section class="stats-strip" style="margin-bottom:24px;">
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.statusAgent'))}</div>
        <div class="stat-value stat-value-text tone-partial">${escapeHtml(t(lang, lmInfo.labelKey))}</div>
        <div class="stat-note">${escapeHtml(lmInfo.adapterName)}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.statusInternet'))}</div>
        <div class="stat-value stat-value-text ${store.online ? 'tone-supported' : 'tone-contradicted'}">
          ${escapeHtml(store.online ? t(lang, 'status.onlineBrowser') : t(lang, 'status.offline'))}
        </div>
        <div class="stat-note">${escapeHtml(lang === 'fa' ? 'درخواست مستقیم مرورگر محدود به CORS' : 'Direct browser fetch subject to CORS')}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.statusSearch'))}</div>
        <div class="stat-value stat-value-text tone-partial">${escapeHtml(t(lang, searchInfo.labelKey))}</div>
        <div class="stat-note">${escapeHtml(searchInfo.providerName)}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.statusSync'))}</div>
        <div class="stat-value stat-value-text tabular" style="font-family:var(--font-mono);font-size:12px;">
          ${escapeHtml(store.prefs.lastSyncAt ? formatIsoTime(store.prefs.lastSyncAt) : '—')}
        </div>
        <div class="stat-note">${escapeHtml(lang === 'fa' ? 'ذخیره‌سازی محلی IndexedDB' : 'Local IndexedDB store')}</div>
      </div>
    </section>

    <section class="stats-strip" style="margin-bottom:28px;">
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.metricSessions'))}</div>
        <div class="stat-value">${store.sessions.length}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.metricDocuments'))}</div>
        <div class="stat-value">${store.sources.length}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.metricSources'))}</div>
        <div class="stat-value">${store.sources.filter((s) => s.url).length}</div>
      </div>
      <div class="stat-cell">
        <div class="stat-label">${escapeHtml(t(lang, 'home.metricEvidence'))}</div>
        <div class="stat-value">${store.claims.length}</div>
      </div>
    </section>

    <div class="split-grid">
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'home.recentHistory'))}</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="agent">${escapeHtml(t(lang, 'nav.agent'))}</button>
        </div>
        ${
          recentSessions.length === 0
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'home.noSessions'))}</p></div>`
            : `<div class="list-ledger">
                ${recentSessions
                  .map(
                    (s) => `
                  <div class="ledger-row">
                    <div style="display:flex;justify-content:space-between;gap:12px;align-items:start;">
                      <div class="ledger-row-title">${escapeHtml(s.question)}</div>
                      <button type="button" class="btn btn-sm" data-open-session="${escapeHtml(s.id)}">${escapeHtml(t(lang, 'common.inspect'))}</button>
                    </div>
                    <div class="meta-line" style="margin-top:6px;">
                      <span class="tabular">${escapeHtml(formatIsoTime(s.createdAt))}</span>
                      <span class="meta-sep">·</span>
                      <span>${escapeHtml(s.provider)}</span>
                      <span class="meta-sep">·</span>
                      <span class="${s.sampleData ? 'tone-partial' : 'tone-accent'}">${escapeHtml(s.status)}</span>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'home.recentActivity'))}</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="activity">${escapeHtml(t(lang, 'nav.activity'))}</button>
        </div>
        ${
          recentActivity.length === 0
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'activity.empty'))}</p></div>`
            : `<div class="list-ledger">
                ${recentActivity
                  .map(
                    (ev) => `
                  <div class="ledger-row">
                    <div style="display:flex;justify-content:space-between;gap:8px;">
                      <span style="font-size:12.5px;color:var(--text-primary);font-weight:500;">${escapeHtml(ev.operation)}</span>
                      <span class="mono ${ev.status === 'failed' ? 'tone-contradicted' : ev.status === 'sample' ? 'tone-partial' : 'tone-muted'}" style="font-size:11px;">${escapeHtml(ev.status)}</span>
                    </div>
                    <div class="meta-line" style="margin-top:4px;">
                      <span>${escapeHtml(ev.module)}</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(formatIsoTime(ev.timestamp))}</span>
                    </div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">${escapeHtml(ev.outputSummary)}</div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
  });

  container.querySelectorAll('[data-open-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.selectedSessionId = btn.dataset.openSession;
      navigateTo('agent');
    });
  });

  container.querySelectorAll('[data-quick-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = container.querySelector('#home-command-input');
      if (input) {
        input.value = btn.dataset.quickPrompt;
        input.focus();
      }
    });
  });

  const form = container.querySelector('#home-command-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = container.querySelector('#home-command-input');
      const submit = container.querySelector('#home-command-submit');
      const question = input?.value.trim();
      if (!question) return;
      submit.disabled = true;
      try {
        const session = await runResearchSession(question);
        store.selectedSessionId = session.id;
        showToast(lang === 'fa' ? 'جلسه پژوهش ثبت شد.' : 'Research session completed and stored.');
        navigateTo('agent');
      } catch (err) {
        showToast(err.message || 'Research session failed.', { type: 'error' });
      } finally {
        submit.disabled = false;
      }
    });
  }
}
