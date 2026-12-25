/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeStableClapId, validateAndProcess } from '../Scripts/registry/registry_core.mjs';
import { generateCppHeader } from '../Scripts/registry/registry_cpp_emit.mjs';
import { computeFilesSha256, runWasmFreshness } from '../Scripts/audit/wasm_freshness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Tier-1 State Envelope v2, Registry clapId & WASM Freshness', () => {
  it('generates deterministic 31-bit clapId and emits kStableClapIds + resolveAliasIndex', () => {
    const idA = computeStableClapId('tvf.cutoff');
    const idB = computeStableClapId('tvf.cutoff');
    const idC = computeStableClapId('tvf.resonance');
    expect(idA).toBe(idB);
    expect(idA).not.toBe(idC);
    expect(idA).toBeGreaterThan(0);
    expect(idA).toBeLessThanOrEqual(0x7fffffff);

    const { processed, errors } = validateAndProcess([
      { id: 'cutoff', name: 'Cutoff', type: 'continuous', min: 20, max: 20000, default: 1000, aliases: ['old_cutoff'], legacyDefault: 1200 },
      { id: 'drive', name: 'Drive', type: 'continuous', min: 0, max: 1, default: 0.2, clapId: 4242 },
    ]);
    expect(errors).toEqual([]);
    expect(processed[1].clapId).toBe(4242);
    expect(processed[0].aliases).toEqual(['old_cutoff']);
    expect(processed[0].legacyDefault).toBe(1200);

    const cpp = generateCppHeader({ synth: 'TEST' }, processed);
    expect(cpp).toContain('kStableClapIds');
    expect(cpp).toContain('4242u');
    expect(cpp).toContain('resolveAliasIndex');
    expect(cpp).toContain('"old_cutoff"');
  });

  it('detects duplicate explicit clapIds cleanly', () => {
    const { errors } = validateAndProcess([
      { id: 'a', name: 'A', type: 'continuous', min: 0, max: 1, default: 0, clapId: 99 },
      { id: 'b', name: 'B', type: 'continuous', min: 0, max: 1, default: 0, clapId: 99 },
    ]);
    expect(errors.some((e) => e.includes('clapId 99 duplicated'))).toBe(true);
  });

  it('computeFilesSha256 detects C++ source edits for WASM freshness', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-wasm-fresh-'));
    try {
      const f = path.join(tmp, 'dsp.cpp');
      fs.writeFileSync(f, 'float tick() { return 1.0f; }\n', 'utf8');
      const h1 = computeFilesSha256([f], tmp);
      fs.writeFileSync(f, 'float tick() { return 2.0f; }\n', 'utf8');
      const h2 = computeFilesSha256([f], tmp);
      expect(h1).not.toBe(h2);
      expect(runWasmFreshness(['--repo', path.resolve(ROOT, '..', 'ABDRD50'), '--check'], { log: () => {}, error: () => {} })).toBe(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
