/* YIIA — View 3: Autonomous Research Agent Workflow */

import { t } from './i18n.js';
import { downloadJson, escapeHtml, formatIsoTime } from './security.js';
import { runResearchSession } from './researchAgent.js';
import { showToast } from './toast.js';

let runningController = null;

function stageTone(status) {
  if (status === 'completed') return 'tone-supported';
  if (status === 'failed') return 'tone-contradicted';
  if (status === 'unavailable') return 'tone-partial';
  return 'tone-muted';
}

export function renderAgentView(container, store) {
  const lang = store.prefs.lang;
  const stageNames = t(lang, 'agent.stageNames');
  const activeSession =
    store.sessions.find((s) => s.id === store.selectedSessionId) || store.sessions[0] || null;
  const lmInfo = store.getLmConnectionInfo();
  const searchInfo = store.getSearchConnectionInfo();

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'agent.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'agent.subtitle'))}</p>
      </div>
      <div class="meta-line">
        <span class="tone-partial">${escapeHtml(lmInfo.adapterName)}</span>
        <span class="meta-sep">·</span>
        <span>${escapeHtml(searchInfo.providerName)}</span>
      </div>
    </div>

    <div class="panel" style="margin-bottom:24px;">
      <form id="agent-run-form" style="display:flex;flex-direction:column;gap:12px;">
        <label class="field">
          <span class="field-label">${escapeHtml(t(lang, 'agent.questionLabel'))}</span>
          <div class="command-form">
            <input
              type="text"
              id="agent-question-input"
              class="command-input"
              placeholder="${escapeHtml(t(lang, 'agent.questionPlaceholder'))}"
              required
            />
            <button type="submit" class="btn btn-primary" id="agent-start-btn">${escapeHtml(t(lang, 'agent.start'))}</button>
          </div>
        </label>
      </form>
    </div>

    <div class="split-grid-sidebar">
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'agent.sessions'))}</h3>
          <span class="mono" style="font-size:11px;color:var(--text-secondary);">${store.sessions.length}</span>
        </div>
        ${
          store.sessions.length === 0
            ? `<div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'home.noSessions'))}</p></div>`
            : `<div class="list-ledger">
                ${store.sessions
                  .map(
                    (s) => `
                  <button
                    type="button"
                    class="ledger-row"
                    style="display:block;width:100%;text-align:start;background:${activeSession?.id === s.id ? 'var(--bg-surface-2)' : 'transparent'};border:none;border-bottom:1px solid var(--border-hairline);padding:12px 10px;"
                    data-select-session="${escapeHtml(s.id)}"
                  >
                    <div style="font-size:13px;color:var(--text-primary);font-weight:500;line-height:1.4;">${escapeHtml(s.question)}</div>
                    <div class="meta-line" style="margin-top:6px;">
                      <span class="tabular">${escapeHtml(formatIsoTime(s.createdAt).slice(0, 16))}</span>
                      <span class="meta-sep">·</span>
                      <span class="${s.status === 'failed' ? 'tone-contradicted' : s.sampleData ? 'tone-partial' : 'tone-supported'}">${escapeHtml(s.status)}</span>
                    </div>
                  </button>`
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div style="display:flex;flex-direction:column;gap:20px;min-width:0;">
        ${
          !activeSession
            ? `<div class="panel"><div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'agent.noSessionSelected'))}</p></div></div>`
            : `
              <div class="panel">
                <div class="panel-header">
                  <div>
                    <h3 class="panel-title">${escapeHtml(activeSession.question)}</h3>
                    <div class="meta-line" style="margin-top:4px;">
                      <span class="mono">${escapeHtml(activeSession.id)}</span>
                      <span class="meta-sep">·</span>
                      <span>${escapeHtml(activeSession.provider)}</span>
                      <span class="meta-sep">·</span>
                      <span>${escapeHtml(activeSession.lmAdapter)}</span>
                    </div>
                  </div>
                  ${
                    activeSession.package
                      ? `<button type="button" class="btn btn-sm btn-accent-outline" id="agent-export-pkg">${escapeHtml(t(lang, 'agent.exportPackage'))}</button>`
                      : ''
                  }
                </div>

                ${
                  activeSession.subqueries?.length
                    ? `<div style="margin-bottom:16px;">
                        <div class="field-label" style="margin-bottom:6px;">${escapeHtml(lang === 'fa' ? 'زیرپرسش‌های تولیدشده' : 'Generated Subqueries')}</div>
                        <div class="meta-line">
                          ${activeSession.subqueries.map((sq, i) => `<span>${i + 1}. ${escapeHtml(sq)}</span>`).join('<span class="meta-sep">·</span>')}
                        </div>
                      </div>`
                    : ''
                }

                <div class="workflow-list">
                  ${(activeSession.stages || [])
                    .map(
                      (st) => `
                    <div class="workflow-step">
                      <div class="workflow-index">${String(st.step).padStart(2, '0')}</div>
                      <div>
                        <div class="workflow-name">${escapeHtml(stageNames[st.step - 1] || `Stage ${st.step}`)}</div>
                        <div class="workflow-detail">${escapeHtml(st.detail)}</div>
                      </div>
                      <div class="workflow-state ${stageTone(st.status)}">${escapeHtml(st.status)}</div>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>

              ${
                activeSession.package
                  ? `<div class="panel">
                      <div class="panel-header">
                        <h3 class="panel-title">${escapeHtml(t(lang, 'agent.packageTitle'))}</h3>
                        <span class="meta-line">${activeSession.package.sampleData ? `<span class="tone-partial">${escapeHtml(t(lang, 'common.sampleLabel'))}</span>` : ''}</span>
                      </div>
                      <p style="margin:0 0 14px;font-size:13.5px;color:#d6d6d6;line-height:1.9;white-space:pre-wrap;" dir="auto">${escapeHtml(activeSession.package.summary || '')}</p>
                      <pre class="code-block">${escapeHtml(JSON.stringify(activeSession.package, null, 2))}</pre>
                    </div>`
                  : ''
              }
            `
        }
      </div>
    </div>
  `;

  container.querySelectorAll('[data-select-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.selectedSessionId = btn.dataset.selectSession;
      renderAgentView(container, store);
    });
  });

  container.querySelector('#agent-export-pkg')?.addEventListener('click', () => {
    if (!activeSession?.package) return;
    downloadJson(`${activeSession.id}-package.json`, activeSession.package);
    showToast(lang === 'fa' ? 'بسته پژوهش صادر شد.' : 'Research package exported.');
  });

  container.querySelector('#agent-run-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = container.querySelector('#agent-question-input');
    const btn = container.querySelector('#agent-start-btn');
    const question = input?.value.trim();
    if (!question) return;

    if (runningController) runningController.abort();
    runningController = new AbortController();
    btn.disabled = true;

    try {
      const session = await runResearchSession(question, {
        signal: runningController.signal,
        onProgress: (partial) => {
          store.selectedSessionId = partial.id;
        }
      });
      store.selectedSessionId = session.id;
      showToast(lang === 'fa' ? 'گردش‌کار پژوهش تکمیل شد.' : 'Research workflow complete.');
    } catch (err) {
      showToast(err.message || 'Research session failed.', { type: 'error' });
    } finally {
      btn.disabled = false;
      renderAgentView(container, store);
    }
  });
}
