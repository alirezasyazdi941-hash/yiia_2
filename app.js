/* YIIA — Yazdi Internet Intelligence Agent (Main Bootstrapper)
 * Pure HTML5, CSS3, Vanilla JavaScript (ES Modules). Zero build requirement.
 */

import { t } from './i18n.js';
import { bindRouter, navigateTo } from './router.js';
import { store } from './state.js';
import { escapeHtml } from './security.js';
import { getInstallState, initPwa, subscribeInstallState, triggerPwaInstall } from './pwa.js';
import { ICONS } from './icons.js';
import { openModal } from './toast.js';

const ALL_NAV = [
  { id: 'intelligence', key: 'nav.intelligence', icon: ICONS.intelligence },
  { id: 'chat', key: 'nav.chat', icon: ICONS.chat },
  { id: 'search', key: 'nav.search', icon: ICONS.search },
  { id: 'agent', key: 'nav.agent', icon: ICONS.agent },
  { id: 'explorer', key: 'nav.explorer', icon: ICONS.explorer },
  { id: 'evidence', key: 'nav.evidence', icon: ICONS.evidence },
  { id: 'library', key: 'nav.library', icon: ICONS.library },
  { id: 'activity', key: 'nav.activity', icon: ICONS.activity },
  { id: 'reminders', key: 'nav.reminders', icon: ICONS.activity },
  { id: 'settings', key: 'nav.settings', icon: ICONS.settings }
];

const MOBILE_PRIMARY = ['intelligence', 'chat', 'search', 'agent'];

const viewLoaders = {
  intelligence: () => import('./intelligenceView.js').then((m) => m.renderIntelligenceView),
  chat: () => import('./chatView.js').then((m) => m.renderChatView),
  search: () => import('./searchView.js').then((m) => m.renderSearchView),
  agent: () => import('./agentView.js').then((m) => m.renderAgentView),
  explorer: () => import('./explorerView.js').then((m) => m.renderExplorerView),
  evidence: () => import('./evidenceView.js').then((m) => m.renderEvidenceView),
  library: () => import('./libraryView.js').then((m) => m.renderLibraryView),
  activity: () => import('./activityView.js').then((m) => m.renderActivityView),
  reminders: () => import('./remindersView.js').then((m) => m.renderRemindersView),
  settings: () => import('./settingsView.js').then((m) => m.renderSettingsView)
};

let mobileDrawerOpen = false;
let renderSeq = 0;

