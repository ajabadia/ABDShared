/**
 * @file indexedDbDriver.js
 * @brief Fallback de almacenamiento en IndexedDB (o memoria si no existe indexedDB) bajo la interfaz BanksStorage.
 */

const DB_NAME = 'abdsynths_banks_workspace';
const STORE_NAME = 'files';

function normalizeRel(relPath) {
  const parts = String(relPath || '').split('/').filter((s) => s && s !== '.');
  if (!parts.length || parts.some((p) => p === '..')) throw new Error(`Invalid relative path: ${relPath}`);
  return parts.join('/');
}

function openDb(idbFactory) {
  return new Promise((resolve, reject) => {
    const req = idbFactory.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) req.result.createObjectStore(STORE_NAME, { keyPath: 'relPath' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function createIndexedDbDriver(options = {}) {
  const idb = options.indexedDB ?? globalThis.indexedDB ?? null;
  const mem = new Map();

  const withStore = async (mode, fn) => {
    if (!idb) return fn(null);
    const db = await openDb(idb);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      const out = fn(store);
      tx.oncomplete = () => {
        db.close();
        resolve(out && typeof out === 'object' && '_result' in out ? out._result : out);
      };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  };

  const getAllEntries = () => withStore('readonly', (store) => {
    if (!store) return Array.from(mem.values());
    const box = { _result: [] };
    store.getAll().onsuccess = (ev) => { box._result = ev.target.result || []; };
    return box;
  });

  return {
    kind: 'indexeddb',
    supportsNativeFs: false,
    getConfig: async () => ({ banksRootDir: 'indexeddb://abdsynths-banks', defaultDir: '', configured: true, exists: true }),
    pickBanksRootDir: async () => ({ banksRootDir: 'indexeddb://abdsynths-banks', defaultDir: '', exists: true, configured: true }),
    async listTree(opts = {}) {
      const all = await getAllEntries();
      const scopes = Array.isArray(opts.scopeModels) ? opts.scopeModels : [];
      const includePending = Boolean(opts.includePending);
      const items = all
        .filter((e) => !e.relPath.startsWith('_meta/') && !e.relPath.endsWith('.meta.json') && !e.relPath.endsWith('.webp'))
        .filter((e) => includePending || !e.relPath.startsWith('_pending/'))
        .filter((e) => !scopes.length || e.relPath.startsWith('_inbox/') || (includePending && e.relPath.startsWith('_pending/')) || scopes.includes(e.relPath.split('/')[0]))
        .map((e) => {
          const name = e.relPath.split('/').pop();
          const dot = name.lastIndexOf('.');
          return {
            relPath: e.relPath,
            name,
            ext: dot >= 0 ? name.slice(dot) : '',
            sizeBytes: e.sizeBytes ?? String(e.content || '').length,
            mtimeMs: e.mtimeMs ?? 0,
            hasLibraryMeta: false,
            hasSidecarMeta: all.some((s) => s.relPath === `${e.relPath}.meta.json`),
          };
        });
      return { ok: true, banksRootDir: 'indexeddb://abdsynths-banks', items };
    },
    async readFile(relPath, encoding = 'base64') {
      const key = normalizeRel(relPath);
      const entry = await withStore('readonly', (store) => {
        if (!store) return mem.get(key) || null;
        const box = { _result: null };
        store.get(key).onsuccess = (ev) => { box._result = ev.target.result || null; };
        return box;
      });
      if (!entry) return { ok: false, error: 'Not found' };
      return { ok: true, relPath: key, encoding, content: entry.content };
    },
    async writeFileAtomic(relPath, content, encoding = 'utf8') {
      const key = normalizeRel(relPath);
      const record = { relPath: key, content: String(content ?? ''), encoding, sizeBytes: String(content ?? '').length, mtimeMs: Date.now() };
      await withStore('readwrite', (store) => {
        if (!store) { mem.set(key, record); return record; }
        store.put(record);
        return record;
      });
      return { ok: true, relPath: key };
    },
    async moveItem(fromRelPath, toRelPath) {
      const fromKey = normalizeRel(fromRelPath);
      const toKey = normalizeRel(toRelPath);
      const readRes = await this.readFile(fromKey, 'utf8');
      if (!readRes.ok) return readRes;
      await this.writeFileAtomic(toKey, readRes.content, 'utf8');
      await this.deleteItem(fromKey);
      return { ok: true, fromRelPath: fromKey, toRelPath: toKey };
    },
    async deleteItem(relPath) {
      const key = normalizeRel(relPath);
      await withStore('readwrite', (store) => {
        if (!store) { mem.delete(key); return true; }
        store.delete(key);
        return true;
      });
      return { ok: true, relPath: key };
    },
  };
}
