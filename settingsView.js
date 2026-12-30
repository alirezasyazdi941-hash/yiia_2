/* YIIA — View 8: Settings, Adapters, Backups & PWA Install */

import { t } from './i18n.js';
import { downloadJson, escapeHtml, fetchWithTimeout, sanitizeUrl } from './security.js';
import { exportBackup, importBackup, isUsingFallback } from './database.js';
import { YAZDI_LM_SCHEMA_VERSION } from './yazdiLmAdapter.js';
import { getInstallState, triggerPwaInstall } from './pwa.js';
import { openModal, showToast } from './toast.js';

export function renderSettingsView(container, store) {
  const lang = store.prefs.lang;
  const install = getInstallState();

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-heading">${escapeHtml(t(lang, 'settings.title'))}</h2>
        <p class="section-subtitle">${escapeHtml(t(lang, 'settings.subtitle'))}</p>
      </div>
    </div>

    <div class="split-grid-equal" style="margin-bottom:20px;">
      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'settings.appearance'))}</h3>
        </div>
        <div class="field">
          <span class="field-label">${escapeHtml(t(lang, 'common.language'))}</span>
          <div class="segmented" style="width:fit-content;">
            <button type="button" class="seg-btn ${lang === 'en' ? 'active' : ''}" data-set-lang="en">English (LTR)</button>
            <button type="button" class="seg-btn ${lang === 'fa' ? 'active' : ''}" data-set-lang="fa">فارسی (RTL)</button>
          </div>
        </div>

        <div class="divider-line"></div>

        <div class="panel-header" style="margin-top:4px;">
          <h3 class="panel-title">${escapeHtml(t(lang, 'settings.pwa'))}</h3>
        </div>
        <div class="meta-line" style="margin-bottom:12px;">
          <span>${escapeHtml(install.isInstalled ? 'Installed (standalone)' : 'Browser mode')}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(isUsingFallback() ? 'Memory fallback' : 'IndexedDB active')}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            install.isInstallable
              ? `<button type="button" class="btn btn-accent-outline" id="settings-pwa-install">${escapeHtml(t(lang, 'common.installApp'))}</button>`
              : install.isIOS
                ? `<button type="button" class="btn btn-accent-outline" id="settings-ios-guide">${escapeHtml(t(lang, 'common.installIos'))}</button>`
                : `<span style="font-size:12px;color:var(--text-secondary);">${escapeHtml(lang === 'fa' ? 'سرویس‌ورکر فعال است. از منوی مرورگر برای افزودن به صفحه اصلی استفاده کنید.' : 'Service worker registered. Use your browser menu to install or open offline.')}</span>`
          }
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'settings.backup'))}</h3>
        </div>
        <p style="margin:0 0 14px;font-size:12.5px;color:var(--text-secondary);">
          ${escapeHtml(lang === 'fa' ? 'تمام اسناد، ادعاها، جلسات و گزارش‌ها در IndexedDB محلی نگهداری می‌شوند.' : 'All documents, claims, sessions, and activity logs persist in local IndexedDB. Export portable JSON snapshots anytime.')}
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-accent-outline" id="settings-export-btn">${escapeHtml(t(lang, 'common.export'))}</button>
          <label class="btn" style="cursor:pointer;">
            ${escapeHtml(t(lang, 'settings.restoreBtn'))}
            <input type="file" id="settings-restore-input" accept=".json,application/json" hidden />
          </label>
          <button type="button" class="btn" id="settings-reset-sample-btn">${escapeHtml(t(lang, 'settings.resetSampleBtn'))}</button>
          <button type="button" class="btn btn-danger" id="settings-clear-db-btn">${escapeHtml(t(lang, 'settings.clearAllBtn'))}</button>
        </div>
      </section>
    </div>

    <div class="split-grid-equal" style="margin-bottom:20px;">
      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'settings.searchAdapter'))}</h3>
        </div>
        <div class="notice" style="margin-bottom:14px;">
          ${escapeHtml(t(lang, 'settings.endpointNote'))}
        </div>
        <form id="settings-search-form" style="display:flex;flex-direction:column;gap:12px;">
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'search.provider'))}</span>
            <select class="select" name="activeSearchProvider">
              <option value="fusion" ${store.prefs.activeSearchProvider === 'fusion' ? 'selected' : ''}>Fusion Search — Wikipedia + Crossref + Library (live)</option>
              <option value="mock" ${store.prefs.activeSearchProvider === 'mock' ? 'selected' : ''}>MockSearchProvider (DEMO / NOT CONNECTED)</option>
              <option value="http" ${store.prefs.activeSearchProvider === 'http' ? 'selected' : ''}>HttpSearchAdapter (External Proxy)</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Adapter Target</span>
            <select class="select" name="externalSearchVendor">
              <option value="brave" ${store.prefs.externalSearchVendor === 'brave' ? 'selected' : ''}>Brave Search (via proxy)</option>
              <option value="exa" ${store.prefs.externalSearchVendor === 'exa' ? 'selected' : ''}>Exa (via proxy)</option>
              <option value="tavily" ${store.prefs.externalSearchVendor === 'tavily' ? 'selected' : ''}>Tavily (via proxy)</option>
              <option value="custom" ${store.prefs.externalSearchVendor === 'custom' ? 'selected' : ''}>Custom JSON Endpoint</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Proxy Endpoint URL (no secrets in browser)</span>
            <input type="url" class="input" name="externalSearchEndpoint" value="${escapeHtml(store.prefs.externalSearchEndpoint)}" placeholder="https://proxy.example.org/yiia/search" />
          </label>
          <div style="display:flex;gap:8px;">
            <button type="submit" class="btn btn-accent-outline">${escapeHtml(t(lang, 'common.save'))}</button>
            <button type="button" class="btn" id="settings-test-search">${escapeHtml(t(lang, 'settings.testEndpoint'))}</button>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${escapeHtml(t(lang, 'settings.lmAdapter'))}</h3>
          <span class="mono" style="font-size:11px;color:var(--text-secondary);">${escapeHtml(YAZDI_LM_SCHEMA_VERSION)}</span>
        </div>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-secondary);">
          ${escapeHtml(lang === 'fa' ? 'در نبود نقطه پایانی، Alireza Yazdi LM روی همین دستگاه اجرا می‌شود. شواهد نقل مستقیم‌اند و پاسخ مدل استناد ندارد و باید بررسی شود.' : 'Without a configured endpoint, Alireza Yazdi LM runs on this device. Evidence is quoted verbatim; the model answer is uncited and must be checked.')}
        </p>
        <form id="settings-lm-form" style="display:flex;flex-direction:column;gap:12px;">
          <label class="field">
            <span class="field-label">Yazdi LM HTTP Gateway URL</span>
            <input type="url" class="input" name="yazdiLmEndpoint" value="${escapeHtml(store.prefs.yazdiLmEndpoint)}" placeholder="https://lm.example.org/yiia/v1/adapter" />
          </label>
          <label class="field">
            <span class="field-label">${escapeHtml(t(lang, 'settings.timeoutLabel'))}</span>
            <input type="number" class="input tabular" name="requestTimeoutMs" min="2000" max="30000" step="500" value="${escapeHtml(store.prefs.requestTimeoutMs)}" />
          </label>
          <div style="display:flex;gap:8px;">
            <button type="submit" class="btn btn-accent-outline">${escapeHtml(t(lang, 'common.save'))}</button>
          </div>
        </form>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updatePrefs({ lang: btn.dataset.setLang });
      showToast(btn.dataset.setLang === 'fa' ? 'زبان به فارسی (RTL) تغییر کرد.' : 'Switched to English (LTR).');
    });
  });

  container.querySelector('#settings-pwa-install')?.addEventListener('click', async () => {
    await triggerPwaInstall();
    renderSettingsView(container, store);
  });

  container.querySelector('#settings-ios-guide')?.addEventListener('click', () => {
    openModal({
      title: lang === 'fa' ? 'نصب در آیفون و آیپد' : 'Install on iPhone / iPad',
      bodyHtml: `<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.7;">
        ${lang === 'fa'
          ? '۱. در نوار ابزار Safari روی دکمه Share ضربه بزنید.<br/>۲. گزینه Add to Home Screen را انتخاب کنید.'
          : '1. Tap the <strong>Share</strong> button in the Safari toolbar.<br/>2. Scroll down and tap <strong>Add to Home Screen</strong>.'}
      </p>`,
      actionsHtml: `<button type="button" class="btn" data-modal-close>${escapeHtml(t(lang, 'common.close'))}</button>`
    });
  });

  container.querySelector('#settings-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const endpoint = String(fd.get('externalSearchEndpoint') || '').trim();
    if (endpoint && !sanitizeUrl(endpoint)) {
      showToast('Endpoint must start with http:// or https://', { type: 'error' });
      return;
    }
    store.updatePrefs({
      activeSearchProvider: String(fd.get('activeSearchProvider')),
      externalSearchVendor: String(fd.get('externalSearchVendor')),
      externalSearchEndpoint: endpoint
    });
    showToast(lang === 'fa' ? 'تنظیمات آداپتور جستجو ذخیره شد.' : 'Search adapter settings saved.');
  });

  container.querySelector('#settings-test-search')?.addEventListener('click', async () => {
    const endpoint = store.prefs.externalSearchEndpoint.trim();
    if (!endpoint) {
      showToast('No proxy endpoint URL configured.', { type: 'error' });
      return;
    }
    try {
      const res = await fetchWithTimeout(endpoint, { method: 'OPTIONS' }, store.prefs.requestTimeoutMs);
      showToast(`Endpoint reachable (HTTP ${res.status}).`);
    } catch (err) {
      showToast(`Endpoint test failed: ${err.message}`, { type: 'error' });
    }
  });

  container.querySelector('#settings-lm-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const endpoint = String(fd.get('yazdiLmEndpoint') || '').trim();
    if (endpoint && !sanitizeUrl(endpoint)) {
      showToast('Endpoint must start with http:// or https://', { type: 'error' });
      return;
    }
    store.updatePrefs({
      yazdiLmEndpoint: endpoint,
      requestTimeoutMs: Number(fd.get('requestTimeoutMs') || 8000)
    });
    showToast(lang === 'fa' ? 'تنظیمات آداپتور یزدی ذخیره شد.' : 'Yazdi LM adapter settings saved.');
  });

  container.querySelector('#settings-export-btn')?.addEventListener('click', async () => {
    const payload = await exportBackup();
    downloadJson(`yiia-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
    store.updatePrefs({ lastSyncAt: new Date().toISOString() });
    await store.logActivity({
      module: 'settings',
      eventType: 'BACKUP_EXPORTED',
      operation: 'exportBackup()',
      input: 'all stores',
      outputSummary: `Exported ${payload.sources.length} sources, ${payload.claims.length} claims, ${payload.sessions.length} sessions.`,
      status: 'completed'
    });
    showToast(lang === 'fa' ? 'فایل پشتیبان دانلود شد.' : 'JSON backup exported.');
  });

  container.querySelector('#settings-restore-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const counts = await importBackup(json, { replace: true });
      await store.reloadAll();
      store.updatePrefs({ lastSyncAt: new Date().toISOString() });
      await store.logActivity({
        module: 'settings',
        eventType: 'BACKUP_RESTORED',
        operation: 'importBackup()',
        input: file.name,
        outputSummary: `Restored ${counts.sources} sources, ${counts.claims} claims, ${counts.sessions} sessions.`,
        status: 'completed'
      });
      showToast(`Restored ${counts.sources} sources and ${counts.claims} claims.`);
    } catch (err) {
      showToast(`Backup restore failed: ${err.message}`, { type: 'error' });
    }
    renderSettingsView(container, store);
  });

  container.querySelector('#settings-reset-sample-btn')?.addEventListener('click', async () => {
    await store.restoreSampleData();
    showToast(lang === 'fa' ? 'داده نمونه بازیابی شد.' : 'Sample demonstration dataset restored.');
    renderSettingsView(container, store);
  });

  container.querySelector('#settings-clear-db-btn')?.addEventListener('click', () => {
    openModal({
      title: t(lang, 'settings.clearAllBtn'),
      bodyHtml: `<p style="font-size:13.5px;color:var(--text-secondary);">
        ${lang === 'fa'
          ? 'تمام اسناد، ادعاها، جلسات و گزارش‌های محلی IndexedDB حذف می‌شوند. آیا مطمئن هستید؟'
          : 'This permanently deletes all local sources, claims, sessions, and activity logs from IndexedDB.'}
      </p>`,
      actionsHtml: `
        <button type="button" class="btn" data-modal-close>${escapeHtml(t(lang, 'common.cancel'))}</button>
        <button type="button" class="btn btn-danger" id="confirm-wipe-db">${escapeHtml(t(lang, 'common.delete'))}</button>
      `,
      onMount: (backdrop, close) => {
        backdrop.querySelector('#confirm-wipe-db')?.addEventListener('click', async () => {
          await store.wipeDatabase();
          showToast(lang === 'fa' ? 'پایگاه داده محلی پاک شد.' : 'Local IndexedDB cleared.');
          close();
          renderSettingsView(container, store);
        });
      }
    });
  });
}
