import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { loadSdkPins, ensurePnpmWorkspace, patchLibremidiMsvc, runBootstrapCiWorkspace } from './bootstrap_ci_workspace.mjs';
import { renderSynthCiYml, renderSynthReleaseYml, runSyncSynthWorkflows } from './sync_synth_workflows.mjs';
import { scanBuildArtifacts } from '../installer/synth_packager.mjs';

describe('CI bootstrap & workflow sync', () => {
  it('sdk-pins.json declara los 7 SDKs requeridos con probe y commit validos', () => {
    const pins = loadSdkPins();
    const names = Object.keys(pins);
    expect(names).toEqual(['clap', 'clap-wrapper', 'vst3sdk', 'libremidi', 'choc', 'miniaudio', 'vst2sdk']);
    for (const cfg of Object.values(pins)) {
      expect(cfg.repo).toMatch(/^https:\/\/github\.com\//);
      expect(cfg.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(cfg.probe.length).toBeGreaterThan(2);
    }
  });

  it('ci:bootstrap --check pasa sobre el workspace local sin tocar pnpm-workspace.yaml', () => {
    const logs = [];
    const code = runBootstrapCiWorkspace(['--repo', 'ABDRD50', '--check'], {
      log: (m) => logs.push(m),
      error: (m) => logs.push(m),
    });
    expect(code).toBe(0);
    expect(logs.some((l) => l.includes('sdks=7'))).toBe(true);
  });

  it('ensurePnpmWorkspace genera package.json y pnpm-workspace.yaml en un runner limpio', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-ci-ws-'));
    try {
      const actions = ensurePnpmWorkspace({ suiteRoot: tmp, synthRepo: 'ABDRD50', io: { log() {} } });
      expect(actions).toEqual(['package.json', 'pnpm-workspace.yaml']);
      const ws = fs.readFileSync(path.join(tmp, 'pnpm-workspace.yaml'), 'utf8');
      expect(ws).toContain('ABDShared');
      expect(ws).toContain('ABDBankManager/packages/*');
      expect(ws).toContain('ABDRD50');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('ci:sync-workflows --repo ABDRD50 --check pasa y genera ci.yml + release.yml validos', () => {
    const ciYml = renderSynthCiYml({ repoName: 'ABDRD50' });
    expect(ciYml).toContain('reusable-synth-ci.yml@main');
    expect(ciYml).toContain('synth_repo: ABDRD50');

    const relYml = renderSynthReleaseYml({ repoName: 'ABDRD50', productId: 'abdrd50', appName: 'ABDRD50' });
    expect(relYml).toContain('reusable-synth-release.yml@main');
    expect(relYml).toContain('workflow_dispatch:');
    expect(relYml).toContain('- "v*"');

    const code = runSyncSynthWorkflows(['--repo', 'ABDRD50', '--check'], { log() {}, error() {} });
    expect(code).toBe(0);

    const allLogs = [];
    const allCode = runSyncSynthWorkflows(['--all', '--dry-run'], { log: (m) => allLogs.push(m), error: (m) => allLogs.push(m) });
    expect(allCode).toBe(0);
    expect(allLogs.length).toBe(21);
  });

  it('scanBuildArtifacts detecta bundles .clap de directorio (macOS) y standalone POSIX ejecutable', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-pkg-scan-'));
    try {
      const relDir = path.join(tmp, 'build-dry', 'Release');
      fs.mkdirSync(path.join(relDir, 'ABDRD50.clap', 'Contents', 'MacOS'), { recursive: true });
      fs.mkdirSync(path.join(relDir, 'ABDRD50.vst3', 'Contents', 'MacOS'), { recursive: true });
      const binPath = path.join(relDir, 'abdrd50');
      fs.writeFileSync(binPath, '#!/bin/sh\necho ok\n', 'utf8');
      if (process.platform !== 'win32') fs.chmodSync(binPath, 0o755);

      const found = scanBuildArtifacts(tmp, 'abdrd50');
      const fmts = found.map((x) => x.format);
      expect(fmts).toContain('clap');
      expect(fmts).toContain('vst3');
      if (process.platform !== 'win32') expect(fmts).toContain('standalone');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('patchLibremidiMsvc envuelve noexcept(...) de copy_constructor y move_constructor de forma idempotente', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-libremidi-patch-'));
    try {
      const hdrDir = path.join(tmp, 'libremidi', 'include', 'libremidi');
      fs.mkdirSync(hdrDir, { recursive: true });
      const hdrPath = path.join(hdrDir, 'system_error2.hpp');
      const fixture = [
        '  template <class T>',
        '  static error_value<> copy_constructor(const error& e) noexcept(',
        '      std::is_nothrow_copy_constructible<T>::value',
        '      && std::is_nothrow_move_constructible<T>::value',
        '      )',
        '  { return {}; }',
        '',
        '  template <class T>',
        '  static error_value<> move_constructor(error&& e) noexcept(',
        '      std::is_nothrow_move_constructible<T>::value',
        '      )',
        '  { return {}; }',
      ].join('\r\n');
      fs.writeFileSync(hdrPath, fixture, 'utf8');

      expect(patchLibremidiMsvc(tmp, { log() {} })).toBe(true);
      const patched = fs.readFileSync(hdrPath, 'utf8');
      expect(patched).toContain('#if !defined(_MSC_VER)\n      noexcept(');
      expect(patched.match(/#if !defined\(_MSC_VER\)/g)?.length).toBe(2);
      expect(patchLibremidiMsvc(tmp, { log() {} })).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
