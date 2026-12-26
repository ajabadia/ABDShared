import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { evaluateRepoRules, stripCommentsForCode } from '../Scripts/audit/audit_rules.mjs';
import { runSuiteAudit } from '../Scripts/audit/suite_audit.mjs';
import { runSynthCertify } from '../Scripts/audit/synth_certify.mjs';
import { runSynthDoctor } from '../Scripts/audit/synth_doctor.mjs';
import { allocateProductIds, runSynthNew } from '../Scripts/factory/synth_new.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..');

describe('Fase F5 Factory Generator & Deterministic Rule Auditor', () => {
  it('evaluateRepoRules detects RT-001, SEC-001, ARCH-001 (comment-stripped), ARCH-002, PATH-001, UI-001 and line numbers', () => {
    const repo = { repo: 'MockSynth', requiresManifest: true, hasManifest: false };
    const files = [
      { path: 'CMakeLists.txt', content: 'juce_add_plugin(MockSynth)' },
      { path: 'dry/CMakeLists.txt', content: '# Arquitectura CLAP C++20 (0 % JUCE)\nfind_package(JUCE REQUIRED)' },
      { path: 'wasm/CMakeLists.txt', content: 'target_include_directories(m PRIVATE juce_shim)' },
      { path: 'Source/Legacy.cpp', content: '#include <JuceHeader.h>\njuce::AudioBuffer<float> buf;' },
      { path: 'Source/Clean.cpp', content: '// Port de juce::Reverb — pure C++20 CLAP\n/* juce::String */\nint ok = 1;' },
      { path: 'Source/State/parameters_schema.json', content: '{}' },
      { path: 'Source/Plugin/MockAudio.cpp', content: 'bool renderBlock(){ std::lock_guard<std::mutex> lk(m); return true; }' },
      { path: 'WebUI/src/bad.js', content: 'eval("1+1");' },
      { path: 'WebUI/src/styles/app.css', content: 'body { color: #ff0000; }' },
      { path: 'WebUI/src/ok_arrows.js', content: 'export const copy = "© 2026 ABDSynths ◀ ▶ ↔";' },
      { path: 'WebUI/src/bad_emoji.js', content: 'export const icon = "📁";' },
      { path: 'Extra.abdbank', content: '' },
    ];
    const all = evaluateRepoRules(repo, files);
    const ids = all.map((f) => f.ruleId);
    expect(ids).toEqual(expect.arrayContaining(['MAN-001', 'ARCH-001', 'ARCH-002', 'RT-001', 'SEC-001', 'UI-001', 'UI-002', 'PATH-001']));
    expect(all.filter((f) => f.ruleId === 'UI-002').map((f) => f.file)).toEqual(['WebUI/src/bad_emoji.js']);
    const archHits = all.filter((f) => f.ruleId === 'ARCH-001').map((f) => f.file).sort();
    expect(archHits).toEqual(['CMakeLists.txt', 'Source/Legacy.cpp', 'dry/CMakeLists.txt', 'wasm/CMakeLists.txt']);
    expect(stripCommentsForCode('Source/Clean.cpp', '// juce::Reverb\nint x = 1;')).not.toContain('juce::');
    const dangerOnly = evaluateRepoRules(repo, files, { minSeverity: 'danger' });
    expect(dangerOnly.map((f) => f.ruleId).sort()).toEqual(['RT-001', 'SEC-001']);
    const dspOnly = evaluateRepoRules(repo, files, { domain: 'dsp' });
    expect(dspOnly.every((f) => f.domain === 'dsp')).toBe(true);
  });

  it('suite:audit supports markdown output and synth:certify passes on ABDRD50', () => {
    const mdLogs = [];
    expect(runSuiteAudit(['--scope', 'repo:abdrd50', '--format', 'markdown'], { log: (m) => mdLogs.push(m), error: (m) => mdLogs.push(m) })).toBe(0);
    expect(mdLogs[0]).toContain('# Informe suite:audit');
    const certLogs = [];
    expect(runSynthCertify(['--repo', 'abdrd50'], { log: (m) => certLogs.push(m), error: (m) => certLogs.push(m) })).toBe(0);
    expect(certLogs.join('\n')).toContain('Zero-JUCE=OK');
  });

  it('suite:audit passes with 0 medium+ findings on ABDRD50 and 0 dsp/webui findings (0 JUCE) on ABDRJV880', () => {
    const d50Logs = [];
    expect(runSuiteAudit(['--scope', 'repo:abdrd50', '--fail-on', 'medium'], { log: (m) => d50Logs.push(m), error: (m) => d50Logs.push(m) })).toBe(0);
    expect(d50Logs[0]).toContain('Hallazgos: 0');
    for (const domain of ['dsp', 'webui', 'contracts']) {
      const jvLogs = [];
      expect(runSuiteAudit(['--scope', 'repo:abdrjv880', '--domain', domain, '--fail-on', 'medium'], { log: (m) => jvLogs.push(m), error: (m) => jvLogs.push(m) })).toBe(0);
      expect(jvLogs[0]).toContain('Hallazgos: 0');
    }
  });

  it('synth:doctor reports all 21 products with manifest=OK', () => {
    const logs = [];
    const code = runSynthDoctor(['--all'], { log: (m) => logs.push(m), error: (m) => logs.push(m) });
    expect(code).toBe(0);
    const okLines = logs.filter((l) => l.includes('manifest=OK'));
    expect(okLines.length).toBe(21);
  });

  it('synth:new allocates collision-free TUID, AU subtype and devPort in --dry-run', () => {
    const alloc = allocateProductIds({ products: [{ vst3Tuid: '414244534B31535953594E5400000001', auSubtype: 'K1SY', devPort: 5370 }] }, 'abdk1');
    expect(alloc.vst3Tuid).toMatch(/^[0-9A-F]{32}$/);
    expect(alloc.auSubtype).toHaveLength(4);
    expect(alloc.devPort).toBeGreaterThanOrEqual(5371);
    const logs = [];
    expect(runSynthNew(['--id', 'abdk1test', '--repo', 'ABDK1Test', '--dry-run'], { log: (m) => logs.push(m), error: (m) => logs.push(m) })).toBe(0);
    expect(logs[0]).toContain('DRY-RUN OK');
  });
});
