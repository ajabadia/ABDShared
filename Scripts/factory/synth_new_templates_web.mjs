/**
 * @file synth_new_templates_web.mjs
 * @brief Plantillas de Contrato SSOT, Manifiesto, WebUI y Certificación para abd-tools synth:new.
 */

export function renderParamSpecJson(ctx) {
  const mk = (id, name, group, min, max, def, role) => ({
    id, name, group, scope: 'global', type: 'continuous',
    min, max, default: def, hostMin: min, hostMax: max, hostDefault: def, semanticRole: role,
  });
  return JSON.stringify({
    $schema: './parameter_dictionary.schema.json', schemaVersion: '2.0.0', id: ctx.contractId,
    synth: ctx.title, version: '0.1.0', displayName: `${ctx.title} Parameter Spec`,
    topology: 'monotimbral', totalParameters: 8, engineId: ctx.engineTypeId,
    parameters: [
      mk('level', 'Master Level', 'Master', 0, 1.5, 0.85, 'MasterVolume'),
      mk('pan', 'Master Pan', 'Master', -1, 1, 0, 'MasterPan'),
      mk('oscMix', 'Osc Saw/Square Mix', 'Oscillator', 0, 1, 0.35, 'OscMix'),
      mk('cutoffHz', 'Filter Cutoff', 'Filter', 40, 18000, 2400, 'FilterCutoff'),
      mk('resonance', 'Filter Resonance', 'Filter', 0, 0.95, 0.25, 'FilterResonance'),
      mk('envAttackMs', 'Env Attack', 'Envelope', 1, 2000, 12, 'AmpAttack'),
      mk('envDecayMs', 'Env Decay', 'Envelope', 10, 4000, 260, 'AmpDecay'),
      mk('envReleaseMs', 'Env Release', 'Envelope', 10, 6000, 320, 'AmpRelease'),
    ],
  }, null, 2);
}

export function renderManifestJson(ctx) {
  return JSON.stringify({
    $schema: '../ABDShared/Contracts/synth_manifest.schema.json',
    schemaVersion: '1.0.0',
    productId: ctx.productId,
    archetype: 'dedicated_synth',
    brand: { title: ctx.title, subtitle: ctx.subtitle },
    theme: { defaultFamily: ctx.themeFamily, defaultPolarity: 'dark', chassisMaterial: 'anodized-dark', cheekStyle: 'none' },
    engine: {
      typeId: ctx.engineTypeId,
      contractId: ctx.contractId,
      parameterSpecId: ctx.parameterSpecId,
      modulationMatrixId: null,
      panelExport: ctx.panelExport || 'createSynthPanel',
      surfaceMode: 'unitkit_blocks',
    },
    banks: { mode: 'presets', abdModelFolder: ctx.repoName, scopeModels: [ctx.productId], graduatesFromBaseRompler: false },
    fxRack: [],
    tools: { arpeggiator: true, chordModal: false, mpcPads: true, pianoRoll: true, controlSequencer: false, midiLearn: true, performanceDeck: false, liveSysExInspector: false },
    custom: { cppHooks: null, webEntry: null },
  }, null, 2);
}

