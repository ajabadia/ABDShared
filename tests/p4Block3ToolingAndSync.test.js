import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { validateAndProcess, generateCppHeader, generateJsModule } from '../Scripts/registry/registry_core.mjs';
import { runRegistryCli } from '../Scripts/registry/cli.mjs';
import { findBareImports, verifyDistBundle, writeIfChanged } from '../Scripts/webui/build_webui.mjs';
import { syncDirectory } from '../Scripts/webui/sync_abdbank.mjs';
import { verifyEmbeddedBinary } from '../Scripts/webui/verify_embedded_bundle.mjs';

import {
  ERROR_CODES,
  SysExError,
  asTypedError,
  createSysExAssembler,
  createReconnectBackoff,
  SYNC_CONNECTION_STATES,
  createHardwareSyncStore,
} from '../Utils/index.js';

describe('P4 Block 3 Promotions (P4-05, P4-09, P4-12)', () => {
  it('P4-05: Scripts/registry valida esquemas, genera C++/JS y --check detecta deriva', () => {
    const schema = {
      synth: 'TEST_SYNTH',
      version: '1.0.0',
      parameters: [
        { id: 'cutoff', name: 'Cutoff', group: 'VCF', min: 20, max: 20000, default: 1000, type: 'continuous', cc: 74 },
        { id: 'mode', name: 'Mode', group: 'VCF', min: 0, max: 2, default: 0, type: 'choice', choices: ['LP', 'BP', 'HP'], sysex: false },
        { id: 'bypass', name: 'Bypass', min: 0, max: 1, default: 0, type: 'bool' },
      ],
    };

    const { processed, errors, sysexCount } = validateAndProcess(schema.parameters);
    expect(errors).toEqual([]);
    expect(sysexCount).toBe(2);
    expect(processed[2].type).toBe('boolean');

    const bipolarCheck = validateAndProcess([
      { id: 'pan', name: 'Pan', type: 'bipolar', curve: 'SymBipolar', smoothing: 'None', wire: 'CC', wireCodec: 'Bipolar', min: 0, max: 127, default: 64, cc: 10 },
    ]);
    expect(bipolarCheck.errors).toEqual([]);

    const bad = validateAndProcess([
      { id: 'a', name: 'A', min: 0, max: 1, default: 0, type: 'continuous', cc: 7 },
      { id: 'a', name: 'A2', min: 0, max: 1, default: 0, type: 'choice', cc: 7 },
    ]);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const cpp = generateCppHeader(schema, processed, { namespaceName: 'Test::Reg' });
    expect(cpp).toContain('namespace Test { namespace Reg {');
    expect(cpp).toContain('kParameterCount = 3');

    const js = generateJsModule(schema, processed);
    expect(js).toContain('export const PARAMETERS_SPEC');

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-reg-'));
    try {
      const schemaPath = path.join(tmp, 'schema.json');
      const cppPath = path.join(tmp, 'Registry.gen.h');
      const jsPath = path.join(tmp, 'registry.gen.js');
      fs.writeFileSync(schemaPath, JSON.stringify(schema), 'utf8');

      const silentIo = { log: vi.fn(), error: vi.fn() };
      expect(runRegistryCli(['--input', schemaPath, '--cpp', cppPath, '--js', jsPath, '--namespace', 'Test::Reg'], silentIo)).toBe(0);
      expect(runRegistryCli(['--input', schemaPath, '--cpp', cppPath, '--js', jsPath, '--namespace', 'Test::Reg', '--check'], silentIo)).toBe(0);

      fs.appendFileSync(jsPath, '\n// drift\n', 'utf8');
      expect(runRegistryCli(['--input', schemaPath, '--cpp', cppPath, '--js', jsPath, '--namespace', 'Test::Reg', '--check'], silentIo)).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('P4-09: Utils/HardwareSync (SysExAssembler, TypedErrors, ReconnectBackoff, Echo TTL 300ms + 6-state FSM)', async () => {
    const err = new SysExError(ERROR_CODES.SYSEX_TIMEOUT, 'timeout', { ms: 300 });
    expect(err).toBeInstanceOf(Error);
    expect(err.category).toBe('sysex');
    expect(err.toJSON().code).toBe('SYSEX_TIMEOUT');
    expect(asTypedError(new Error('raw'), 'midi').category).toBe('midi');

    const frames = [];
    const malformed = [];
    let timedOut = 0;
    let timerCb = null;
    const asm = createSysExAssembler({
      timeoutMs: 250,
      maxMessageLength: 8,
      setTimer: (fn) => { timerCb = fn; return 1; },
      clearTimer: () => { timerCb = null; },
      onComplete: (b) => frames.push(b),
      onMalformed: (r) => malformed.push(r),
      onTimeout: () => { timedOut += 1; },
    });
    expect(asm.getState()).toBe('waiting');
    asm.feed([0xf0, 0x41]);
    expect(asm.getState()).toBe('collecting');
    asm.feed([0x10, 0xf7]);
    expect(asm.getState()).toBe('complete');
    expect(frames).toEqual([[0xf0, 0x41, 0x10, 0xf7]]);

    asm.reset();
    asm.feed(0xf7);
    expect(asm.getState()).toBe('malformed');
    expect(malformed).toContain('stray_eox');

    asm.reset();
    asm.feed([0xf0, 1, 2]);
    timerCb?.();
    expect(asm.getState()).toBe('timeout');
    expect(timedOut).toBe(1);

    // Backoff 5s -> 10s -> 20s capped <= 120s
    let nowMs = 0;
    let connected = false;
    const backoff = createReconnectBackoff({
      now: () => nowMs,
      isConnected: () => connected,
      attemptReconnect: async (attempt) => attempt >= 3,
    });
    expect(backoff.getNextDelayMs()).toBe(5000);
    await backoff.tick();
    expect(backoff.getNextDelayMs()).toBe(10000);
    nowMs += 4000;
    expect(await backoff.tick()).toBe(false); // elapsed < 10s
    nowMs += 6000;
    await backoff.tick();
    expect(backoff.getNextDelayMs()).toBe(20000);
    nowMs += 20000;
    expect(await backoff.tick()).toBe(true); // succeeded on 3rd -> reset
    expect(backoff.getNextDelayMs()).toBe(5000);

    // 6-state FSM + 300ms echo TTL
    let syncNow = 1000;
    const sync = createHardwareSyncStore({ echoTtlMs: 300, now: () => syncNow });
    expect(SYNC_CONNECTION_STATES).toHaveLength(6);
    expect(sync.getConnectionState()).toBe('disconnected');
    sync.setConnectionState('syncing', 'dump');
    expect(sync.getConnectionState()).toBe('syncing');

    sync.markLocalWrite('cutoff', 0.5);
    syncNow = 1200;
    expect(sync.shouldSuppressEcho('cutoff', 0.5)).toBe(true);
    expect(sync.shouldSuppressEcho('cutoff', 0.9)).toBe(false);
    syncNow = 1350;
    expect(sync.shouldSuppressEcho('cutoff', 0.5)).toBe(false);
  });

  it('P4-12: Scripts/webui (bare imports, verifyDistBundle, syncDirectory, verifyEmbeddedBinary)', () => {
    expect(findBareImports(`import { x } from './ok.js'; import k from '@abdsynths/midi-keyb';`)).toEqual(['@abdsynths/midi-keyb']);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-webui-'));
    try {
      const distDir = path.join(tmp, 'dist');
      expect(writeIfChanged(path.join(distDir, 'index.html'), '<html></html>')).toBe(true);
      expect(writeIfChanged(path.join(distDir, 'index.html'), '<html></html>')).toBe(false);
      writeIfChanged(path.join(distDir, 'assets', 'index.js'), 'import "./chunk.js";\n');
      expect(verifyDistBundle(distDir).ok).toBe(true);

      writeIfChanged(path.join(distDir, 'assets', 'bad.js'), 'import "@abdsynths/shared";\n');
      expect(verifyDistBundle(distDir).ok).toBe(false);

      const srcDir = path.join(tmp, 'bank-src');
      const dstDir = path.join(tmp, 'bank-dst');
      writeIfChanged(path.join(srcDir, 'a.json'), '{"id":1}');
      writeIfChanged(path.join(dstDir, 'stale.json'), 'old');
      const syncRes1 = syncDirectory(srcDir, dstDir);
      expect(syncRes1).toEqual({ copied: ['a.json'], unchanged: [], removed: ['stale.json'] });
      const syncRes2 = syncDirectory(srcDir, dstDir);
      expect(syncRes2).toEqual({ copied: [], unchanged: ['a.json'], removed: [] });

      const binPath = path.join(tmp, 'MockPlugin.exe');
      fs.writeFileSync(binPath, Buffer.from('MZ...assets/index.js...assets/index.css...EOF', 'utf8'));
      expect(verifyEmbeddedBinary(binPath, { forbiddenMarkers: ['src="js/keyboard.js"'] }).ok).toBe(true);

      const rawBinPath = path.join(tmp, 'RawPlugin.exe');
      fs.writeFileSync(rawBinPath, Buffer.from('MZ...assets/index.js...assets/index.css...src="js/keyboard.js"', 'utf8'));
      expect(verifyEmbeddedBinary(rawBinPath, { forbiddenMarkers: ['src="js/keyboard.js"'] }).ok).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
