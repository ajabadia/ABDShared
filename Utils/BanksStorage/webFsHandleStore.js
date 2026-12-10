/**
 * @file webFsHandleStore.js
 * @brief Persistencia en IndexedDB + sesion del FileSystemDirectoryHandle elegido con Folder...
 */

const DB_NAME = 'abdsynths_banks_handles';
const STORE_NAME = 'handles';
const HANDLE_KEY = 'banksRoot';

let sessionHandle = null;

function openHandleDb(idb) {
  return new Promise((resolve, reject) => {
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function clearPersistedDirHandleCache() {
  sessionHandle = null;
}

export async function savePersistedDirHandle(handle, idb = globalThis.indexedDB) {
  sessionHandle = handle || null;
  if (!idb || !handle) return Boolean(handle);
  try {
    const db = await openHandleDb(idb);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadPersistedDirHandle(idb = globalThis.indexedDB) {
  if (sessionHandle) return sessionHandle;
  if (!idb) return null;
  try {
    const db = await openHandleDb(idb);
    const loaded = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      let out = null;
      tx.objectStore(STORE_NAME).get(HANDLE_KEY).onsuccess = (ev) => { out = ev.target.result || null; };
      tx.oncomplete = () => { db.close(); resolve(out); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
    if (loaded) sessionHandle = loaded;
    return loaded;
  } catch {
    return null;
  }
}

export async function ensureHandlePermission(handle, request = false) {
  if (!handle) return false;
  if (typeof handle.queryPermission !== 'function') return true;
  try {
    if ((await handle.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    if (request && typeof handle.requestPermission === 'function') {
      return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
    }
  } catch {
    // Requiere gesto de usuario o permiso denegado
  }
  return false;
}