export function renderWebAndConfigFiles(ctx) {
  const pkg = JSON.stringify({
    name: ctx.productId,
    version: '0.1.0',
    private: true,
    type: 'module',
    scripts: { dev: 'vite', build: 'vite build', test: 'vitest run' },
    dependencies: {
      '@abdsynths/bank-manager-workspace': 'workspace:*',
      '@abdsynths/midi-keyb': 'workspace:*',
      '@abdsynths/shared': 'workspace:*',
    },
    devDependencies: { jsdom: '^24.1.3', vite: '^5.4.0', vitest: '^1.6.1' },
  }, null, 2);

  const viteCfg = `import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { createSynthViteConfig } from '../ABDShared/Components/StandaloneHost/createSynthViteConfig.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig(createSynthViteConfig({ synthRoot: __dirname, devPort: ${ctx.devPort} }));
`;
  const vitestCfg = `import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { createSynthVitestConfig } from '../ABDShared/Components/StandaloneHost/createSynthVitestConfig.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig(createSynthVitestConfig({ synthRoot: __dirname }));
`;
  const buildBat = `@echo off
setlocal
cd /d "%~dp0"
set "NO_PAUSE=0"
if /I "%~1"=="nopause" set "NO_PAUSE=1"
node "..\\ABDShared\\Scripts\\abd-tools.mjs" synth:build --repo "%~dp0"
set "ERR=%ERRORLEVEL%"
if "%NO_PAUSE%"=="0" pause
exit /b %ERR%
`;
  const gitignore = `node_modules/\nWebUI/dist/\nbuild*/\nwasm/build_wasm/\n`;
  const indexHtml = `<!doctype html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${ctx.title}</title></head><body><div id="abd-boot-splash"></div><div id="app"></div><script type="module" src="/src/main.js"></script></body></html>\n`;

  const bridgeProtocol = JSON.stringify({
    schema: 'abd.bridgeProtocol.v1',
    protocolVersion: '1.0.0',
    rpcMethods: [
      'allNotesOff', 'bootstrapWorkspace', 'getBankStatus', 'getEngineStateJson', 'getFactoryPresets',
      'getParamByKey', 'getParamGroups', 'getStateJson', 'getSynthState', 'getTelemetryJson',
      'handleRawMidi', 'loadFactoryPreset', 'mountBankFromFile', 'noteOff', 'noteOn',
      'setDiagnosticProbe', 'setEngineParamByKey', 'setEngineStateJson', 'setParamByKey', 'setStateJson',
    ],
  }, null, 2);

  const css = `.${ctx.productId}-panel{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;padding:12px}\n`;
  const i18nJs = `let cur = 'es';
const DICT = {
  es: { 'navbar.compare': 'Comparar', 'navbar.initPatch': 'Init', 'navbar.bankManager': 'Bancos', 'navbar.panic': 'Panic', 'navbar.randomize': 'Aleatorio', 'navbar.aboutTitle': '${ctx.title}', 'navbar.aboutSubtitle': '${ctx.subtitle}', 'lcd.prev': 'Anterior', 'lcd.next': 'Siguiente', 'lcd.init': 'INIT', 'lcd.fx': 'FX', 'lcd.bank': 'BANK', 'lcd.panic': 'PANIC', 'lcd.rnd': 'RND', 'modals.close': 'Cerrar', 'modals.probeTitle': 'Sonda', 'modals.probeEnable': 'Activar tono' },
  en: { 'navbar.compare': 'Compare', 'navbar.initPatch': 'Init', 'navbar.bankManager': 'Banks', 'navbar.panic': 'Panic', 'navbar.randomize': 'Random', 'navbar.aboutTitle': '${ctx.title}', 'navbar.aboutSubtitle': '${ctx.subtitle}', 'lcd.prev': 'Prev', 'lcd.next': 'Next', 'lcd.init': 'INIT', 'lcd.fx': 'FX', 'lcd.bank': 'BANK', 'lcd.panic': 'PANIC', 'lcd.rnd': 'RND', 'modals.close': 'Close', 'modals.probeTitle': 'Probe', 'modals.probeEnable': 'Enable tone' },
};
export const getLocale = () => cur;
export const initI18n = (loc) => { cur = loc === 'en' ? 'en' : 'es'; return cur; };
export const t = (k) => DICT[cur]?.[k] || k;
`;
  const bridgeJs = `import { createUniversalSynthBridge } from '@abdsynths/shared/standalone-host';
import { PARAMETERS_SPEC } from '../contracts/registry.gen.js';
export function createSynthBridge() {
  const defaultState = Object.fromEntries(PARAMETERS_SPEC.parameters.map((p) => [p.id, p.default]));
  const paramIndexMap = Object.fromEntries(PARAMETERS_SPEC.parameters.map((p, i) => [p.id, i]));
  return createUniversalSynthBridge({
    descriptor: { typeId: '${ctx.engineTypeId}', displayName: '${ctx.title}', supportsDrumMode: false },
    defaultState, paramIndexMap,
    factoryPresets: ['Init Saw', 'Warm Pad', 'Bright Lead', 'Soft Bass', 'Pluck Synth', 'Hollow Square', 'Ambient Wash', 'Sub Bass'],
    wasmUrls: ['/wasm/${ctx.productId}_dsp.wasm'],
  });
}
`;
  const darkSheet = ['neuron', 's760'].includes(ctx.themeFamily) ? `${ctx.themeFamily}-dark.css` : `${ctx.themeFamily}.css`;
  const lightSheet = `${ctx.themeFamily}-light.css`;
  const panelJs = [
    "import { Knob } from '@abdsynths/shared/components/Controls/Knob.js';",
    "import { PARAMETERS_SPEC } from '../contracts/registry.gen.js';",
    'export function createSynthPanel(rootEl, bridge) {',
    `  const el = document.createElement('section'); el.className = '${ctx.productId}-panel abd-kit-surface--framed';`,
    '  const knobs = PARAMETERS_SPEC.parameters.map((p) => {',
    "    const cell = document.createElement('div'); cell.className = 'abd-kit-cell'; el.appendChild(cell);",
    '    const span = Math.max(1e-6, p.max - p.min);',
    '    const knob = new Knob(cell, { size: 56, label: p.name, value: (p.default - p.min) / span, format: (n) => (p.min + n * span).toFixed(p.max >= 100 ? 0 : 2), onChange: (n) => bridge?.setParam?.(p.id, p.min + n * span), onDragStart: () => bridge?.beginGesture?.(p.id), onDragEnd: () => bridge?.endGesture?.(p.id) });',
    '    return { p, span, knob };',
    '  });',
    '  rootEl.appendChild(el);',
    '  const syncFromBridge = () => { const st = bridge?.getState?.() || {}; for (const k of knobs) if (Number.isFinite(st[k.p.id])) k.knob.setValue((st[k.p.id] - k.p.min) / k.span, false); };',
    '  return { el, syncFromBridge, setLocale: () => {}, destroy: () => { knobs.forEach((k) => k.knob.destroy?.()); el.remove(); } };',
    '}',
  ].join('\n');
  const mainJs = `import '@abdsynths/midi-keyb/keyboard.css';
import { createKeyboard } from '@abdsynths/midi-keyb';
import '@abdsynths/shared/styles/core';
import '@abdsynths/shared/themes/${darkSheet}';
import '@abdsynths/shared/themes/${lightSheet}';
import './styles/${ctx.productId}-standalone.css';
import { mountStandaloneSynthApp } from '@abdsynths/shared/standalone-host';
import manifest from '../../synth.manifest.json';
import { PARAMETERS_SPEC } from './contracts/registry.gen.js';
import { createSynthBridge } from './bridge/${ctx.productId}Bridge.js';
${ctx.mode === 'shared-engine' && ctx.panelExport && ctx.panelExport !== 'createSynthPanel'
    ? `import { ${ctx.panelExport} as createSynthPanel } from '@abdsynths/shared/components/synth-engines';`
    : `import { createSynthPanel } from './panel/createSynthPanel.js';`}
import * as i18n from './i18n/index.js';
export function mountStandaloneApp(rootEl, options = {}) {
  return mountStandaloneSynthApp(rootEl, {
    manifest, createBridge: createSynthBridge, createPanel: createSynthPanel,
    parameters: PARAMETERS_SPEC.parameters, i18n, maxVoices: 8,
    keyboardSpecs: { createKeyboardFn: (o) => createKeyboard(o) },
    randomizeParams: [{ key: 'cutoffHz', min: 120, max: 14000, step: 1 }],
    options,
  });
}
if (typeof document !== 'undefined' && document.getElementById('app')) void mountStandaloneApp(document.getElementById('app'));
`;
  const protoTest = `import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const protocol = JSON.parse(fs.readFileSync(path.join(ROOT, 'WebUI', 'contracts', 'bridge-protocol.json'), 'utf8'));
const rpcCpp = fs.readFileSync(path.resolve(ROOT, '..', 'ABDShared', 'Code', 'PluginWrapper', 'StandaloneSynthRpc.h'), 'utf8');
const implemented = new Set([...rpcCpp.matchAll(/method == "([A-Za-z]+)"/g)].map((m) => m[1]));
describe('bridge-protocol.json contract', () => {
  it('dispatches all declared RPC methods', () => {
    expect(protocol.rpcMethods.filter((m) => !implemented.has(m))).toEqual([]);
    expect(rpcCpp).toContain('unknown_method');
  });
});
`;
  const compTest = `import path from 'node:path';
import { runStandaloneSynthCertification } from '@abdsynths/shared/standalone-host/certification';
import manifest from '../synth.manifest.json';
import { createSynthBridge } from '../WebUI/src/bridge/${ctx.productId}Bridge.js';
import { mountStandaloneApp } from '../WebUI/src/main.js';
runStandaloneSynthCertification({
  synthRoot: path.resolve(import.meta.dirname, '..'),
  manifest, createBridge: createSynthBridge, mountApp: mountStandaloneApp,
  sampleParamKey: 'cutoffHz', sampleParamValue: 3200, expectedMinParams: 8, allowEphemeral: ${ctx.ephemeral},
});
`;
  return { pkg, viteCfg, vitestCfg, buildBat, gitignore, indexHtml, bridgeProtocol, css, i18nJs, bridgeJs, panelJs, mainJs, protoTest, compTest };
}
