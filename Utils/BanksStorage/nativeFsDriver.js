/**
 * @file nativeFsDriver.js
 * @brief Driver de almacenamiento nativo sobre RPC `banksFs.*` (PluginWrapper / dry).
 */

function defaultInvokeNative(method, args = {}) {
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const win = g.window || g;
  if (typeof win.__ABD_BRIDGE__?.banksFs === 'function') {
    return win.__ABD_BRIDGE__.banksFs(method, args);
  }
  if (typeof win.__abdBanksFs === 'function') {
    return win.__abdBanksFs(method, JSON.stringify(args ?? {})).then((r) => JSON.parse(r || '{}'));
  }
  return Promise.reject(new Error('Native banksFs bridge unavailable'));
}

export function isNativeBanksFsAvailable() {
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const win = g.window || g;
  return typeof win.__ABD_BRIDGE__?.banksFs === 'function' || typeof win.__abdBanksFs === 'function';
}

export function createNativeFsDriver(invoke = defaultInvokeNative) {
  return {
    kind: 'native-fs',
    supportsNativeFs: true,
    getConfig: () => invoke('banksFs.getConfig', {}),
    pickBanksRootDir: () => invoke('banksFs.pickBanksRootDir', {}),
    listTree: (opts = {}) => invoke('banksFs.listTree', opts),
    readFile: (relPath, encoding = 'base64') => invoke('banksFs.readFile', { relPath, encoding }),
    writeFileAtomic: (relPath, content, encoding = 'utf8') =>
      invoke('banksFs.writeFileAtomic', { relPath, content, encoding }),
    moveItem: (fromRelPath, toRelPath, opts = {}) =>
      invoke('banksFs.moveItem', { fromRelPath, toRelPath, ...opts }),
    deleteItem: (relPath) => invoke('banksFs.deleteItem', { relPath }),
  };
}
