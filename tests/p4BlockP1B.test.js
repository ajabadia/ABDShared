import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { computeDeltaDb, createCalibrationSession } from '../Components/index.js';
import { PATCH_NAME_DICTIONARIES, generateRandomPatchName } from '../Utils/index.js';
import { writeReportSafely } from '../Scripts/lib/safeWrite.mjs';
import { auditSource, scanDir } from '../Scripts/qa/security_scan.mjs';
import { createMulberry32, runRoundTripFuzz } from '../Scripts/qa/fuzz_roundtrip.mjs';

describe('P4 Block P1-B Promotions (P4-18 JS & P4-20 QA Tooling)', () => {
  it('P4-18: PatchNameDictionaries y CalibrationLab helpers', () => {
    expect(Object.keys(PATCH_NAME_DICTIONARIES)).toEqual(
      expect.arrayContaining(['bass', 'lead', 'pad', 'fx', 'keys', 'arp']),
    );
    const name1 = generateRandomPatchName({ category: 'bass', rng: () => 0 });
    const name2 = generateRandomPatchName({ category: 'pad', rng: () => 0.99 });
    expect(name1).toBe('Sub Bass');
    expect(name2.length).toBeGreaterThanOrEqual(4);

    expect(computeDeltaDb(1.0, 0.5)).toBeCloseTo(-6.0206, 3);
    const sess = createCalibrationSession({ targetName: 'MS2000', parameters: ['vcf_cutoff'] });
    sess.recordPoint({ paramId: 'vcf_cutoff', expectedValue: 1000, measuredValue: 1000.01, refLinear: 1.0, testLinear: 0.98 });
    expect(sess.evaluateTolerance({ maxAbsError: 0.05, maxDbError: 0.5 }).ok).toBe(true);

    sess.recordPoint({ paramId: 'vcf_cutoff', expectedValue: 1000, measuredValue: 1100, refLinear: 1.0, testLinear: 0.25 });
    const evalFail = sess.evaluateTolerance({ maxAbsError: 0.05, maxDbError: 0.5 });
    expect(evalFail.ok).toBe(false);
    expect(evalFail.failedCount).toBe(1);
    sess.reset();
    expect(sess.getSummary().recordedPoints).toBe(0);
  });

  it('P4-20: safeWrite.mjs protege ficheros ajenos salvo mismo tool o force=true', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-safewrite-'));
    try {
      const reportPath = path.join(tmp, 'out.json');
      const r1 = writeReportSafely(reportPath, JSON.stringify({ tool: 'abd_qa', ok: true }), { tool: 'abd_qa' });
      expect(r1.written).toBe(true);

      // Same tool -> allowed to overwrite
      const r2 = writeReportSafely(reportPath, JSON.stringify({ tool: 'abd_qa', ok: false }), { tool: 'abd_qa' });
      expect(r2.written).toBe(true);

      // Foreign file -> refused without force
      const foreignPath = path.join(tmp, 'manual.json');
      fs.writeFileSync(foreignPath, '{"notes":"handcrafted"}', 'utf8');
      const r3 = writeReportSafely(foreignPath, '{"tool":"abd_qa"}', { tool: 'abd_qa' });
      expect(r3.written).toBe(false);
      expect(fs.readFileSync(foreignPath, 'utf8')).toContain('handcrafted');

      // Foreign file with force -> allowed
      const r4 = writeReportSafely(foreignPath, '{"tool":"abd_qa"}', { tool: 'abd_qa', force: true });
      expect(r4.written).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('P4-20: security_scan.mjs detecta XSS en innerHTML sin escapar e ignora sinks seguros', () => {
    const dirty = [
      'el.innerHTML = `<span>${patch.name}</span>`;',
      'el.innerHTML = `<span>${escapeHtml(patch.name)}</span>`;',
      'el.textContent = patch.name;',
    ].join('\n');
    const hits = auditSource(dirty);
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(1);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-sec-'));
    try {
      fs.writeFileSync(path.join(tmp, 'bad.js'), dirty, 'utf8');
      fs.writeFileSync(path.join(tmp, 'clean.js'), 'node.textContent = userInput;\n', 'utf8');
      const scanFindings = scanDir(tmp);
      expect(scanFindings).toHaveLength(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('P4-20: fuzz_roundtrip.mjs PRNG determinista y deteccion de corrupcion', () => {
    const r1 = createMulberry32(42);
    const r2 = createMulberry32(42);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);

    const okRun = runRoundTripFuzz({
      iterations: 200,
      seed: 99,
      generate: (rng) => ({ cutoff: Math.round(rng() * 127), mode: Math.floor(rng() * 4) }),
      encode: (obj) => new Uint8Array([obj.cutoff & 0x7f, obj.mode & 0x03]),
      decode: (buf) => ({ cutoff: buf[0], mode: buf[1] }),
    });
    expect(okRun).toMatchObject({ ok: true, iterations: 200, failures: [] });

    const failRun = runRoundTripFuzz({
      iterations: 50,
      seed: 99,
      generate: (rng) => ({ cutoff: 100 + Math.floor(rng() * 27) }),
      encode: (obj) => new Uint8Array([obj.cutoff & 0x3f]), // drops bit 6!
      decode: (buf) => ({ cutoff: buf[0] }),
    });
    expect(failRun.ok).toBe(false);
    expect(failRun.failures.length).toBeGreaterThan(0);
  });
});
