import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createWorkspaceStorageDriver,
  createNativeFsDriver,
  createWebFsAccessDriver,
  createIndexedDbDriver,
  migrateIndexedDbBanksToWorkspace,
} from '../Utils/BanksStorage/index.js';
import { clearPersistedDirHandleCache } from '../Utils/BanksStorage/webFsHandleStore.js';
import {
  base64ToBytes,
  buildCoverRelPath,
  buildOriginalRelPath,
  bytesToBase64,
  classifyBank,
  computeBankCanonicalFingerprint,
  createFormatImporterRegistry,
  hydrateAbdbankPortable,
  loadWorkspaceCatalogOverrides,
  mergePresetsIntoBank,
  migrateWorkspaceSelection,
  mirrorCatalogAssetsToCovers,
  parseAbdbankBytes,
  processInbox,
  saveBrandMeta,
  saveModelMeta,
  scanWorkspace,
  smartImportFiles,
  writeZipStoreEntries,
} from '../../ABDBankManager/packages/workspace/src/index.js';
import { encodeSysexToSmf } from '../Code/BankManager/Core/index.js';
import { allModelContracts } from '../Code/BankManager/Contracts/Models/index.ts';
import { createContractSysexDetector } from '../Components/BankManager/contractBankHelper.js';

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

  it('smartImportFiles unpacks nested .zip, routes directly, and rejects incompatible files in embedded synths', async () => {
    const filesMap = new Map();
    const memDriver = {
      async readFile(rel) { return filesMap.has(rel) ? { ok: true, content: filesMap.get(rel) } : { ok: false }; },
      async writeFileAtomic(rel, content) { filesMap.set(rel, content); return { ok: true }; },
    };
    const registry = createFormatImporterRegistry({ detectSysexModel: createContractSysexDetector(allModelContracts) });
    const catalog = [
      { modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' },
      { modelId: 'casio-cz101', brand: 'Casio', modelName: 'Casio CZ-101' },
    ];
    const virusMid = encodeSysexToSmf(new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x10, 0xf7]));
    const unknownSyx = new Uint8Array([0xf0, 0x7d, 0x01, 0x02, 0xf7]);
    const innerZip = writeZipStoreEntries(new Map([['sub/48virus1.mid', virusMid]]));
    const outerZip = writeZipStoreEntries(new Map([['nested.zip', innerZip], ['unknown.syx', unknownSyx]]));

    // 1) Standalone: routes Virus .mid directly (not _inbox) and puts unknown in _inbox/
    const saRes = await smartImportFiles({
      files: [{ name: 'bundle.zip', bytes: outerZip }],
      driver: memDriver, registry, modelCatalog: catalog, scopeModels: [],
    });
    expect(saRes.imported).toMatchObject([{ name: '48virus1.abdbank', relPath: 'Access Music/Access Virus B C/Banks/User/48virus1.abdbank', modelId: 'access-virus-b', status: 'imported' }]);
    expect(saRes.unclassified).toMatchObject([{ name: 'unknown.syx', relPath: '_inbox/unknown.syx', status: 'unclassified' }]);
    expect(filesMap.has('Access Music/Access Virus B C/Banks/User/48virus1.abdbank')).toBe(true);
    const bankRaw = base64ToBytes(filesMap.get('Access Music/Access Virus B C/Banks/User/48virus1.abdbank'));
    const wrapped = parseAbdbankBytes(bankRaw, '48virus1.abdbank');
    expect(wrapped.manifest.packaging).toBe('workspace');
    expect(wrapped.entries.has('source/48virus1.mid')).toBe(false);
    expect(wrapped.manifest.sourceFingerprint).toBeTruthy();
    const srcHash = wrapped.manifest.sources[0].sourceHash;
    expect(filesMap.has(buildOriginalRelPath(srcHash, '.mid'))).toBe(true);
    const portable = parseAbdbankBytes(await hydrateAbdbankPortable({ driver: memDriver, bankBytes: bankRaw, bankName: '48virus1.abdbank' }), '48virus1.abdbank');
    expect(portable.manifest.packaging).toBe('portable');
    expect(portable.entries.get('source/48virus1.mid')).toEqual(virusMid);

    // Workspace-wide dedup skips re-import when existingFingerprints contains it
    const fps = new Set([`access-virus-b::${wrapped.manifest.sourceFingerprint}`]);
    const dupRes = await smartImportFiles({
      files: [{ name: 'copy.mid', bytes: virusMid }],
      driver: memDriver, registry, modelCatalog: catalog, scopeModels: [], existingFingerprints: fps,
    });
    expect(dupRes.imported).toHaveLength(0);
    expect(dupRes.deduplicated).toMatchObject([{ name: 'copy.mid', duplicateOf: 'workspace', status: 'deduplicated' }]);

    // 2) Embedded Casio CZ-101: rejects Virus .mid & unknown.syx cleanly without writing
    const embMap = new Map();
    const embDriver = { async writeFileAtomic(rel, content) { embMap.set(rel, content); return { ok: true }; } };
    const czRes = await smartImportFiles({
      files: [{ name: 'bundle.zip', bytes: outerZip }],
      driver: embDriver, registry, modelCatalog: catalog, scopeModels: ['casio-cz101'],
    });
    expect(czRes.imported).toHaveLength(0);
    expect(czRes.rejected).toHaveLength(2);
    expect(embMap.size).toBe(0);
  });

  it('merges distinct formats (.syx + .mid) into source/, deduplicates identical binaries, merges incrementally, and disambiguates name collisions', async () => {
    const registry = createFormatImporterRegistry({ detectSysexModel: createContractSysexDetector(allModelContracts) });
    const catalog = [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' }];
    const virusSyx = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x10, 0xf7]);
    const virusMid = encodeSysexToSmf(virusSyx);
    const badZip = writeZipStoreEntries(new Map([['notes.txt', new Uint8Array([0x41, 0x42])]]));
    const disk = new Map([
      ['_inbox/bank.syx', bytesToBase64(virusSyx)],
      ['_inbox/bank.mid', bytesToBase64(virusMid)],
      ['_inbox/bank_dup.syx', bytesToBase64(virusSyx)],
      ['_inbox/unsupported.zip', bytesToBase64(badZip)],
    ]);
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop() })) }; },
      async readFile(rel) { return disk.has(rel) ? { ok: true, content: disk.get(rel) } : { ok: false }; },
      async writeFileAtomic(rel, content) { disk.set(rel, content); return { ok: true }; },
      async deleteItem(rel) { disk.delete(rel); return { ok: true }; },
    };

    const res = await processInbox({ driver: drv, registry, modelCatalog: catalog });
    expect(res.imported).toHaveLength(1);
    const rel = res.imported[0].relPath;
    expect(rel).toBe('Access Music/Access Virus B C/Banks/User/bank.abdbank');
    expect(res.deduplicated).toMatchObject([{ name: 'bank_dup.syx', duplicateOf: 'bank.syx', status: 'deduplicated' }]);
    const pkg1 = parseAbdbankBytes(base64ToBytes(disk.get(rel)), 'bank.abdbank');
    expect(pkg1.manifest.packaging).toBe('workspace');
    expect(pkg1.manifest.sources).toHaveLength(2);
    expect(pkg1.manifest.contentHash).toBeTruthy();
    expect(pkg1.manifest.baseContentHash).toBe(pkg1.manifest.contentHash);
    expect(pkg1.manifest.revision).toBe(1);
    expect(disk.has(buildOriginalRelPath(pkg1.manifest.sources[0].sourceHash, '.syx'))).toBe(true);
    expect(disk.has(buildOriginalRelPath(pkg1.manifest.sources[1].sourceHash, '.mid'))).toBe(true);
    expect(disk.has('_inbox/bank.syx')).toBe(false);
    expect(disk.has('_inbox/bank.mid')).toBe(false);
    expect(disk.has('_inbox/bank_dup.syx')).toBe(false);
    expect(disk.has('_inbox/unsupported.zip')).toBe(true);

    // Incremental merge of a new format variant into existing .abdbank + skip identical sourceHash
    const banksIdx = new Map([[`access-virus-b::${pkg1.manifest.contentHash}`, rel]]);
    const virusMidAlt = encodeSysexToSmf(virusSyx, { ticksPerQuarter: 960 });
    const inc1 = await smartImportFiles({
      files: [{ name: 'bank_alt.mid', bytes: virusMidAlt }],
      driver: drv, registry, modelCatalog: catalog, existingBanksIndex: banksIdx,
    });
    expect(inc1.merged).toHaveLength(1);
    expect(inc1.merged[0].addedSources).toEqual(['bank_alt.mid']);
    const pkg2 = parseAbdbankBytes(base64ToBytes(disk.get(rel)), 'bank.abdbank');
    expect(pkg2.manifest.sources).toHaveLength(3);
    const hydrated = parseAbdbankBytes(await hydrateAbdbankPortable({ driver: drv, bankBytes: base64ToBytes(disk.get(rel)) }), 'bank.abdbank');
    expect(hydrated.entries.get('source/bank.syx')).toEqual(virusSyx);
    expect(hydrated.entries.get('source/bank.mid')).toEqual(virusMid);
    expect(hydrated.entries.get('source/bank_alt.mid')).toEqual(virusMidAlt);

    const inc2 = await smartImportFiles({
      files: [{ name: 'bank_alt_copy.mid', bytes: virusMidAlt }],
      driver: drv, registry, modelCatalog: catalog, existingBanksIndex: banksIdx,
    });
    expect(inc2.merged).toHaveLength(0);
    expect(inc2.deduplicated).toHaveLength(1);

    // Readable filename collision with distinct parsed content creates bank-2.abdbank
    const virusOther = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x22, 0xf7]);
    const colRes = await smartImportFiles({
      files: [{ name: 'bank.syx', bytes: virusOther }],
      driver: drv, registry, modelCatalog: catalog, existingBanksIndex: banksIdx,
    });
    expect(colRes.imported[0].relPath).toBe('Access Music/Access Virus B C/Banks/User/bank-2.abdbank');
  });

  it('matches legacy .abdbank by sourceFingerprint, merges new format into source/, upgrades manifest, and avoids -2.abdbank', async () => {
    const registry = createFormatImporterRegistry({ detectSysexModel: createContractSysexDetector(allModelContracts) });
    const catalog = [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' }];
    const virusSyx = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x10, 0xf7]);
    const virusMid = encodeSysexToSmf(virusSyx);
    const legacyFp = await computeBankCanonicalFingerprint(virusSyx, '.syx');
    const legacyManifest = {
      schemaVersion: 2,
      bankName: 'a-b init bank',
      modelId: 'access-virus-b',
      sourceFile: 'a-b init bank.syx',
      sourceExt: '.syx',
      sourceFingerprint: legacyFp,
    };
    const legacyRel = 'Access Music/Access Virus B C/Banks/User/a-b-init-bank.abdbank';
    const legacyZip = writeZipStoreEntries(new Map([
      ['manifest.json', new TextEncoder().encode(JSON.stringify(legacyManifest))],
      ['source/a-b init bank.syx', virusSyx],
    ]));
    const disk = new Map([[legacyRel, bytesToBase64(legacyZip)]]);
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop() })) }; },
      async readFile(r) { return disk.has(r) ? { ok: true, content: disk.get(r) } : { ok: false }; },
      async writeFileAtomic(r, c) { disk.set(r, c); return { ok: true }; },
    };

    const zipPkg = writeZipStoreEntries(new Map([['a-b init bank.syx', virusSyx], ['a-b init bank.mid', virusMid]]));
    const banksIdx = new Map([[`access-virus-b::${legacyFp}`, legacyRel]]);
    const res = await smartImportFiles({
      files: [{ name: 'a-b_init_bank.zip', bytes: zipPkg }],
      driver: drv, registry, modelCatalog: catalog, existingBanksIndex: banksIdx,
    });
    expect(res.imported).toHaveLength(0);
    expect(res.merged).toHaveLength(1);
    expect(res.merged[0].relPath).toBe(legacyRel);
    expect(res.merged[0].addedSources).toEqual(['a-b init bank.mid']);
    expect(res.deduplicated).toHaveLength(1);
    expect(Array.from(disk.keys()).filter((k) => !k.startsWith('_originals/'))).toHaveLength(1);

    const upgraded = parseAbdbankBytes(base64ToBytes(disk.get(legacyRel)), 'a-b-init-bank.abdbank');
    expect(upgraded.manifest.packaging).toBe('workspace');
    expect(upgraded.manifest.contentHash).toBeTruthy();
    expect(upgraded.manifest.baseContentHash).toBe(upgraded.manifest.contentHash);
    expect(upgraded.manifest.revision).toBe(1);
    expect(upgraded.manifest.sources).toHaveLength(2);
    expect(disk.has(buildOriginalRelPath(upgraded.manifest.sources[1].sourceHash, '.mid'))).toBe(true);
    const portable = parseAbdbankBytes(await hydrateAbdbankPortable({ driver: drv, bankBytes: base64ToBytes(disk.get(legacyRel)) }), 'a-b-init-bank.abdbank');
    expect(portable.entries.get('source/a-b init bank.mid')).toEqual(virusMid);
  });

  it('extracts source/ from portable .abdbank into _originals/, routes single presets to singles.abdbank, and merges banks with patchHash dedupe + capacity', async () => {
    const syxA = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x10, 0xf7]);
    const syxB = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x11, 0xf7]);
    const makeSingleDecoder = () => ({
      decodeFile(bytes) {
        const isV = bytes?.[0] === 0xf0 && bytes[1] === 0x00 && bytes[2] === 0x20 && bytes[3] === 0x33;
        if (!isV) return null;
        return { modelId: 'access-virus-b', bankName: 'Single', patches: [{ name: `Lead ${bytes[6]}`, rawData: bytes }] };
      },
    });
    const disk = new Map();
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop() })) }; },
      async readFile(r) { return disk.has(r) ? { ok: true, content: disk.get(r) } : { ok: false }; },
      async writeFileAtomic(r, c) { disk.set(r, c); return { ok: true }; },
    };
    const catalog = [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' }];

    // 1) Importing a portable .abdbank extracts source/* into _originals/ and strips source/ inside workspace ZIP
    const portZip = writeZipStoreEntries(new Map([
      ['manifest.json', new TextEncoder().encode(JSON.stringify({ schemaVersion: 2, packaging: 'portable', bankName: 'PortBank', modelId: 'access-virus-b', sources: [{ fileName: 'lead.syx', ext: '.syx' }] }))],
      ['patches/bank.json', new TextEncoder().encode(JSON.stringify([{ index: 0, name: 'P1', rawData: Array.from(syxA) }, { index: 1, name: 'P2', rawData: Array.from(syxB) }]))],
      ['source/lead.syx', syxA],
    ]));
    const regPort = { decodeFile: () => ({ modelId: 'access-virus-b', bankName: 'PortBank', patches: [{ name: 'P1', rawData: syxA }, { name: 'P2', rawData: syxB }] }) };
    const pRes = await smartImportFiles({ files: [{ name: 'portbank.abdbank', bytes: portZip }], driver: drv, registry: regPort, modelCatalog: catalog });
    const storedBank = parseAbdbankBytes(base64ToBytes(disk.get(pRes.imported[0].relPath)), 'portbank.abdbank');
    expect(storedBank.manifest.packaging).toBe('workspace');
    expect(storedBank.entries.has('source/lead.syx')).toBe(false);
    expect(disk.has(buildOriginalRelPath(storedBank.manifest.sources[0].sourceHash, '.syx'))).toBe(true);

    // 2) Single-preset files route into Presets/User/singles.abdbank and deduplicate matching patchHash
    const regSingle = makeSingleDecoder();
    const s1 = await smartImportFiles({ files: [{ name: 'one.syx', bytes: syxA }], driver: drv, registry: regSingle, modelCatalog: catalog });
    expect(s1.imported[0].relPath).toBe('Access Music/Access Virus B C/Presets/User/singles.abdbank');
    const s2 = await smartImportFiles({ files: [{ name: 'two.syx', bytes: syxB }], driver: drv, registry: regSingle, modelCatalog: catalog });
    expect(s2.merged[0].relPath).toBe('Access Music/Access Virus B C/Presets/User/singles.abdbank');
    const sDup = await smartImportFiles({ files: [{ name: 'dup.syx', bytes: syxA }], driver: drv, registry: regSingle, modelCatalog: catalog });
    expect(sDup.deduplicated).toHaveLength(1);

    // 3) mergePresetsIntoBank deduplicates by patchHash and enforces bankCapacity
    const merged = await mergePresetsIntoBank({
      targetPresets: [{ name: 'Lead 16', rawData: syxA }],
      sourcePresets: [{ name: 'Dup', rawData: syxA }, { name: 'Lead 17', rawData: syxB }, { name: 'Extra', rawData: new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x12, 0xf7]) }],
      mode: 'merge', bankCapacity: 2, dedupe: true,
    });
    expect(merged.addedCount).toBe(1);
    expect(merged.skippedDuplicates).toBe(1);
    expect(merged.overflowCount).toBe(1);
    expect(merged.nextTargetPresets).toHaveLength(2);
  });

  it('deduplicates bank artwork in _covers/, hydrates cover into portable export, and keeps covers non-downloadable', async () => {
    const enc = new TextEncoder();
    const coverDataUrl = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const makeBankZip = (name) => writeZipStoreEntries(new Map([
      ['manifest.json', enc.encode(JSON.stringify({ schemaVersion: 2, bankName: name, modelId: 'access-virus-b', sources: [{ fileName: `${name}.syx`, ext: '.syx' }] }))],
      ['patches/bank.json', enc.encode(JSON.stringify([{ index: 0, name: 'Lead 1' }]))],
    ]));
    const disk = new Map([
      ['Access Music/Access Virus B C/Banks/User/b1.abdbank', bytesToBase64(makeBankZip('Bank 1'))],
      ['Access Music/Access Virus B C/Banks/User/b2.abdbank', bytesToBase64(makeBankZip('Bank 2'))],
    ]);
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop(), sizeBytes: 10, mtimeMs: 1 })) }; },
      async readFile(r, e = 'base64') {
        if (!disk.has(r)) return { ok: false };
        return { ok: true, content: e === 'utf8' ? new TextDecoder().decode(base64ToBytes(disk.get(r))) : disk.get(r) };
      },
      async writeFileAtomic(r, c, e = 'utf8') { disk.set(r, e === 'utf8' ? bytesToBase64(enc.encode(c)) : c); return { ok: true }; },
    };

    const c1 = await classifyBank({ driver: drv, relPath: 'Access Music/Access Virus B C/Banks/User/b1.abdbank', metadata: { modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B C', coverDataUrl }, moveFile: false });
    const c2 = await classifyBank({ driver: drv, relPath: 'Access Music/Access Virus B C/Banks/User/b2.abdbank', metadata: { modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B C', coverDataUrl }, moveFile: false });
    expect(c1.manifest.coverHash).toBe(c2.manifest.coverHash);
    expect(Array.from(disk.keys()).filter((k) => k.startsWith('_covers/'))).toHaveLength(1);
    expect(disk.has(buildCoverRelPath(c1.manifest.coverHash, '.webp'))).toBe(true);

    const reg = createFormatImporterRegistry();
    const scan = await scanWorkspace({ driver: drv, registry: reg, modelCatalog: [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' }] });
    expect(scan.banks).toHaveLength(2);
    expect(scan.unclassified).toHaveLength(0);
    expect(scan.banks[0].coverDataUrl).toBe(coverDataUrl);
    expect(scan.banks[1].coverDataUrl).toBe(coverDataUrl);

    const portBytes = await hydrateAbdbankPortable({ driver: drv, bankBytes: base64ToBytes(disk.get('Access Music/Access Virus B C/Banks/User/b1.abdbank')), bankName: 'b1.abdbank' });
    const portParsed = parseAbdbankBytes(portBytes, 'b1.abdbank');
    expect(portParsed.manifest.packaging).toBe('portable');
    expect(portParsed.entries.has('cover.webp')).toBe(true);
    expect(portParsed.manifest.sources.some((s) => /cover/i.test(s.fileName))).toBe(false);

    const drv2 = {
      async listTree() { return { ok: true, items: [] }; },
      async readFile() { return { ok: false }; },
      async writeFileAtomic(r, c) { disk.set(`reimp/${r}`, c); return { ok: true }; },
    };
    const reimp = await smartImportFiles({ files: [{ name: 'b1.abdbank', bytes: portBytes }], driver: drv2, registry: reg, modelCatalog: [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C' }] });
    const reParsed = parseAbdbankBytes(base64ToBytes(disk.get(`reimp/${reimp.imported[0].relPath}`)), 'b1.abdbank');
    expect(reParsed.manifest.packaging).toBe('workspace');
    expect(reParsed.entries.has('cover.webp')).toBe(false);
    expect(disk.has(`reimp/${buildCoverRelPath(reParsed.manifest.coverHash, '.webp')}`)).toBe(true);
  });

  it('prevents case-only moveItem data loss on save properties and normalizes User origin folder casing', async () => {
    const enc = new TextEncoder();
    const coverDataUrl = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const rel = 'Access Music/Access Virus B C/Banks/User/virusc_bank_c.abdbank';
    const bankZip = writeZipStoreEntries(new Map([
      ['manifest.json', enc.encode(JSON.stringify({ schemaVersion: 2, bankName: 'VirusC_Bank_C', modelId: 'access-virus-b' }))],
      ['patches/bank.json', enc.encode(JSON.stringify([{ index: 0, name: 'Lead' }]))],
    ]));
    const disk = new Map([[rel.toLowerCase(), { origPath: rel, b64: bytesToBase64(bankZip) }]]);
    const moveSpy = vi.fn(async (from, to) => {
      const rec = disk.get(from.toLowerCase());
      if (!rec) return { ok: false };
      disk.set(to.toLowerCase(), { origPath: to, b64: rec.b64 });
      disk.delete(from.toLowerCase());
      return { ok: true };
    });
    const caseInsensitiveDrv = {
      async readFile(r) { const rec = disk.get(r.toLowerCase()); return rec ? { ok: true, content: rec.b64 } : { ok: false }; },
      async writeFileAtomic(r, c, e = 'utf8') {
        disk.set(r.toLowerCase(), { origPath: r, b64: e === 'utf8' ? bytesToBase64(enc.encode(c)) : c });
        return { ok: true };
      },
      moveItem: moveSpy,
    };

    const res = await classifyBank({
      driver: caseInsensitiveDrv,
      relPath: rel,
      metadata: { modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C', origin: 'user', coverDataUrl },
      moveFile: true,
    });
    expect(moveSpy).not.toHaveBeenCalled();
    expect(res.mode).toBe('abdbank-zip');
    expect(res.relPath).toBe(rel);
    expect(disk.has(rel.toLowerCase())).toBe(true);
    expect(disk.has(`${rel.toLowerCase()}.meta.json`)).toBe(false);
    expect(res.manifest.coverHash).toBeTruthy();

    const fsMap = new Map([['Access Music/Bank/Banks/User/test.abdbank', 'AQID']]);
    const delSpy = vi.fn();
    const mockDir = {
      kind: 'directory', name: 'ROOT',
      async getDirectoryHandle(seg) { return { ...mockDir, name: seg, getDirectoryHandle: (s) => mockDir.getDirectoryHandle(`${seg}/${s}`), getFileHandle: async (fn) => ({ getFile: async () => ({ arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }) }), removeEntry: delSpy }; },
    };
    const fsDrv = createWebFsAccessDriver(mockDir);
    const mv = await fsDrv.moveItem('Access Music/Bank/Banks/User/test.abdbank', 'Access Music/Bank/Banks/user/test.abdbank');
    expect(mv).toEqual({ ok: true, fromRelPath: 'Access Music/Bank/Banks/User/test.abdbank', toRelPath: 'Access Music/Bank/Banks/User/test.abdbank' });
    expect(delSpy).not.toHaveBeenCalled();
    expect(fsMap.size).toBe(1);
  });

  it('saveBrandMeta, saveModelMeta and loadWorkspaceCatalogOverrides store covers in _covers/ and append custom models cleanly', async () => {
    const enc = new TextEncoder();
    const logoSvg = 'data:image/svg+xml;base64,PHN2Zy8+';
    const coverWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const disk = new Map();
    const drv = {
      async listTree() {
        return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop(), sizeBytes: 10, mtimeMs: 1 })) };
      },
      async readFile(r, e = 'base64') {
        if (!disk.has(r)) return { ok: false };
        return { ok: true, content: e === 'utf8' ? new TextDecoder().decode(base64ToBytes(disk.get(r))) : disk.get(r) };
      },
      async writeFileAtomic(r, c, e = 'utf8') { disk.set(r, e === 'utf8' ? bytesToBase64(enc.encode(c)) : c); return { ok: true }; },
    };

    const bRes = await saveBrandMeta({ driver: drv, brand: 'Access Music', logoDataUrl: logoSvg });
    expect(bRes.relPath).toBe('Access Music/brand.json');
    expect(disk.has(buildCoverRelPath(bRes.meta.logoHash, '.svg'))).toBe(true);

    const mRes1 = await saveModelMeta({ driver: drv, brand: 'Access Music', modelId: 'access-virus-b', modelName: 'Access Virus B / C', coverDataUrl: coverWebp, bankCapacity: 128 });
    const mRes2 = await saveModelMeta({ driver: drv, brand: 'Clavia', modelName: 'Nord Lead 2', coverDataUrl: coverWebp, bankCapacity: 99, custom: true });
    expect(mRes1.meta.coverHash).toBe(mRes2.meta.coverHash);
    expect(Array.from(disk.keys()).filter((k) => k.startsWith('_covers/') && k.endsWith('.webp'))).toHaveLength(1);

    const { catalog } = await loadWorkspaceCatalogOverrides({
      driver: drv,
      baseCatalog: [{ modelId: 'access-virus-b', brand: 'Access Music', modelName: 'Access Virus B / C', modelCoverUrl: '' }],
    });
    expect(catalog.find((m) => m.modelId === 'access-virus-b').brandLogoUrl).toBe(logoSvg);
    expect(catalog.find((m) => m.modelId === 'access-virus-b').modelCoverUrl).toBe(coverWebp);
    const nord = catalog.find((m) => m.modelId === 'custom-clavia-nord-lead-2');
    expect(nord).toMatchObject({ brand: 'Clavia', modelName: 'Nord Lead 2', custom: true, bankCapacity: 99, modelCoverUrl: coverWebp });

    const scan = await scanWorkspace({ driver: drv, registry: createFormatImporterRegistry(), modelCatalog: catalog });
    expect(scan.unclassified).toHaveLength(0);
    expect(scan.banks).toHaveLength(0);
  });

  it('persists base-contract attributes on custom models and enforces official-technical / user-visual precedence on promotion', async () => {
    const enc = new TextEncoder();
    const userCover = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const disk = new Map();
    const drv = {
      async readFile(r, e = 'base64') {
        if (!disk.has(r)) return { ok: false };
        return { ok: true, content: e === 'utf8' ? new TextDecoder().decode(base64ToBytes(disk.get(r))) : disk.get(r) };
      },
      async writeFileAtomic(r, c, e = 'utf8') { disk.set(r, e === 'utf8' ? bytesToBase64(enc.encode(c)) : c); return { ok: true }; },
    };

    const saved = await saveModelMeta({
      driver: drv,
      brand: 'Clavia',
      modelName: 'Nord Lead 2',
      coverDataUrl: userCover,
      banksCount: 10,
      programsPerBank: 99,
      sysexHeader: 'f0 33 04 f7',
      hardwareSpecs: { year: '1997', synthesis: 'Virtual Analog', notes: 'My unit OS 1.06', links: { manual: 'https://example.com/nl2.pdf' } },
      custom: true,
    });
    expect(saved.meta.sysexHeader).toBe('33 04');
    expect(saved.meta.programsPerBank).toBe(99);
    expect(saved.meta.banksCount).toBe(10);

    const customOnly = await loadWorkspaceCatalogOverrides({ driver: drv, baseCatalog: [] });
    expect(customOnly.catalog).toHaveLength(1);
    expect(customOnly.catalog[0]).toMatchObject({
      modelId: 'custom-clavia-nord-lead-2',
      banksCount: 10,
      programsPerBank: 99,
      bankCapacity: 99,
      sysexHeader: '33 04',
      modelCoverUrl: userCover,
      custom: true,
    });

    // Later an official contract exists in baseCatalog for Clavia / Nord Lead 2:
    const promoted = await loadWorkspaceCatalogOverrides({
      driver: drv,
      baseCatalog: [{
        modelId: 'clavia-nord-lead-2',
        brand: 'Clavia',
        modelName: 'Nord Lead 2',
        banksCount: 4,
        programsPerBank: 40,
        bankCapacity: 40,
        modelCoverUrl: '/official/nl2.webp',
        hardwareSpecs: { polyphony: '16 voices', notes: 'Official description' },
      }],
    });
    expect(promoted.catalog).toHaveLength(1);
    expect(promoted.catalog[0]).toMatchObject({
      modelId: 'clavia-nord-lead-2',
      banksCount: 4,
      programsPerBank: 40,
      bankCapacity: 40,
      modelCoverUrl: userCover,
      hardwareSpecs: {
        polyphony: '16 voices',
        year: '1997',
        synthesis: 'Virtual Analog',
        notes: 'My unit OS 1.06',
        links: { manual: 'https://example.com/nl2.pdf' },
      },
    });
  });

  it('migrateWorkspaceSelection copies and moves selected banks with library metadata', async () => {
    const srcMap = new Map([
      ['Korg/MS2000/Banks/User/a.abdbank', 'AQID'],
      ['Korg/MS2000/Banks/User/library.json', 'e30='],
      ['Korg/MS2000/Banks/User/b.abdbank', 'BAUG'],
    ]);
    const dstMap = new Map();
    const makeDrv = (m) => ({
      async readFile(r) { return m.has(r) ? { ok: true, content: m.get(r) } : { ok: false }; },
      async writeFileAtomic(r, c) { m.set(r, c); return { ok: true }; },
      async deleteItem(r) { m.delete(r); return { ok: true }; },
    });
    const res = await migrateWorkspaceSelection({
      sourceDriver: makeDrv(srcMap), targetDriver: makeDrv(dstMap),
      relPaths: ['Korg/MS2000/Banks/User/a.abdbank'], mode: 'move',
    });
    expect(res.moved).toEqual(['Korg/MS2000/Banks/User/a.abdbank']);
    expect(dstMap.has('Korg/MS2000/Banks/User/a.abdbank')).toBe(true);
    expect(dstMap.has('Korg/MS2000/Banks/User/library.json')).toBe(true);
    expect(srcMap.has('Korg/MS2000/Banks/User/a.abdbank')).toBe(false);
    expect(srcMap.has('Korg/MS2000/Banks/User/b.abdbank')).toBe(true);
  });

  it('scanWorkspace extracts and caches lightweight presetNames[] and invalidates v1 cache', async () => {
    const enc = new TextEncoder();
    const zip = writeZipStoreEntries(new Map([
      ['manifest.json', enc.encode(JSON.stringify({ schemaVersion: 2, bankName: 'Indexed Bank', modelId: 'korg-ms2000' }))],
      ['patches/bank.json', enc.encode(JSON.stringify([{ index: 0, name: 'Warm Juno Pad', category: 'Pad', author: 'AJ' }, { index: 1, name: 'Acid Bass', category: 'Bass' }]))],
    ]));
    const rel = 'Korg/MS2000/Banks/User/indexed.abdbank';
    const disk = new Map([
      [rel, bytesToBase64(zip)],
      ['_meta/index.cache.json', bytesToBase64(enc.encode(JSON.stringify({ version: 1, entries: { [rel]: { sizeBytes: 10, mtimeMs: 1, decoded: { modelId: 'korg-ms2000', bankName: 'Old Cache' } } } })))],
    ]);
    const drv = {
      async listTree() { return { ok: true, items: [{ relPath: rel, name: 'indexed.abdbank', ext: '.abdbank', sizeBytes: 10, mtimeMs: 1 }] }; },
      async readFile(r, e = 'base64') {
        if (!disk.has(r)) return { ok: false };
        return { ok: true, content: e === 'utf8' ? new TextDecoder().decode(base64ToBytes(disk.get(r))) : disk.get(r) };
      },
      async writeFileAtomic(r, c, e = 'utf8') { disk.set(r, e === 'utf8' ? bytesToBase64(enc.encode(c)) : c); return { ok: true }; },
    };
    const res = await scanWorkspace({ driver: drv, registry: createFormatImporterRegistry(), modelCatalog: [{ modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' }] });
    expect(res.banks).toHaveLength(1);
    expect(res.banks[0].presetNames).toEqual(['Warm Juno Pad Pad AJ', 'Acid Bass Bass']);
    const savedCache = JSON.parse(new TextDecoder().decode(base64ToBytes(disk.get('_meta/index.cache.json'))));
    expect(savedCache.version).toBe(2);
    expect(savedCache.entries[rel].decoded.presetNames).toEqual(['Warm Juno Pad Pad AJ', 'Acid Bass Bass']);
  });

  it('smartImportFiles packs .abdmodbank with full patches/bank.json and routes .abdmod single patches to singles.abdbank', async () => {
    const enc = new TextEncoder();
    const disk = new Map();
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop() })) }; },
      async readFile(r) { return disk.has(r) ? { ok: true, content: disk.get(r) } : { ok: false }; },
      async writeFileAtomic(r, c) { disk.set(r, c); return { ok: true }; },
    };
    const modBank = {
      format: 'abdmodbank', schemaVersion: 1,
      metadata: { name: 'Modular Lab', author: 'ABD', description: 'Test', createdAt: '2026-12-10T00:00:00Z', modifiedAt: '2026-12-10T00:00:00Z' },
      patches: [
        { id: 'bass_1', name: 'Bass 1', category: 'Bass', tags: ['acid'], favorite: true, sha256: 'a'.repeat(64), axolotiPortable: true, patch: { format: 'abdmod', schemaVersion: 1, metadata: { name: 'Bass 1' }, rack: { modules: [{ moduleId: 'vco' }] }, cables: [] } },
        { id: 'pad_2', name: 'Pad 2', category: 'Pad', tags: ['wide'], favorite: false, sha256: 'b'.repeat(64), axolotiPortable: false, patch: { format: 'abdmod', schemaVersion: 1, metadata: { name: 'Pad 2' }, rack: { modules: [{ moduleId: 'vcf' }] }, cables: [] } },
      ],
    };
    const singleMod = {
      format: 'abdmod', schemaVersion: 1,
      metadata: { name: 'Solo Arp', author: 'AJ', category: 'Lead', tags: ['arp'] },
      rack: { modules: [{ moduleId: 'adsr' }] }, cables: [],
    };
    const catalog = [{ modelId: 'abd-modular', brand: 'ABDSynths', modelName: 'ABDModular' }];
    const reg = createFormatImporterRegistry();
    const res = await smartImportFiles({
      files: [
        { name: 'modular_lab.abdmodbank', bytes: enc.encode(JSON.stringify(modBank)) },
        { name: 'solo_arp.abdmod', bytes: enc.encode(JSON.stringify(singleMod)) },
      ],
      driver: drv, registry: reg, modelCatalog: catalog, scopeModels: ['abd-modular'],
    });
    expect(res.imported).toHaveLength(2);
    const bankRel = 'ABDSynths/ABDModular/Banks/User/modular_lab.abdbank';
    const singleRel = 'ABDSynths/ABDModular/Presets/User/singles.abdbank';
    expect(disk.has(bankRel)).toBe(true);
    expect(disk.has(singleRel)).toBe(true);

    const parsedBank = parseAbdbankBytes(base64ToBytes(disk.get(bankRel)), 'modular_lab.abdbank');
    expect(parsedBank.manifest.packaging).toBe('workspace');
    expect(parsedBank.manifest.presetFormat).toBe('native');
    const savedPatches = JSON.parse(new TextDecoder().decode(parsedBank.entries.get('patches/bank.json')));
    expect(savedPatches).toHaveLength(2);
    expect(savedPatches[0]).toMatchObject({ id: 'bass_1', name: 'Bass 1', isFavorite: true, axolotiPortable: true, tags: ['acid'], sha256: 'a'.repeat(64) });
    expect(savedPatches[0].patch.rack.modules[0].moduleId).toBe('vco');
    expect(disk.has(buildOriginalRelPath(parsedBank.manifest.sources[0].sourceHash, '.abdmodbank'))).toBe(true);

    const parsedSingle = parseAbdbankBytes(base64ToBytes(disk.get(singleRel)), 'singles.abdbank');
    const singlePatches = JSON.parse(new TextDecoder().decode(parsedSingle.entries.get('patches/bank.json')));
    expect(singlePatches).toHaveLength(1);
    expect(singlePatches[0].name).toBe('Solo Arp');
    expect(singlePatches[0].patch.rack.modules[0].moduleId).toBe('adsr');
  });

  it('smartImportFiles + scanWorkspace support ABDMCX0X abd_structured_rompler .abdbank, .abdpart and .abdmulti non-destructively', async () => {
    const enc = new TextEncoder();
    const covUrl = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const romplerManifest = {
      schemaVersion: '1.0.0',
      formatId: 'abd_structured_rompler',
      bankId: 'vinyl_kits',
      bankName: 'Vinyl Kits',
      author: 'ABD',
      coverWebpDataUrl: covUrl,
      wavePool: [{ id: 'w_0001', name: 'Kick 808' }, { id: 'w_0002', name: 'Snare 808' }],
      drumKits: [{ id: 'kit_1', name: 'Boom Bap Kit', category: 'DrumKit', slots: [{ midiNote: 36, name: 'Kick' }] }],
      tones: [{ id: 'tone_1', name: 'Sub Warm Bass', category: 'Bass' }],
    };
    const wavBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00]);
    const romplerZip = writeZipStoreEntries(new Map([
      ['manifest.json', enc.encode(JSON.stringify(romplerManifest))],
      ['samples/w_0001.wav', wavBytes],
    ]));
    const partJson = { schemaVersion: '1.0.0', formatId: 'abd_part_preset', name: 'Acid 303 Part', partKind: 'chromatic', engineKind: 'virtual_analog', categoryLabel: 'Acid' };
    const multiJson = { schemaVersion: '1.0.0', formatId: 'abd_multi_preset', name: 'Live Groove 16', parts: [], categoryLabel: 'Multi' };

    const disk = new Map();
    const drv = {
      async listTree() { return { ok: true, items: Array.from(disk.keys()).map((relPath) => ({ relPath, name: relPath.split('/').pop(), ext: '.' + relPath.split('.').pop(), sizeBytes: 10, mtimeMs: 1 })) }; },
      async readFile(r, e = 'base64') {
        if (!disk.has(r)) return { ok: false };
        return { ok: true, content: e === 'utf8' ? new TextDecoder().decode(base64ToBytes(disk.get(r))) : disk.get(r) };
      },
      async writeFileAtomic(r, c, e = 'utf8') { disk.set(r, e === 'utf8' ? bytesToBase64(enc.encode(c)) : c); return { ok: true }; },
    };

    const catalog = [{ modelId: 'abd-mcx0x', brand: 'ABDSynths', modelName: 'ABDMCX0X' }];
    const reg = createFormatImporterRegistry();
    const res = await smartImportFiles({
      files: [
        { name: 'Vinyl_Kits.abdbank', bytes: romplerZip },
        { name: 'acid.abdpart', bytes: enc.encode(JSON.stringify(partJson)) },
        { name: 'live.abdmulti', bytes: enc.encode(JSON.stringify(multiJson)) },
      ],
      driver: drv, registry: reg, modelCatalog: catalog, scopeModels: ['abd-mcx0x'],
    });
    expect(res.imported.length + res.merged.length).toBe(3);

    const bankRel = 'ABDSynths/ABDMCX0X/Banks/User/Vinyl_Kits.abdbank';
    expect(disk.has(bankRel)).toBe(true);
    expect(Array.from(disk.keys()).some((k) => k.startsWith('_originals/') && k.endsWith('.abdbank'))).toBe(false);

    const storedRompler = parseAbdbankBytes(base64ToBytes(disk.get(bankRel)), 'Vinyl_Kits.abdbank');
    expect(storedRompler.manifest.schemaVersion).toBe('1.0.0');
    expect(storedRompler.manifest.formatId).toBe('abd_structured_rompler');
    expect(storedRompler.entries.get('samples/w_0001.wav')).toEqual(wavBytes);

    const scan = await scanWorkspace({ driver: drv, registry: reg, modelCatalog: catalog });
    const romplerEntry = scan.banks.find((b) => b.relPath === bankRel);
    expect(romplerEntry).toBeTruthy();
    expect(romplerEntry.coverDataUrl).toBe(covUrl);
    expect(romplerEntry.coverHash).toBeTruthy();
    expect(disk.has(buildCoverRelPath(romplerEntry.coverHash, '.webp'))).toBe(true);
    expect(romplerEntry.presetNames).toEqual(['Boom Bap Kit DrumKit ABD', 'Sub Warm Bass Bass ABD']);
    expect(disk.has('ABDSynths/ABDMCX0X/Presets/User/singles.abdbank')).toBe(true);
  });

  it('mirrorCatalogAssetsToCovers mirrors brand SVGs and model WebP covers into _covers/ with deduplication and cache', async () => {
    const enc = new TextEncoder();
    const svgBytes = enc.encode('<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>');
    const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    const inlineWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4';
    const disk = new Map();
    const drv = {
      async readFile(r) { return disk.has(r) ? { ok: true, content: disk.get(r) } : { ok: false }; },
      async writeFileAtomic(r, c) { disk.set(r, c); return { ok: true }; },
    };
    const fetchMock = vi.fn(async (url) => ({
      ok: true,
      headers: { get: () => (url.endsWith('.svg') ? 'image/svg+xml' : 'image/webp') },
      arrayBuffer: async () => (url.endsWith('.svg') ? svgBytes : webpBytes).buffer,
    }));
    const catalog = [
      { modelId: 'korg-ms2000', brand: 'Korg', brandLogoUrl: '/assets/korg.svg', modelCoverUrl: '/assets/ms2000.webp' },
      { modelId: 'korg-microkorg', brand: 'Korg', brandLogoUrl: '/assets/korg.svg', modelCoverUrl: inlineWebp },
    ];
    const cache = new Set();

    const first = await mirrorCatalogAssetsToCovers({ driver: drv, catalog, fetchImpl: fetchMock, mirroredCache: cache });
    expect(first.mirroredCount).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const coverFiles = Array.from(disk.keys()).filter((k) => k.startsWith('_covers/'));
    expect(coverFiles.filter((k) => k.endsWith('.svg'))).toHaveLength(1);
    expect(coverFiles.filter((k) => k.endsWith('.webp'))).toHaveLength(2);

    const second = await mirrorCatalogAssetsToCovers({ driver: drv, catalog, fetchImpl: fetchMock, mirroredCache: cache });
    expect(second.mirroredCount).toBe(0);
    expect(second.skippedCount).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
