/* YIIA — Centralized State & Lightweight Preferences (localStorage only for prefs) */

import {
  clearAllStores,
  deleteRecord,
  getAll,
  openDatabase,
  putMany,
  putRecord
} from './database.js';
import { createSeedDataset } from './seed.js';
import { applyDocumentDirection } from './i18n.js';
import { safeId } from './security.js';

const PREFS_KEY = 'yiia_prefs_v1';

const DEFAULT_PREFS = {
  lang: 'en',
  activeSearchProvider: 'fusion',
  semantic: false,
  externalSearchEndpoint: '',
  externalSearchVendor: 'brave',
  yazdiLmEndpoint: '',
  requestTimeoutMs: 8000,
  lastSyncAt: null,
  seededOnce: false
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFS,
      lang: parsed.lang === 'fa' ? 'fa' : 'en',
      activeSearchProvider: ['http', 'mock'].includes(parsed.activeSearchProvider) && parsed.fusionReady ? parsed.activeSearchProvider : parsed.activeSearchProvider === 'http' ? 'http' : 'fusion',
      fusionReady: true,
      semantic: Boolean(parsed.semantic),
      externalSearchEndpoint: typeof parsed.externalSearchEndpoint === 'string' ? parsed.externalSearchEndpoint : '',
      externalSearchVendor: ['brave', 'exa', 'tavily', 'custom'].includes(parsed.externalSearchVendor)
        ? parsed.externalSearchVendor
        : 'brave',
      yazdiLmEndpoint: typeof parsed.yazdiLmEndpoint === 'string' ? parsed.yazdiLmEndpoint : '',
      requestTimeoutMs: Number.isFinite(Number(parsed.requestTimeoutMs))
        ? Math.max(2000, Math.min(30000, Number(parsed.requestTimeoutMs)))
        : 8000,
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      seededOnce: Boolean(parsed.seededOnce)
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues in strict browsing modes
  }
}

