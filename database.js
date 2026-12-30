/* YIIA — IndexedDB Storage Engine (with graceful memory fallback) */

import { validateBackupPayload } from './security.js';

const DB_NAME = 'yiia_intelligence_db';
const DB_VERSION = 1;
const STORES = ['sources', 'claims', 'sessions', 'activity', 'queries'];

let dbInstance = null;
const memoryFallback = {
  sources: new Map(),
  claims: new Map(),
  sessions: new Map(),
  activity: new Map(),
  queries: new Map()
};
let usingFallback = false;

export function isUsingFallback() {
  return usingFallback;
}

export async function openDatabase() {
  if (dbInstance) return dbInstance;
  if (typeof indexedDB === 'undefined') {
    usingFallback = true;
    return null;
  }

  try {
    dbInstance = await new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        for (const storeName of STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB unavailable'));
    });
    return dbInstance;
  } catch {
    usingFallback = true;
    return null;
  }
}

async function runTx(storeName, mode, operation) {
  const db = await openDatabase();
  if (!db || usingFallback) {
    return operation(null, memoryFallback[storeName]);
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      result = operation(store, null);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
    tx.onerror = () => reject(tx.error || new Error(`IndexedDB error on ${storeName}`));
  });
}

export async function getAll(storeName) {
  const db = await openDatabase();
  if (!db || usingFallback) {
    return Array.from(memoryFallback[storeName].values());
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => reject(req.error);
  });
}

export async function putRecord(storeName, record) {
  if (!record || !record.id) throw new Error(`Record in ${storeName} requires an id.`);
  await runTx(storeName, 'readwrite', (store, mem) => {
    if (mem) {
      mem.set(record.id, structuredClone(record));
      return record;
    }
    return store.put(record);
  });
  return record;
}

export async function putMany(storeName, records) {
  const list = Array.isArray(records) ? records : [];
  const db = await openDatabase();
  if (!db || usingFallback) {
    for (const r of list) {
      if (r && r.id) memoryFallback[storeName].set(r.id, structuredClone(r));
    }
    return list.length;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const r of list) {
      if (r && r.id) store.put(r);
    }
    tx.oncomplete = () => resolve(list.length);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteRecord(storeName, id) {
  await runTx(storeName, 'readwrite', (store, mem) => {
    if (mem) {
      mem.delete(id);
      return true;
    }
    return store.delete(id);
  });
}

export async function clearStore(storeName) {
  await runTx(storeName, 'readwrite', (store, mem) => {
    if (mem) {
      mem.clear();
      return true;
    }
    return store.clear();
  });
}

export async function clearAllStores() {
  for (const s of STORES) {
    await clearStore(s);
  }
}

export async function exportBackup() {
  const [sources, claims, sessions, activity, queries] = await Promise.all(
    STORES.map((s) => getAll(s))
  );
  return {
    app: 'YIIA',
    schemaVersion: '0.1.0',
    exportedAt: new Date().toISOString(),
    sources,
    claims,
    sessions,
    activity,
    queries
  };
}

export async function importBackup(payload, { replace = true } = {}) {
  const check = validateBackupPayload(payload);
  if (!check.valid) throw new Error(check.error);

  if (replace) {
    await clearAllStores();
  }
  for (const storeName of STORES) {
    const items = Array.isArray(payload[storeName]) ? payload[storeName] : [];
    const safeItems = items.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
    if (safeItems.length > 0) {
      await putMany(storeName, safeItems);
    }
  }
  return {
    sources: (payload.sources || []).length,
    claims: (payload.claims || []).length,
    sessions: (payload.sessions || []).length,
    activity: (payload.activity || []).length,
    queries: (payload.queries || []).length
  };
}

export async function searchLibraryLocal(sources, queryText, { collection = 'all', tag = '' } = {}) {
  const q = String(queryText || '').trim().toLowerCase();
  const tagNorm = String(tag || '').trim().toLowerCase();
  return sources.filter((src) => {
    if (collection !== 'all' && (src.collection || 'general') !== collection) return false;
    if (tagNorm && !(src.tags || []).some((t) => String(t).toLowerCase().includes(tagNorm))) return false;
    if (!q) return true;
    const hay = [
      src.title,
      src.url,
      src.domain,
      src.author,
      src.publisher,
      src.normalizedContent,
      src.originalContent,
      (src.tags || []).join(' ')
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}
