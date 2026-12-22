import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { pathToFileURL } from 'node:url';

import { TOOLS_CATALOG, formatToolsList, runAbdToolsCli } from '../Scripts/abd-tools.mjs';
import { isCliMain, normalizeEol, writeIfChanged } from '../Scripts/lib/cliUtils.mjs';
import { syncDirectory } from '../Scripts/lib/syncDir.mjs';
import { syncDirectory as legacySyncDirectory } from '../Scripts/webui/sync_abdbank.mjs';
import { parseSecurityArgs, runSecurityScanCli } from '../Scripts/qa/security_scan.mjs';

describe('ABDShared/Scripts launcher & shared lib', () => {
  it('abd-tools.mjs expone catalogo ordenado, list/--help y rechaza comandos invalidos', () => {
    expect(TOOLS_CATALOG.length).toBeGreaterThanOrEqual(15);
    const logs = [];
    const errors = [];
    const io = { log: (m) => logs.push(m), error: (m) => errors.push(m) };

    expect(runAbdToolsCli(['list'], io)).toBe(0);
    expect(logs.join('\n')).toContain('docs:check');
    expect(logs.join('\n')).toContain('qa:security');
    expect(formatToolsList()).toContain('hygiene:prune-baselines');

    expect(runAbdToolsCli(['--help'], io)).toBe(0);
    expect(runAbdToolsCli(['comando-inexistente'], io)).toBe(1);
    expect(errors[0]).toContain('Comando desconocido');
  });

  it('abd-tools.mjs reenvia argumentos al subcomando seleccionado', () => {
    const spawnMock = vi.fn(() => ({ status: 0 }));
    const rc = runAbdToolsCli(['qa:security', '--root', 'WebUI'], { log: vi.fn(), error: vi.fn() }, spawnMock);
    expect(rc).toBe(0);
    expect(spawnMock).toHaveBeenCalledTimes(1);
    const [cmd, args] = spawnMock.mock.calls[0];
    expect(cmd).toBe(process.execPath);
    expect(args[0]).toMatch(/security_scan\.mjs$/);
    expect(args.slice(1)).toEqual(['--root', 'WebUI']);
  });

  it('cliUtils.mjs y syncDir.mjs + shim sync_abdbank funcionan de forma determinista', () => {
    expect(normalizeEol('a\r\nb\r\n')).toBe('a\nb\n');
    expect(isCliMain(pathToFileURL(path.resolve('Scripts/abd-tools.mjs')).href, ['node', 'Scripts/abd-tools.mjs'])).toBe(true);
    expect(legacySyncDirectory).toBe(syncDirectory);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-syncdir-'));
    try {
      const targetFile = path.join(tmp, 'nested', 'out.txt');
      expect(writeIfChanged(targetFile, 'hola\r\nmundo')).toBe(true);
      expect(writeIfChanged(targetFile, 'hola\nmundo')).toBe(false);

      const src = path.join(tmp, 'src');
      const dst = path.join(tmp, 'dst');
      writeIfChanged(path.join(src, 'a.txt'), 'uno');
      const dry = syncDirectory(src, dst, { dryRun: true });
      expect(dry.copied).toEqual(['a.txt']);
      expect(fs.existsSync(path.join(dst, 'a.txt'))).toBe(false);

      const real = syncDirectory(src, dst);
      expect(real.copied).toEqual(['a.txt']);
      expect(fs.existsSync(path.join(dst, 'a.txt'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('security_scan.mjs acepta tanto --root como --dir en CLI', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-seccli-'));
    try {
      expect(parseSecurityArgs(['--root', tmp]).targetDir).toBe(path.resolve(tmp));
      expect(parseSecurityArgs(['--dir', tmp]).targetDir).toBe(path.resolve(tmp));

      fs.writeFileSync(path.join(tmp, 'vuln.js'), 'box.innerHTML = `<b>${patch.name}</b>`;\n', 'utf8');
      const errors = [];
      const rc = runSecurityScanCli(['--root', tmp], { log: vi.fn(), error: (m) => errors.push(m) });
      expect(rc).toBe(1);
      expect(errors[0]).toContain('UNESCAPED_DATA_IN_SINK');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
