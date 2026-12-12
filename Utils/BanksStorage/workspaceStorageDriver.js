/**
 * @file workspaceStorageDriver.js
 * @brief Selector unificado de driver de almacenamiento para <BanksRoot> (NativeFs -> WebFs -> IndexedDb).
 */

import { createNativeFsDriver, isNativeBanksFsAvailable } from './nativeFsDriver.js';
import { createWebFsAccessDriver } from './webFsAccessDriver.js';
import { createIndexedDbDriver } from './indexedDbDriver.js';
import {
  ensureHandlePermission,
  loadPersistedDirHandle,
  savePersistedDirHandle,
} from './webFsHandleStore.js';

export { createNativeFsDriver, isNativeBanksFsAvailable } from './nativeFsDriver.js';
export { createWebFsAccessDriver } from './webFsAccessDriver.js';
export { createIndexedDbDriver } from './indexedDbDriver.js';

export function createWorkspaceStorageDriver(options = {}) {
  if (options.nativeInvoke || (!options.forceWeb && !options.dirHandle && isNativeBanksFsAvailable())) {
    return createNativeFsDriver(options.nativeInvoke);
  }
  if (options.dirHandle) {
    return createWebFsAccessDriver(options.dirHandle);
  }

  const idb = options.indexedDbOptions?.indexedDB;
  let active = createIndexedDbDriver(options.indexedDbOptions);

  const ensureActive = async (requestPerm = false) => {
    if (active.kind !== 'indexeddb' || options.disableHandlePersistence) return active;
    const saved = await loadPersistedDirHandle(idb);
    if (saved && (await ensureHandlePermission(saved, requestPerm))) {
      active = createWebFsAccessDriver(saved);
    }
    return active;
  };

  return {
    get kind() { return active.kind; },
    get supportsNativeFs() { return active.supportsNativeFs; },
    getHandle() { return active.getHandle?.() || null; },
    async getConfig() { await ensureActive(false); return active.getConfig(); },
    async reconnectPersistedDir() {
      await ensureActive(true);
      return active.getConfig();
    },
    async pickBanksRootDir() {
      const saved = !options.disableHandlePersistence ? await loadPersistedDirHandle(idb) : null;
      const webDriver = createWebFsAccessDriver(active.getHandle?.() || saved || null);
      const res = await webDriver.pickBanksRootDir(saved);
      active = webDriver;
      if (!options.disableHandlePersistence) {
        await savePersistedDirHandle(webDriver.getHandle?.(), idb);
      }
      return res;
    },
    async listTree(opts) { await ensureActive(false); return active.listTree(opts); },
    async readFile(relPath, enc) { await ensureActive(false); return active.readFile(relPath, enc); },
    async writeFileAtomic(relPath, content, enc) { await ensureActive(false); return active.writeFileAtomic(relPath, content, enc); },
    async moveItem(fromRel, toRel, opts) { await ensureActive(false); return active.moveItem(fromRel, toRel, opts); },
    async deleteItem(relPath) { await ensureActive(false); return active.deleteItem(relPath); },
  };
}
