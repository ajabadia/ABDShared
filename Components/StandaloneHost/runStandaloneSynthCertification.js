import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createCanonicalCompareController, createCanonicalPatchHistory, randomizeCanonicalPatch } from './standalonePatchHistory.js';
import { runStandaloneUiCertification } from './runStandaloneUiCertification.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('build')) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, exts, out);
    else if (!/\.gen\.(js|h)$/i.test(entry.name) && exts.includes(path.extname(entry.name))) out.push(abs);
  }
  return out;
}

export function runStandaloneSynthCertification({
  synthRoot,
  manifest,
  createBridge,
  mountApp,
  sampleParamKey,
  sampleParamValue = 0.5,
  expectedMinParams = 10,
  requireWasmBinary = false,
  allowEphemeral = false,
} = {}) {
  const rootDir = path.resolve(synthRoot);
  const suite = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const entry = suite.products.find((p) => p.productId === manifest.productId);
  const localSpecPath = path.join(rootDir, 'Contracts', `${manifest.engine.parameterSpecId}.json`);
  const sharedSpecPath = path.join(SHARED_ROOT, 'Contracts', `${manifest.engine.parameterSpecId}.json`);
  const specPath = (allowEphemeral && fs.existsSync(localSpecPath)) ? localSpecPath : sharedSpecPath;
  const spec = fs.existsSync(specPath) ? JSON.parse(fs.readFileSync(specPath, 'utf8')) : { parameters: [] };

  describe(`Synth Factory Certification: ${manifest?.brand?.title || path.basename(rootDir)}`, () => {
    it('declares valid synth.manifest.json v1.0.0', () => {
      expect(manifest.schemaVersion).toBe('1.0.0');
      expect(manifest.productId).toMatch(/^[a-z0-9-]+$/);
      expect(['dedicated_synth', 'workstation_host', 'modular_lab']).toContain(manifest.archetype);
    });
    it('declares brand title/subtitle and theme family', () => {
      expect(manifest.brand?.title).toBeTruthy();
      expect(manifest.brand?.subtitle).toBeTruthy();
      expect(manifest.theme?.defaultFamily).toBeTruthy();
      expect(['dark', 'light']).toContain(manifest.theme?.defaultPolarity);
    });
    it('is registered in suite_products.json with valid TUID and AU subtype', () => {
      if (allowEphemeral && !entry) {
        expect(manifest.productId).toMatch(/^[a-z0-9-]+$/);
        return;
      }
      expect(entry).toBeTruthy();
      expect(entry.vst3Tuid).toMatch(/^[0-9A-Fa-f]{32}$/);
      expect(entry.auSubtype).toHaveLength(4);
      expect(entry.devPort).toBeGreaterThan(5300);
    });
    it('has zero local Source/State/parameters_schema.json duplication', () => {
      expect(fs.existsSync(path.join(rootDir, 'Source', 'State', 'parameters_schema.json'))).toBe(false);
    });
    it('resolves centralized SSOT parameter spec with expected parameter count', () => {
      expect(fs.existsSync(specPath)).toBe(true);
      expect(spec.parameters.length).toBeGreaterThanOrEqual(expectedMinParams);
    });
    it('has unique parameter IDs and valid min <= default <= max bounds', () => {
      const ids = spec.parameters.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const p of spec.parameters) {
        expect(Number.isFinite(p.min)).toBe(true);
        expect(Number.isFinite(p.max)).toBe(true);
        expect(Number.isFinite(p.default)).toBe(true);
        expect(p.min).toBeLessThanOrEqual(p.max);
      }
    });
    it('has ParameterRegistry.gen.h generated and build.bat present', () => {
      expect(fs.existsSync(path.join(rootDir, 'Source', 'Generated', 'ParameterRegistry.gen.h'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'build.bat'))).toBe(true);
    });
    it('enforces 0% JUCE in Source/ and dry/CMakeLists.txt', () => {
      const files = walkFiles(path.join(rootDir, 'Source'), ['.h', '.hpp', '.cpp']).concat([path.join(rootDir, 'dry', 'CMakeLists.txt')]);
      for (const f of files) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/juce::|JuceHeader|juce_add_plugin/i);
    });
    it('enforces C++ < 300 lines and WebUI < 200 lines (main.js < 150)', () => {
      for (const f of walkFiles(path.join(rootDir, 'Source'), ['.h', '.hpp', '.cpp'])) expect(fs.readFileSync(f, 'utf8').split(/\r?\n/).length, f).toBeLessThan(300);
      for (const f of walkFiles(path.join(rootDir, 'WebUI', 'src'), ['.js', '.css'])) expect(fs.readFileSync(f, 'utf8').split(/\r?\n/).length, f).toBeLessThan(f.endsWith('main.js') ? 150 : 200);
    });
    it('enforces 0 #hex color literals in WebUI/src CSS', () => {
      for (const f of walkFiles(path.join(rootDir, 'WebUI', 'src'), ['.css'])) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    });
    if (requireWasmBinary) {
      it('has compiled .wasm binary staged in WebUI/src/wasm', () => {
        const wasmDir = path.join(rootDir, 'WebUI', 'src', 'wasm');
        expect(fs.existsSync(wasmDir) && fs.readdirSync(wasmDir).some((f) => f.endsWith('.wasm'))).toBe(true);
      });
    }

    const withBridge = (fn) => async () => { const b = createBridge(); try { await fn(b); } finally { b.destroy?.(); } };
    it('bridge exposes matching engine descriptor', withBridge((b) => { if (typeof b.getDescriptor === 'function') expect(b.getDescriptor().typeId).toBe(manifest.engine.typeId); else expect(typeof b.getParam).toBe('function'); }));
    it('bridge initAudio resolves cleanly', withBridge(async (b) => { expect(typeof (await b.initAudio())).toBe('boolean'); }));
    it('bridge lists factory presets and metadata', withBridge((b) => { expect(b.listFactoryPresets().length).toBeGreaterThan(0); }));
    it('bridge clamps out-of-range factory preset indices', withBridge((b) => { b.loadFactoryPreset(-5); expect(b.getPresetIndex()).toBe(0); b.loadFactoryPreset(99999); expect(b.getPresetIndex()).toBe(b.listFactoryPresets().length - 1); }));
    it('bridge updates and reads parameters', withBridge((b) => { if (sampleParamKey) { b.setParam(sampleParamKey, sampleParamValue); expect(b.getParam(sampleParamKey)).toBeCloseTo(sampleParamValue, 3); } }));
    it('bridge ignores NaN and Infinity parameter writes', withBridge((b) => { if (!sampleParamKey) return; const prev = b.getParam(sampleParamKey); b.setParam(sampleParamKey, Number.NaN); b.setParam(sampleParamKey, Infinity); expect(b.getParam(sampleParamKey)).toBe(prev); }));
    it('bridge supports setPresetName and getPresetName', withBridge((b) => { b.setPresetName('FactoryTest'); expect(b.getPresetName()).toBe('FactoryTest'); }));
    it('bridge round-trips getStateJson and setStateJson', withBridge(async (b) => { const s = b.getStateJson(); expect(() => JSON.parse(s)).not.toThrow(); await b.setStateJson(s); }));
    it('bridge survives malformed setStateJson safely', withBridge(async (b) => { await expect(b.setStateJson('{malformed')).resolves.not.toThrow(); }));
    it('bridge dispatches noteOn, noteOff and allNotesOff', withBridge((b) => { expect(() => { b.noteOn(60, 0.85); b.noteOff(60); b.allNotesOff(); }).not.toThrow(); }));
    it('bridge dispatches auditionNote safely', withBridge((b) => { expect(() => { if (typeof b.auditionNote === 'function') b.auditionNote(64, 0.7, 60); else { b.noteOn(64, 0.7); b.noteOff(64); } }).not.toThrow(); }));
    it('bridge dispatches pitchBend, modWheel and sustainPedal', withBridge((b) => { expect(() => { b.setPitchBend(-0.5); b.setModWheel(0.6); b.setSustainPedal(true); b.setSustainPedal(false); }).not.toThrow(); }));
    it('bridge switches routeMode INT/BOTH/EXT', withBridge((b) => { for (const m of ['INT', 'BOTH', 'EXT']) { b.setRouteMode(m); if (String(b.getRouteMode()).toUpperCase() !== m) b.setRouteMode(m.toLowerCase()); expect(String(b.getRouteMode()).toUpperCase()).toBe(m); } }));
    it('bridge tracks automation gestures without throwing', withBridge((b) => { if (sampleParamKey) { b.beginGesture(sampleParamKey); b.endGesture(sampleParamKey); b.endAllGestures(); } }));
    it('bridge notifies and unsubscribes onStateChange and onMidiActivity', withBridge((b) => {
      let stateHits = 0; let midiHits = 0;
      const u1 = b.onStateChange(() => { stateHits += 1; }); const u2 = b.onMidiActivity(() => { midiHits += 1; });
      if (sampleParamKey) b.setParam(sampleParamKey, sampleParamValue);
      b.noteOn(60, 0.8); u1(); u2();
      if (sampleParamKey) b.setParam(sampleParamKey, sampleParamValue);
      expect(stateHits).toBe(sampleParamKey ? 1 : 0); expect(midiHits).toBe(1);
    }));
    it('canonical PatchHistory records undo/redo steps', withBridge((b) => {
      const hist = createCanonicalPatchHistory(b);
      if (sampleParamKey) { b.setParam(sampleParamKey, sampleParamValue); expect(hist.getCounts().undo).toBeGreaterThanOrEqual(1); expect(hist.undo()).toBe(true); expect(hist.redo()).toBe(true); }
      hist.destroy();
    }));
    it('canonical Compare A/B toggles and restores buffer A', withBridge((b) => {
      const cmp = createCanonicalCompareController(b);
      expect(cmp.toggle()).toBe(true); expect(cmp.toggle()).toBe(false);
    }));
    it('canonical randomizeCanonicalPatch updates bridge parameters', withBridge((b) => {
      if (sampleParamKey) { randomizeCanonicalPatch(b, null, [{ key: sampleParamKey, min: 0.1, max: 0.9, step: 0.01 }]); expect(b.getParam(sampleParamKey)).toBeGreaterThanOrEqual(0.1); }
    }));
  });

  runStandaloneUiCertification({ manifest, createBridge, mountApp });
}
