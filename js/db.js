/* ==========================================================================
   NEET MDS 2027 Command Center — Local-First IndexedDB Cache
   Stores today's tracker snapshot, revisions, skeleton rows, PYQ hits,
   examiner summaries, offline sync queue, and settings.
   Falls back gracefully to localStorage if IndexedDB is blocked.
   ========================================================================== */

const DB_NAME = 'neet_mds_2027_cc';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_QUEUE = 'sync_queue';

let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve) => {
    if (!('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          const qs = db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
          qs.createIndex('createdAt', 'createdAt', { unique: false });
          qs.createIndex('status', 'status', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return _dbPromise;
}

export async function cacheSet(key, value) {
  const db = await openDB();
  if (!db) {
    try { localStorage.setItem(`mds27:${key}`, JSON.stringify(value)); } catch {}
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_KV, 'readwrite');
    tx.objectStore(STORE_KV).put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function cacheGet(key, fallback = null) {
  const db = await openDB();
  if (!db) {
    try {
      const raw = localStorage.getItem(`mds27:${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_KV, 'readonly');
    const req = tx.objectStore(STORE_KV).get(key);
    req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
    req.onerror = () => resolve(fallback);
  });
}

export function makeEventId(prefix = 'evt') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function enqueueSyncItem(item) {
  const entry = {
    id: item.id || makeEventId(item.type || 'sync'),
    dedupeKey: item.dedupeKey || null,
    type: item.type,
    sheetTarget: item.sheetTarget,
    summary: item.summary,
    payload: item.payload,
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: new Date().toISOString()
  };

  const db = await openDB();
  if (!db) {
    const all = await listQueue();
    const filtered = entry.dedupeKey
      ? all.filter((x) => !(x.dedupeKey === entry.dedupeKey && x.status === 'pending'))
      : all;
    filtered.push(entry);
    try { localStorage.setItem('mds27:__queue', JSON.stringify(filtered)); } catch {}
    return entry;
  }

  // Deduplicate pending items with same composite key so repeat taps never bloat queue
  if (entry.dedupeKey) {
    const existing = await listQueue();
    const dupes = existing.filter((x) => x.dedupeKey === entry.dedupeKey && x.status !== 'synced');
    for (const d of dupes) {
      await removeQueueItem(d.id);
    }
  }

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(entry);
    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => resolve(entry);
  });
}

export async function listQueue() {
  const db = await openDB();
  if (!db) {
    try {
      const raw = localStorage.getItem('mds27:__queue');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => {
      const rows = (req.result || []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(rows);
    };
    req.onerror = () => resolve([]);
  });
}

export async function updateQueueItem(id, patch) {
  const db = await openDB();
  if (!db) {
    const all = await listQueue();
    const next = all.map((x) => (x.id === id ? { ...x, ...patch } : x));
    try { localStorage.setItem('mds27:__queue', JSON.stringify(next)); } catch {}
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      if (getReq.result) {
        store.put({ ...getReq.result, ...patch });
      }
    };
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function removeQueueItem(id) {
  const db = await openDB();
  if (!db) {
    const all = await listQueue();
    const next = all.filter((x) => x.id !== id);
    try { localStorage.setItem('mds27:__queue', JSON.stringify(next)); } catch {}
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function clearSyncedQueueItems() {
  const all = await listQueue();
  for (const item of all) {
    if (item.status === 'synced') await removeQueueItem(item.id);
  }
}
