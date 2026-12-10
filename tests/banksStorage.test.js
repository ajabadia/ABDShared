import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createWorkspaceStorageDriver,
  createNativeFsDriver,
  createWebFsAccessDriver,
  createIndexedDbDriver,
  migrateIndexedDbBanksToWorkspace,
} from '../Utils/BanksStorage/index.js';
import { clearPersistedDirHandleCache } from '../Utils/BanksStorage/webFsHandleStore.js';

describe('BanksStorage drivers & IndexedDB migrator', () => {
  afterEach(() => {
    clearPersistedDirHandleCache();
    delete globalThis.showDirectoryPicker;
  });
  it('NativeFsDriver forwards banksFs.* RPC calls', async () => {
    const calls = [];
    const driver = createNativeFsDriver(async (method, args) => {
      calls.push({ method, args });
      if (method === 'banksFs.getConfig') return { banksRootDir: 'C:/Banks', exists: true };
      return { ok: true };
    });

    expect(driver.kind).toBe('native-fs');
    expect(await driver.getConfig()).toEqual({ banksRootDir: 'C:/Banks', exists: true });
    await driver.writeFileAtomic('roland-juno60/user/pads.json', '{"name":"Pads"}', 'utf8');
    await driver.moveItem('a.syx', 'roland-juno60/user/a.syx', { overwrite: true });
    await driver.deleteItem('roland-juno60/user/a.syx');

    expect(calls.map((c) => c.method)).toEqual([
      'banksFs.getConfig',
      'banksFs.writeFileAtomic',
      'banksFs.moveItem',
      'banksFs.deleteItem',
    ]);
  });

  it('IndexedDbDriver fallback reads, writes, lists, moves and deletes', async () => {
    const driver = createIndexedDbDriver({ indexedDB: null });
    expect(driver.kind).toBe('indexeddb');

    await driver.writeFileAtomic('korg-ms2000/user/lead.json', '{"ok":1}', 'utf8');
    await driver.writeFileAtomic('access-virus-b/user/pad.json', '{"ok":2}', 'utf8');
    await driver.writeFileAtomic('_meta/index.cache.json', '{}', 'utf8');

    const scoped = await driver.listTree({ scopeModels: ['korg-ms2000'] });
    expect(scoped.items.map((i) => i.relPath)).toEqual(['korg-ms2000/user/lead.json']);

    await driver.moveItem('korg-ms2000/user/lead.json', 'korg-ms2000/commercial/lead.json');
    const readRes = await driver.readFile('korg-ms2000/commercial/lead.json', 'utf8');
    expect(readRes.ok).toBe(true);
    expect(readRes.content).toBe('{"ok":1}');

    await driver.deleteItem('korg-ms2000/commercial/lead.json');
    const missing = await driver.readFile('korg-ms2000/commercial/lead.json', 'utf8');
    expect(missing.ok).toBe(false);
  });

  it('WebFsAccessDriver works with mock FileSystemDirectoryHandle', async () => {
    const store = new Map();
    const makeDir = (prefix = '') => ({
      kind: 'directory',
      name: prefix || 'Banks',
      async getDirectoryHandle(seg, { create } = {}) {
        const next = prefix ? `${prefix}/${seg}` : seg;
        return makeDir(next);
      },
      async getFileHandle(seg, { create } = {}) {
        const key = prefix ? `${prefix}/${seg}` : seg;
        if (!create && !store.has(key)) throw new Error('Not found');
        return {
          async getFile() {
            const val = store.get(key) ?? '';
            return {
              size: val.length,
              lastModified: 1234,
              text: async () => val,
              arrayBuffer: async () => new TextEncoder().encode(val).buffer,
            };
          },
          async createWritable() {
            return {
              write: async (data) => {
                store.set(key, typeof data === 'string' ? data : new TextDecoder().decode(data));
              },
              close: async () => {},
            };
          },
        };
      },
      async removeEntry(seg) {
        const key = prefix ? `${prefix}/${seg}` : seg;
        store.delete(key);
      },
      async *entries() {},
    });

    const driver = createWebFsAccessDriver(makeDir());
    await driver.writeFileAtomic('behringer-dm12/user/init.json', '{"a":1}', 'utf8');
    const res = await driver.readFile('behringer-dm12/user/init.json', 'utf8');
    expect(res.content).toBe('{"a":1}');
    await driver.moveItem('behringer-dm12/user/init.json', 'behringer-dm12/official/init.json');
    expect(store.has('behringer-dm12/user/init.json')).toBe(false);
    expect(store.get('behringer-dm12/official/init.json')).toBe('{"a":1}');
    const missingCache = await driver.readFile('_meta/index.cache.json', 'utf8');
    expect(missingCache.ok).toBe(false);
  });

  it('createWorkspaceStorageDriver selects native when invoke provided, else indexeddb', () => {
    const nat = createWorkspaceStorageDriver({ nativeInvoke: async () => ({}) });
    expect(nat.kind).toBe('native-fs');
    const fb = createWorkspaceStorageDriver({ indexedDbOptions: { indexedDB: null } });
    expect(fb.kind).toBe('indexeddb');
  });

  it('migrateIndexedDbBanksToWorkspace preserves originals until confirmCleanup is called', async () => {
    const legacy = [
      { id: 'b1', modelId: 'roland-juno60', name: 'Vintage Pads', base64: 'AAAA', ext: '.abdbank' },
      { id: 'b2', modelId: 'korg-ms2000', name: 'Acid Leads', patches: [1, 2] },
    ];
    const deleteSpy = vi.fn(async () => {});
    const targetDriver = createIndexedDbDriver({ indexedDB: null });

    const result = await migrateIndexedDbBanksToWorkspace({
      readLegacyBanks: async () => legacy,
      deleteLegacyBanks: deleteSpy,
      targetDriver,
    });

    expect(result.errors).toEqual([]);
    expect(result.migrated).toEqual([
      { id: 'b1', relPath: 'roland-juno60/user/vintage-pads.abdbank' },
      { id: 'b2', relPath: 'korg-ms2000/user/acid-leads.json' },
    ]);
    expect(deleteSpy).not.toHaveBeenCalled();

    const ok = await result.confirmCleanup();
    expect(ok).toBe(true);
    expect(deleteSpy).toHaveBeenCalledWith(['b1', 'b2']);
  });

  it('persists selected FileSystemDirectoryHandle across createWorkspaceStorageDriver instances', async () => {
    const store = new Map([['Behringer/DeepMind 12/Banks/User/test.json', '{"name":"Persisted"}']]);
    const mockHandle = {
      kind: 'directory',
      name: 'WORKING FOLDER',
      queryPermission: vi.fn(async () => 'granted'),
      getDirectoryHandle: vi.fn(async (seg) => ({
        ...mockHandle,
        name: seg,
        getDirectoryHandle: (s2) => mockHandle.getDirectoryHandle(`${seg}/${s2}`),
        getFileHandle: async (fn) => ({
          getFile: async () => ({ text: async () => store.get(`${seg}/${fn}`) || '' }),
        }),
      })),
      async *entries() {},
    };
    globalThis.showDirectoryPicker = vi.fn(async () => mockHandle);

    const first = createWorkspaceStorageDriver({ indexedDbOptions: { indexedDB: null } });
    expect((await first.pickBanksRootDir()).banksRootDir).toBe('WORKING FOLDER');
    expect(first.kind).toBe('web-fs');

    const second = createWorkspaceStorageDriver({ indexedDbOptions: { indexedDB: null } });
    const cfg = await second.getConfig();
    expect(cfg.banksRootDir).toBe('WORKING FOLDER');
    expect(second.kind).toBe('web-fs');
    const read = await second.readFile('Behringer/DeepMind 12/Banks/User/test.json', 'utf8');
    expect(read.content).toBe('{"name":"Persisted"}');
  });
});