function renderShell(root) {
  const lang = store.prefs.lang;
  const activeRoute = store.activeRoute;
  const install = getInstallState();
  const searchInfo = store.getSearchConnectionInfo();
  const activeNavObj = ALL_NAV.find((n) => n.id === activeRoute) || ALL_NAV[0];

  root.innerHTML = `
    <div class="app-shell">
      <aside class="nav-rail" aria-label="Workspace navigation">
        <div class="rail-brand">
          ${ICONS.brandMark}
          <span class="rail-wordmark">${escapeHtml(t(lang, 'brand'))}</span>
          <span class="rail-version">${escapeHtml(t(lang, 'version'))}</span>
        </div>

        <nav class="rail-nav">
          ${ALL_NAV.map(
            (item) => `
              <button
                type="button"
                class="nav-item ${activeRoute === item.id ? 'active' : ''}"
                data-route="${item.id}"
                aria-current="${activeRoute === item.id ? 'page' : 'false'}"
              >
                ${item.icon}
                <span>${escapeHtml(t(lang, item.key))}</span>
              </button>
            `
          ).join('')}
        </nav>

        <div class="rail-footer">
          <div class="rail-meta">
            <span>${escapeHtml(t(lang, 'home.statusSearch'))}</span>
            <span class="tone-partial" style="font-size:10px;">${escapeHtml({ demo: 'DEMO', fusion: 'LIVE' }[searchInfo.mode] || 'CFG')}</span>
          </div>
          <div class="rail-control-row">
            <button type="button" class="btn btn-sm btn-ghost" id="rail-lang-toggle" style="width:100%;justify-content:space-between;">
              <span>${escapeHtml(lang === 'en' ? 'فارسی (RTL)' : 'English (LTR)')}</span>
              <span class="mono" style="font-size:10.5px;color:var(--text-tertiary);">${lang === 'en' ? 'FA' : 'EN'}</span>
            </button>
          </div>
          ${
            install.isInstallable
              ? `<button type="button" class="btn btn-sm btn-accent-outline" id="rail-install-btn">${escapeHtml(t(lang, 'common.installApp'))}</button>`
              : ''
          }
        </div>
      </aside>

      <div class="workspace-column">
        <header class="topbar">
          <div class="topbar-title-group">
            <span class="topbar-mobile-brand">${escapeHtml(t(lang, 'brand'))}</span>
            <h1 class="topbar-view-title">${escapeHtml(t(lang, activeNavObj.key))}</h1>
          </div>

          <div class="topbar-actions">
            <button type="button" class="btn btn-sm btn-ghost" id="top-lang-btn">
              <span class="mono" style="font-size:11px;">${lang === 'en' ? 'FA' : 'EN'}</span>
            </button>
            ${
              install.isInstallable
                ? `<button type="button" class="btn btn-sm btn-accent-outline" id="top-install-btn"><span class="btn-text-hide-xs">${escapeHtml(t(lang, 'common.installApp'))}</span></button>`
                : install.isIOS
                  ? `<button type="button" class="btn btn-sm" id="top-ios-btn"><span class="btn-text-hide-xs">${escapeHtml(t(lang, 'common.installIos'))}</span></button>`
                  : ''
            }
          </div>
        </header>

        <main class="main-viewport" id="main-viewport"></main>
      </div>
    </div>

    <nav class="mobile-nav" aria-label="Mobile navigation">
      ${MOBILE_PRIMARY.map((id) => {
        const item = ALL_NAV.find((n) => n.id === id);
        return `
          <button type="button" class="mobile-nav-btn ${activeRoute === id ? 'active' : ''}" data-route="${id}">
            ${item.icon}
            <span>${escapeHtml(t(lang, item.key).split(' ')[0])}</span>
          </button>
        `;
      }).join('')}
      <button type="button" class="mobile-nav-btn ${!MOBILE_PRIMARY.includes(activeRoute) ? 'active' : ''}" id="mobile-more-btn">
        ${ICONS.more}
        <span>${escapeHtml(t(lang, 'nav.more'))}</span>
      </button>
    </nav>

    ${
      mobileDrawerOpen
        ? `<div class="mobile-drawer-backdrop" id="mobile-drawer-backdrop">
            <div class="mobile-drawer-sheet">
              <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px 10px;border-bottom:1px solid var(--border-hairline);margin-bottom:6px;">
                <span style="font-size:13px;font-weight:500;">${escapeHtml(t(lang, 'brandFull'))}</span>
                <button type="button" class="btn btn-ghost btn-sm" id="mobile-drawer-close">✕</button>
              </div>
              ${ALL_NAV.map(
                (item) => `
                  <button type="button" class="nav-item ${activeRoute === item.id ? 'active' : ''}" data-route="${item.id}">
                    ${item.icon}
                    <span>${escapeHtml(t(lang, item.key))}</span>
                  </button>
                `
              ).join('')}
            </div>
          </div>`
        : ''
    }

    ${!store.online ? `<div class="offline-banner">${escapeHtml(t(lang, 'common.offlineBanner'))}</div>` : ''}
  `;

  root.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mobileDrawerOpen = false;
      navigateTo(btn.dataset.route);
    });
  });

  const toggleLang = () => {
    store.updatePrefs({ lang: store.prefs.lang === 'en' ? 'fa' : 'en' });
  };
  root.querySelector('#rail-lang-toggle')?.addEventListener('click', toggleLang);
  root.querySelector('#top-lang-btn')?.addEventListener('click', toggleLang);

  const doInstall = async () => {
    await triggerPwaInstall();
    renderShell(root);
    renderActiveView(root);
  };
  root.querySelector('#rail-install-btn')?.addEventListener('click', doInstall);
  root.querySelector('#top-install-btn')?.addEventListener('click', doInstall);

  root.querySelector('#top-ios-btn')?.addEventListener('click', () => {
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

  root.querySelector('#mobile-more-btn')?.addEventListener('click', () => {
    mobileDrawerOpen = true;
    renderShell(root);
    renderActiveView(root);
  });

  root.querySelector('#mobile-drawer-close')?.addEventListener('click', () => {
    mobileDrawerOpen = false;
    renderShell(root);
    renderActiveView(root);
  });

  root.querySelector('#mobile-drawer-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'mobile-drawer-backdrop') {
      mobileDrawerOpen = false;
      renderShell(root);
      renderActiveView(root);
    }
  });
}

async function renderActiveView(root) {
  const viewport = root.querySelector('#main-viewport');
  if (!viewport) return;
  const currentSeq = ++renderSeq;
  const loader = viewLoaders[store.activeRoute] || viewLoaders.intelligence;
  try {
    const renderFn = await loader();
    if (currentSeq !== renderSeq) return;
    renderFn(viewport, store);
  } catch (err) {
    if (currentSeq !== renderSeq) return;
    viewport.innerHTML = `<div class="notice" style="border-color:var(--tone-contradicted);color:var(--tone-contradicted);">Module load error: ${escapeHtml(err.message)}</div>`;
  }
}

async function bootstrap() {
  const root = document.getElementById('yiia-app');
  if (!root) return;

  initPwa();
  await store.init();

  let lastRoute = store.activeRoute;
  let lastLang = store.prefs.lang;
  let lastOnline = store.online;

  store.subscribe(() => {
    if (
      lastRoute !== store.activeRoute ||
      lastLang !== store.prefs.lang ||
      lastOnline !== store.online
    ) {
      lastRoute = store.activeRoute;
      lastLang = store.prefs.lang;
      lastOnline = store.online;
      renderShell(root);
      renderActiveView(root);
    }
  });

  subscribeInstallState(() => {
    renderShell(root);
    renderActiveView(root);
  });

  bindRouter((route) => {
    store.setRoute(route);
    renderShell(root);
    renderActiveView(root);
  });
}

bootstrap();
