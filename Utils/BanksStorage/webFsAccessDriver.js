/**
 * @file webFsAccessDriver.js
 * @brief Driver sobre File System Access API (showDirectoryPicker) para navegadores modernos.
 */

function splitRel(relPath) {
  const parts = String(relPath || '').split('/').filter((s) => s && s !== '.');
  if (parts.some((p) => p === '..')) throw new Error(`Invalid relative path: ${relPath}`);
  return parts;
}

async function resolveDir(rootHandle, parts, create = false) {
  let cur = rootHandle;
  for (const seg of parts) cur = await cur.getDirectoryHandle(seg, { create });
  return cur;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function walkDir(dirHandle, prefix, scopeModels, includePending, items) {
  for await (const [name, entry] of dirHandle.entries()) {
    const relPath = prefix ? `${prefix}/${name}` : name;
    if (relPath.startsWith('_meta') || relPath.startsWith('_originals') || relPath.startsWith('_covers') || (!includePending && relPath.startsWith('_pending'))) continue;
    if (entry.kind === 'directory') {
      if (scopeModels?.length && !prefix && name !== '_inbox' && !(includePending && name === '_pending') && !scopeModels.includes(name)) continue;
      await walkDir(entry, relPath, scopeModels, includePending, items);
      continue;
    }
    if (name === 'library.json' || name === 'brand.json' || name === 'model.json' || name.endsWith('.webp') || name.endsWith('.meta.json') || name.endsWith('.tmp')) continue;
    const file = await entry.getFile();
    const dot = name.lastIndexOf('.');
    items.push({
      relPath,
      name,
      ext: dot >= 0 ? name.slice(dot) : '',
      sizeBytes: file.size,
      mtimeMs: file.lastModified,
      hasLibraryMeta: false,
      hasSidecarMeta: false,
    });
  }
}

export function createWebFsAccessDriver(initialHandle = null) {
  let rootHandle = initialHandle;
  const requireRoot = () => {
    if (!rootHandle) throw new Error('No directory handle selected');
    return rootHandle;
  };

  return {
    kind: 'web-fs',
    supportsNativeFs: false,
    getHandle: () => rootHandle,
    async getConfig() {
      return { banksRootDir: rootHandle?.name || '', defaultDir: '', configured: Boolean(rootHandle), exists: Boolean(rootHandle) };
    },
    async pickBanksRootDir(startInHandle = null) {
      const picker = globalThis.window?.showDirectoryPicker || globalThis.showDirectoryPicker;
      if (typeof picker !== 'function') throw new Error('File System Access API unavailable');
      const hint = startInHandle || rootHandle;
      try {
        rootHandle = await picker(hint ? { mode: 'readwrite', startIn: hint } : { mode: 'readwrite' });
      } catch (err) {
        if (!hint || err?.name === 'AbortError') throw err;
        rootHandle = await picker({ mode: 'readwrite' });
      }
      return { banksRootDir: rootHandle.name, defaultDir: '', configured: true, exists: true };
    },
    async listTree(opts = {}) {
      const root = requireRoot();
      const items = [];
      await walkDir(root, '', opts.scopeModels, Boolean(opts.includePending), items);
      return { ok: true, banksRootDir: root.name, items };
    },
    async readFile(relPath, encoding = 'base64') {
      try {
        const parts = splitRel(relPath);
        const name = parts.pop();
        const dir = await resolveDir(requireRoot(), parts, false);
        const fh = await dir.getFileHandle(name);
        const file = await fh.getFile();
        const content = encoding === 'utf8' ? await file.text() : bytesToBase64(new Uint8Array(await file.arrayBuffer()));
        return { ok: true, relPath, encoding, content };
      } catch (err) {
        return { ok: false, error: err?.message || 'Not found' };
      }
    },
    async writeFileAtomic(relPath, content, encoding = 'utf8') {
      const parts = splitRel(relPath);
      const name = parts.pop();
      const dir = await resolveDir(requireRoot(), parts, true);
      const fh = await dir.getFileHandle(name, { create: true });
      const writable = await fh.createWritable();
      await writable.write(encoding === 'base64' ? base64ToBytes(content) : String(content ?? ''));
      await writable.close();
      return { ok: true, relPath };
    },
    async moveItem(fromRelPath, toRelPath) {
      if (String(fromRelPath).toLowerCase() === String(toRelPath).toLowerCase()) {
        return { ok: true, fromRelPath, toRelPath: fromRelPath };
      }
      const readRes = await this.readFile(fromRelPath, 'base64');
      if (!readRes?.ok || readRes.content == null) return { ok: false, error: readRes?.error || 'Source not found' };
      await this.writeFileAtomic(toRelPath, readRes.content, 'base64');
      await this.deleteItem(fromRelPath);
      return { ok: true, fromRelPath, toRelPath };
    },
    async deleteItem(relPath) {
      const parts = splitRel(relPath);
      const name = parts.pop();
      const dir = await resolveDir(requireRoot(), parts, false);
      await dir.removeEntry(name);
      return { ok: true, relPath };
    },
  };
}
