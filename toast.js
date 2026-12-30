/* YIIA — Toast Notifications & Non-Blocking Modal Utility */

import { escapeHtml } from './security.js';

let toastContainer = null;

function ensureToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-stack';
    toastContainer.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function showToast(message, { type = 'info', durationMs = 3400 } = {}) {
  const wrap = ensureToastContainer();
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'toast-error' : ''}`;
  el.textContent = String(message || '');
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 160ms ease';
    setTimeout(() => el.remove(), 180);
  }, durationMs);
}

export function openModal({ title, bodyHtml, actionsHtml = '', onMount }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="panel-header">
        <h3 class="panel-title">${escapeHtml(title)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-modal-close>✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${actionsHtml ? `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px;padding-top:14px;border-top:1px solid var(--border-hairline);">${actionsHtml}</div>` : ''}
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-modal-close]')) {
      close();
    }
  });

  document.body.appendChild(backdrop);
  if (onMount) onMount(backdrop, close);
  return close;
}