class Store {
  constructor() {
    this.prefs = loadPrefs();
    this.sources = [];
    this.claims = [];
    this.sessions = [];
    this.activity = [];
    this.queries = [];
    this.activeRoute = 'intelligence';
    this.selectedSessionId = null;
    this.selectedSourceId = null;
    this.online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.listeners = new Set();
    this.initialized = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      fn(this);
    }
  }

  updatePrefs(partial) {
    this.prefs = { ...this.prefs, ...partial, fusionReady: true };
    savePrefs(this.prefs);
    if (partial.lang) {
      applyDocumentDirection(this.prefs.lang);
    }
    this.emit();
  }

  setRoute(route) {
    this.activeRoute = route;
    this.emit();
  }

  setOnline(flag) {
    this.online = Boolean(flag);
    this.emit();
  }

  async init() {
    applyDocumentDirection(this.prefs.lang);
    await openDatabase();
    await this.reloadAll();

    // First launch seeds clearly labeled sample records
    if (!this.prefs.seededOnce && this.sources.length === 0 && this.claims.length === 0) {
      await this.restoreSampleData();
      this.updatePrefs({ seededOnce: true });
    }
    if (!this.selectedSessionId && this.sessions.length > 0) {
      this.selectedSessionId = this.sessions[0].id;
    }
    this.initialized = true;
    this.emit();
  }

  async reloadAll() {
    const [sources, claims, sessions, activity, queries] = await Promise.all([
      getAll('sources'),
      getAll('claims'),
      getAll('sessions'),
      getAll('activity'),
      getAll('queries')
    ]);
    this.sources = sources.sort((a, b) => String(b.retrievedAt || '').localeCompare(String(a.retrievedAt || '')));
    this.claims = claims.sort((a, b) => String(b.retrieved_at || '').localeCompare(String(a.retrieved_at || '')));
    this.sessions = sessions.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    this.activity = activity.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    this.queries = queries.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  }

  async restoreSampleData() {
    const seed = createSeedDataset();
    await clearAllStores();
    await Promise.all([
      putMany('sources', seed.sources),
      putMany('claims', seed.claims),
      putMany('sessions', seed.sessions),
      putMany('activity', seed.activity),
      putMany('queries', seed.queries)
    ]);
    await this.reloadAll();
    this.selectedSessionId = this.sessions[0]?.id || null;
    this.selectedSourceId = this.sources[0]?.id || null;
    this.emit();
  }

  async wipeDatabase() {
    await clearAllStores();
    await this.reloadAll();
    this.selectedSessionId = null;
    this.selectedSourceId = null;
    this.updatePrefs({ lastSyncAt: null, seededOnce: true });
    this.emit();
  }

  async logActivity({ module, eventType, sessionId = null, operation, input = '', outputSummary = '', status = 'completed', error = null }) {
    const entry = {
      id: safeId('act'),
      timestamp: new Date().toISOString(),
      module,
      eventType,
      sessionId,
      operation,
      input: String(input).slice(0, 260),
      outputSummary: String(outputSummary).slice(0, 320),
      status,
      error: error ? String(error).slice(0, 280) : null
    };
    await putRecord('activity', entry);
    this.activity = [entry, ...this.activity].slice(0, 500);
    this.emit();
    return entry;
  }

  async saveSource(source) {
    await putRecord('sources', source);
    const idx = this.sources.findIndex((s) => s.id === source.id);
    if (idx >= 0) this.sources[idx] = source;
    else this.sources.unshift(source);
    this.selectedSourceId = source.id;
    this.emit();
    return source;
  }

  async removeSource(id) {
    await deleteRecord('sources', id);
    this.sources = this.sources.filter((s) => s.id !== id);
    if (this.selectedSourceId === id) this.selectedSourceId = this.sources[0]?.id || null;
    this.emit();
  }

  async saveClaim(claim) {
    await putRecord('claims', claim);
    const idx = this.claims.findIndex((c) => c.id === claim.id);
    if (idx >= 0) this.claims[idx] = claim;
    else this.claims.unshift(claim);
    this.emit();
    return claim;
  }

  async removeClaim(id) {
    await deleteRecord('claims', id);
    this.claims = this.claims.filter((c) => c.id !== id);
    this.emit();
  }

  async saveSession(session) {
    await putRecord('sessions', session);
    const idx = this.sessions.findIndex((s) => s.id === session.id);
    if (idx >= 0) this.sessions[idx] = session;
    else this.sessions.unshift(session);
    this.selectedSessionId = session.id;
    this.emit();
    return session;
  }

  async saveQuery(record) {
    await putRecord('queries', record);
    this.queries.unshift(record);
    this.emit();
    return record;
  }

  async clearActivityLog() {
    const { clearStore } = await import('./database.js');
    await clearStore('activity');
    this.activity = [];
    this.emit();
  }

  getSearchConnectionInfo() {
    const hasEndpoint = Boolean(this.prefs.externalSearchEndpoint.trim());
    if (this.prefs.activeSearchProvider === 'fusion') {
      return { connected: true, mode: 'fusion', labelKey: 'status.fusion', providerName: 'Fusion Search' };
    }
    if (this.prefs.activeSearchProvider === 'http' && hasEndpoint) {
      return {
        connected: false,
        mode: 'endpoint_configured',
        labelKey: 'status.configured',
        providerName: `HttpSearchAdapter (${this.prefs.externalSearchVendor})`
      };
    }
    return {
      connected: false,
      mode: 'demo',
      labelKey: 'status.demo',
      providerName: 'MockSearchProvider'
    };
  }

  getLmConnectionInfo() {
    if (this.prefs.yazdiLmEndpoint.trim()) {
      return {
        connected: false,
        mode: 'endpoint_configured',
        labelKey: 'status.configured',
        adapterName: 'HttpYazdiLMAdapter'
      };
    }
    return {
      connected: false,
      mode: 'on_device',
      labelKey: 'status.localOnly',
      adapterName: 'Alireza Yazdi LM (on-device)'
    };
  }
}

export const store = new Store();
