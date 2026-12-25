import { describe, expect, it } from 'vitest';
import { createIndexedDbDriver } from '../Utils/BanksStorage/indexedDbDriver.js';
import { createWebFsAccessDriver } from '../Utils/BanksStorage/webFsAccessDriver.js';

function createMockDirHandle(tree) {
  return {
    kind: 'directory',
    name: tree.name || 'root',
    async *entries() {
      for (const [name, node] of Object.entries(tree.children || {})) {
        if (node.kind === 'directory') {
          yield [name, createMockDirHandle({ name, children: node.children })];
        } else {
          yield [name, {
            kind: 'file',
            name,
            async getFile() {
              return { size: node.size || 16, lastModified: 1000 };
            },
          }];
        }
      }
    },
  };
}

describe('BanksStorage _pending isolation', () => {
  it('createIndexedDbDriver excluye _pending/ por defecto y lo expone con includePending=true', async () => {
    const drv = createIndexedDbDriver({ indexedDB: null });
    await drv.writeFileAtomic('ABDRD50/Banks/Factory/Roland_D50.abdbank', 'AQID', 'base64');
    await drv.writeFileAtomic('_pending/Roland/D-50/raw_dump.syx', '8H9/', 'base64');
    await drv.writeFileAtomic('_inbox/incoming.syx', '8H9/', 'base64');

    const normal = await drv.listTree({ scopeModels: ['ABDRD50'] });
    expect(normal.items.map((i) => i.relPath).sort()).toEqual([
      'ABDRD50/Banks/Factory/Roland_D50.abdbank',
      '_inbox/incoming.syx',
    ]);

    const curation = await drv.listTree({ scopeModels: ['ABDRD50'], includePending: true });
    expect(curation.items.map((i) => i.relPath).sort()).toEqual([
      'ABDRD50/Banks/Factory/Roland_D50.abdbank',
      '_inbox/incoming.syx',
      '_pending/Roland/D-50/raw_dump.syx',
    ]);
  });

  it('createWebFsAccessDriver omite _pending/ por defecto y lo recorre con includePending=true', async () => {
    const mockRoot = createMockDirHandle({
      name: 'WORKING FOLDER',
      children: {
        ABDRD50: { kind: 'directory', children: { 'd50.abdbank': { kind: 'file', size: 120 } } },
        _pending: {
          kind: 'directory',
          children: {
            Nord: { kind: 'directory', children: { 'lead2.syx': { kind: 'file', size: 64 } } },
          },
        },
      },
    });
    const drv = createWebFsAccessDriver(mockRoot);

    const normal = await drv.listTree({ scopeModels: ['ABDRD50'] });
    expect(normal.items.map((i) => i.relPath)).toEqual(['ABDRD50/d50.abdbank']);

    const curation = await drv.listTree({ scopeModels: ['ABDRD50'], includePending: true });
    expect(curation.items.map((i) => i.relPath).sort()).toEqual([
      'ABDRD50/d50.abdbank',
      '_pending/Nord/lead2.syx',
    ]);
  });
});
