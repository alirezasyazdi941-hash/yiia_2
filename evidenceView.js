/* YIIA — View 5: Evidence Lab */

import { t } from './i18n.js';
import { escapeHtml, formatIsoDate, safeId, sanitizeUrl } from './security.js';
import {
  countIndependentSources,
  detectDuplicateClaim,
  EVIDENCE_STATUSES,
  statusToneClass
} from './evidenceModel.js';
import { navigateTo } from './router.js';
import { openModal, showToast } from './toast.js';

const viewState = {
  filterStatus: 'ALL',
  search: ''
};

export function renderEvidenceView(container, store) {
  const lang = store.prefs.lang;
  const sourceById = new Map(store.sources.map((s) => [s.id, s]));

  const filtered = store.claims.filter((c) => {
    if (viewState.filterStatus !== 'ALL' && c.verification_status !== viewState.filterStatus) {
      return false;
    }
    if (!viewState.search.trim()) return true;
    const q = viewState.search.toLowerCase();
    return [c.subject, c.predicate, c.object, c.evidence_text, c.source_id]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'evidence.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'evidence.subtitle'))}</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="btn btn-accent-outline" id="ev-add-claim-btn">${escapeHtml(t(lang, 'evidence.newClaim'))}</button>
      </div>
    </div>

    <div class="notice" style="margin-bottom:20px;">
      ${escapeHtml(t(lang, 'evidence.schemaNote'))}
    </div>

    <div class="panel" style="margin-bottom:20px;display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
        <input
          type="text"
          id="ev-search-input"
          class="input"
          style="max-width:340px;"
          value="${escapeHtml(viewState.search)}"
          placeholder="${escapeHtml(t(lang, 'common.search'))}…"
        />
        <div class="segmented" role="tablist" aria-label="${escapeHtml(t(lang, 'evidence.filterStatus'))}">
          <button type="button" class="seg-btn ${viewState.filterStatus === 'ALL' ? 'active' : ''}" data-ev-filter="ALL">${escapeHtml(t(lang, 'common.all'))}</button>
          ${EVIDENCE_STATUSES.map(
            (st) =>
              `<button type="button" class="seg-btn ${viewState.filterStatus === st ? 'active' : ''}" data-ev-filter="${st}">${st}</button>`
          ).join('')}
        </div>
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="panel"><div class="empty-state"><p class="empty-state-desc">${escapeHtml(t(lang, 'common.noResults'))}</p></div></div>`
        : `<div class="list-ledger">
            ${filtered
              .map((claim) => {
                const src = sourceById.get(claim.source_id);
                const safeHref = src ? sanitizeUrl(src.url) : null;
                const indep = countIndependentSources(
                  claim.supporting_source_ids?.length ? claim.supporting_source_ids : [claim.source_id],
                  store.sources
                );
                const contra = countIndependentSources(claim.contradicting_source_ids || [], store.sources);
                return `
                  <article class="panel" style="margin-bottom:14px;">
                    <div style="display:flex;justify-content:space-between;gap:16px;align-items:start;flex-wrap:wrap;">
                      <div style="min-width:0;flex:1;">
                        <div class="meta-line" style="margin-bottom:6px;">
                          <span class="mono ${statusToneClass(claim.verification_status)}">${escapeHtml(claim.verification_status)}</span>
                          <span class="meta-sep">·</span>
                          <span class="mono">${escapeHtml(claim.id)}</span>
                          ${claim.sampleData ? `<span class="meta-sep">·</span><span class="tone-partial">${escapeHtml(t(lang, 'common.sampleLabel'))}</span>` : ''}
                        </div>
                        <h3 style="margin:0 0 8px;font-size:16px;font-weight:500;color:var(--text-primary);">
                          ${escapeHtml(claim.subject)}
                          <span class="mono" style="color:var(--accent);font-size:13px;padding-inline:6px;">${escapeHtml(claim.predicate)}</span>
                          ${escapeHtml(claim.object)}
                        </h3>
                      </div>

                      <div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">
                        <select class="select" style="width:auto;min-width:190px;" data-status-select="${escapeHtml(claim.id)}" aria-label="${escapeHtml(t(lang, 'evidence.updateStatus'))}">
                          ${EVIDENCE_STATUSES.map(
                            (st) => `<option value="${st}" ${claim.verification_status === st ? 'selected' : ''}>${st}</option>`
                          ).join('')}
                        </select>
                        <button type="button" class="btn btn-ghost btn-sm" data-delete-claim="${escapeHtml(claim.id)}">${escapeHtml(t(lang, 'common.delete'))}</button>
                      </div>
                    </div>

                    <p style="margin:10px 0 12px;padding:12px 14px;background:var(--bg-void);border:1px solid var(--border-hairline);border-radius:var(--r-sm);font-size:13px;color:#d6d6d6;line-height:1.6;">
                      “${escapeHtml(claim.evidence_text)}”
                    </p>

                    <div class="meta-line">
                      <span>${escapeHtml(t(lang, 'evidence.source'))}:
                        ${
                          src
                            ? `<button type="button" class="prompt-link" style="color:var(--accent);" data-open-source="${escapeHtml(src.id)}">${escapeHtml(src.title)}</button>`
                            : escapeHtml(claim.source_id)
                        }
                      </span>
                      ${safeHref ? `<span class="meta-sep">·</span><a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'common.openSource'))}</a>` : ''}
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(lang === 'fa' ? 'تاریخ سند' : 'Doc Date')}: ${escapeHtml(claim.document_date || t(lang, 'common.dateUnknown'))}</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(lang === 'fa' ? 'بازیابی' : 'Retrieved')}: ${escapeHtml(formatIsoDate(claim.retrieved_at))}</span>
                      ${src?.author ? `<span class="meta-sep">·</span><span>${escapeHtml(src.author)}</span>` : ''}
                      ${src?.publisher ? `<span class="meta-sep">·</span><span>${escapeHtml(src.publisher)}</span>` : ''}
                    </div>

                    <div class="meta-line" style="margin-top:8px;">
                      <span class="tabular">${escapeHtml(t(lang, 'evidence.supporting'))}: ${indep.independentCount} independent / ${indep.syndicatedCount} syndicated</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular ${contra.independentCount > 0 ? 'tone-contradicted' : ''}">${escapeHtml(t(lang, 'evidence.contradicting'))}: ${contra.independentCount} independent</span>
                      <span class="meta-sep">·</span>
                      <span>${src?.isSyndicated ? escapeHtml(t(lang, 'evidence.syndicated')) : escapeHtml(t(lang, 'evidence.independent'))}</span>
                    </div>
                  </article>`;
              })
              .join('')}
          </div>`
    }
  `;

  container.querySelector('#ev-search-input')?.addEventListener('input', (e) => {
    viewState.search = e.target.value;
    renderEvidenceView(container, store);
  });

  container.querySelectorAll('[data-ev-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.filterStatus = btn.dataset.evFilter;
      renderEvidenceView(container, store);
    });
  });

  container.querySelectorAll('[data-open-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.selectedSourceId = btn.dataset.openSource;
      navigateTo('library');
    });
  });

  container.querySelectorAll('[data-status-select]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = sel.dataset.statusSelect;
      const claim = store.claims.find((c) => c.id === id);
      if (!claim) return;
      const prev = claim.verification_status;
      const updated = { ...claim, verification_status: sel.value };
      await store.saveClaim(updated);
      await store.logActivity({
        module: 'evidence',
        eventType: 'EVIDENCE_STATUS_UPDATED',
        operation: 'updateClaimStatus()',
        input: `${claim.id}: ${prev} -> ${sel.value}`,
        outputSummary: `Verification status changed to ${sel.value}.`,
        status: 'completed'
      });
      showToast(`${claim.id} → ${sel.value}`);
      renderEvidenceView(container, store);
    });
  });

  container.querySelectorAll('[data-delete-claim]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.deleteClaim;
      await store.removeClaim(id);
      await store.logActivity({
        module: 'evidence',
        eventType: 'CLAIM_DELETED',
        operation: 'removeClaim()',
        input: id,
        outputSummary: 'Removed claim record from IndexedDB.',
        status: 'completed'
      });
      renderEvidenceView(container, store);
    });
  });

  container.querySelector('#ev-add-claim-btn')?.addEventListener('click', () => {
    const sourceOptions = store.sources
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`)
      .join('');

    openModal({
      title: t(lang, 'evidence.newClaim'),
      bodyHtml: `
        <form id="modal-claim-form" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field-grid">
            <label class="field">
              <span class="field-label">${escapeHtml(t(lang, 'evidence.subject'))}</span>
              <input class="input" name="subject" required placeholder="e.g. Router z-loss" />
            </label>
            <label class="field">
              <span class="field-label">${escapeHtml(t(lang, 'evidence.predicate'))}</span>
              <input class="input" name="predicate" required placeholder="e.g. reduces" />
            </label>
          </div>
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'evidence.object'))}</span>
            <input class="input" name="object" required placeholder="e.g. logit divergence" />
          </label>
          <div class="field-grid">
            <label class="field">
              <span class="field-label">${escapeHtml(t(lang, 'evidence.source'))}</span>
              <select class="select" name="source_id" required>
                ${sourceOptions || `<option value="unlinked">No source in library</option>`}
              </select>
            </label>
            <label class="field">
              <span class="field-label">${escapeHtml(t(lang, 'evidence.statusLabel'))}</span>
              <select class="select" name="verification_status">
                ${EVIDENCE_STATUSES.map((st) => `<option value="${st}">${st}</option>`).join('')}
              </select>
            </label>
          </div>
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'evidence.passage'))}</span>
            <textarea class="textarea" name="evidence_text" required placeholder="Quote the exact passage supporting or contradicting the claim…"></textarea>
          </label>
        </form>
      `,
      actionsHtml: `
        <button type="button" class="btn" data-modal-close>${escapeHtml(t(lang, 'common.cancel'))}</button>
        <button type="submit" form="modal-claim-form" class="btn btn-accent-outline">${escapeHtml(t(lang, 'common.save'))}</button>
      `,
      onMount: (backdrop, close) => {
        backdrop.querySelector('#modal-claim-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const src = sourceById.get(String(fd.get('source_id')));
          const claim = {
            id: safeId('clm'),
            subject: String(fd.get('subject')).trim(),
            predicate: String(fd.get('predicate')).trim(),
            object: String(fd.get('object')).trim(),
            source_id: String(fd.get('source_id')),
            evidence_text: String(fd.get('evidence_text')).trim(),
            document_date: src?.publishedAt || null,
            retrieved_at: new Date().toISOString(),
            confidence: null,
            verification_status: String(fd.get('verification_status') || 'UNVERIFIED'),
            supporting_source_ids: [String(fd.get('source_id'))],
            contradicting_source_ids: [],
            sampleData: false
          };

          const dup = detectDuplicateClaim(store.claims, claim);
          await store.saveClaim(claim);
          await store.logActivity({
            module: 'evidence',
            eventType: 'CLAIM_CREATED',
            operation: 'saveClaim()',
            input: `${claim.subject} ${claim.predicate} ${claim.object}`,
            outputSummary: dup ? `Saved (duplicate triple warning matches ${dup.id}).` : 'Saved new claim record.',
            status: 'completed'
          });
          showToast(
            dup
              ? `Claim saved (matches existing triple ${dup.id}).`
              : lang === 'fa' ? 'ادعا ثبت شد.' : 'Claim added to Evidence Lab.'
          );
          close();
          renderEvidenceView(container, store);
        });
      }
    });
  });
}
