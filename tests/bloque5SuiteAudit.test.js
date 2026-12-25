// @vitest-environment jsdom
/**
 * ABDShared — tests/bloque5SuiteAudit.test.js (T5.7)
 * Gate de cierre del Bloque 5: limites < 200L, 0 #hex/rgb en CSS unificados,
 * paridad Claro/Oscuro en las 20 familias y smoke test E2E.
 */
import { describe, expect, it, afterEach } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './setup.js';
import { THEME_FAMILIES, listThemeIds } from '../Components/Theme/themeCatalog.js';
import { mountEnginePanel } from '../Components/SynthEngines/index.js';
import { mountUniversalLcd } from '../Components/LcdDisplay/index.js';
import { createModalDialog } from '../Components/WebFrame/ModalDialog.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function collectJsFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsFiles(abs));
    else if (entry.name.endsWith('.js') && !entry.name.endsWith('.test.js')) out.push(abs);
  }
  return out;
}

const BLOQUE5_6_CSS = [
  'unit-kit.css', 'unit-kit-controls.css', 'unit-kit-tooltip.css', 'unit-kit-v3.css', 'modal-dialog.css',
  'mod-matrix.css', 'abyssmind-panel.css', 'chord-modal.css', 'control-sequencer-modal.css',
  'groove-arpeggiator-modal.css', 'groove-shuffle.css', 'mpc-pad-modal.css',
  'piano-roll.css', 'global-lfo-modal.css', 'fx-faceplates.css',
  'about-dialog.css', 'compact-stereo-vu.css', 'synth-engine-panel.css',
];

describe('T5.7 — Auditoria final de cierre del Bloque 5', () => {
  const createdNodes = [];
  afterEach(() => {
    for (const n of createdNodes.splice(0)) n?.remove?.();
    document.body.innerHTML = '';
  });

  it('mantiene todos los modulos JS de UnitKit, LcdDisplay, ModMatrix, WebFrame y AbyssMind < 200 lineas', () => {
    const dirs = [
      'Components/UnitKit', 'Components/LcdDisplay', 'Components/ModMatrix',
      'Components/WebFrame', 'Components/SynthEngines/AbyssMind',
    ];
    for (const relDir of dirs) {
      for (const file of collectJsFiles(join(rootDir, relDir))) {
        const lines = readFileSync(file, 'utf8').split(/\r?\n/).length;
        expect(lines, `${file} supera 200 lineas (${lines})`).toBeLessThan(200);
      }
    }
  });

  it('mantiene 0 literales #hex ni rgb()/rgba() numericos en CSS de Bloque 5/6 y MultiBusFxRack', () => {
    const cssFiles = BLOQUE5_6_CSS.map((f) => join(rootDir, 'Assets/styles/components', f));
    const fxRackDir = join(rootDir, 'Assets/styles/components/multi-bus-fx-rack');
    for (const f of readdirSync(fxRackDir)) {
      if (f.endsWith('.css')) cssFiles.push(join(fxRackDir, f));
    }
    const literalRe = /(#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d)/g;
    for (const file of cssFiles) {
      expect(existsSync(file), `Falta CSS ${file}`).toBe(true);
      const matches = readFileSync(file, 'utf8').match(literalRe) || [];
      expect(matches, `${file} contiene colores hardcodeados: ${matches.join(', ')}`).toEqual([]);
    }
  });

  it('garantiza paridad Claro/Oscuro completa para las 20 familias de tema', () => {
    const themesDir = join(rootDir, 'Assets/styles/themes');
    const combined = readdirSync(themesDir).filter((f) => f.endsWith('.css'))
      .map((f) => readFileSync(join(themesDir, f), 'utf8')).join('\n');
    expect(THEME_FAMILIES).toHaveLength(20);
    expect(listThemeIds()).toHaveLength(40);
    for (const fam of THEME_FAMILIES) {
      expect(combined).toContain(`[data-theme="${fam.darkId}"]`);
      expect(combined).toContain(`[data-theme="${fam.lightId}"]`);
    }
  });

  it('smoke E2E: monta AbyssMindEnginePanel (4 pestanas + FX slots), UniversalLcd (4 variantes) y WebFrame v2', () => {
    const panelHost = document.createElement('div');
    document.body.appendChild(panelHost);
    createdNodes.push(panelHost);
    const panel = mountEnginePanel(panelHost, {
      getDescriptor: () => ({ typeId: 'abyssmind_synth', displayName: 'AbyssMind', supportsDrumMode: false, supportsBankArchives: false }),
      getState: () => ({}),
      getParam: () => 0,
      setParam: () => {},
      getPresetName: () => 'Init Smoke',
      listFactoryPresets: () => ['Init Smoke'],
    }, { locale: 'es' });
    expect(panelHost.querySelectorAll('[role="tab"][data-tab-id]')).toHaveLength(5);
    panelHost.querySelector('[role="tab"][data-tab-id="fx"]')?.click();
    expect(panelHost.querySelectorAll('[data-fx-slot]')).toHaveLength(4);
    panel?.destroy?.();

    for (const variant of ['strip', 'character', 'oled', 'seven-segment']) {
      const lcdHost = document.createElement('div');
      document.body.appendChild(lcdHost);
      createdNodes.push(lcdHost);
      const lcd = mountUniversalLcd(lcdHost, { variant, title: variant.toUpperCase() });
      expect(lcdHost.children.length).toBeGreaterThan(0);
      lcd?.destroy?.();
    }

    for (const mode of ['modeless', 'modal']) {
      const dlg = createModalDialog({ id: `smoke-${mode}`, title: 'Smoke', mode, size: 'md' });
      dlg.open();
      expect(dlg.isOpen()).toBe(true);
      dlg.close();
      expect(dlg.isOpen()).toBe(false);
      dlg.destroy();
    }
  });
});
