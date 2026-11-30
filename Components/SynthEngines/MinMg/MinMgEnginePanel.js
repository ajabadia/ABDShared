/**
 * ABDShared — Components/SynthEngines/MinMg/MinMgEnginePanel.js
 * Unified UnitKit panel for Minimoog Model D + extended modern strip.
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + visible numeric values).
 */

import {
  UnitEngineShell,
  createKitCard,
  createKitStatusPill,
  formatKitValue,
  kitSpecToNorm,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { MINMG_PARAM_SPECS, MINMG_RANGES, MINMG_WAVES } from './minMgParamSpecs.js';

const MINMG_MAIN_SECTIONS = [
  { id: 'controllers', title: 'CONTROLLERS' },
  { id: 'oscillators', title: 'OSCILLATOR BANK' },
  { id: 'mixer', title: 'MIXER' },
  { id: 'modifiers', title: 'MODIFIERS' },
  { id: 'output', title: 'OUTPUT' },
];

function mountMinMgMixerChannel(host, scope, bridge, p, opts) {
  let savedVal = p.defaultValue || 0.8;
  const row = document.createElement('div');
  row.className = 'abd-kit-row';
  row.dataset.mixerChannel = p.key;
  host.appendChild(row);

  let tog = null;
  const { knob, valEl } = mountKitKnob(row, null, bridge, p, {
    ...opts,
    size: 'xs',
    onParamInput: (_k, wire) => {
      if (wire > 0.01) savedVal = wire;
      tog?.setValue(wire > 0.01);
    },
  });

  const mountedTog = mountKitToggle(row, null, null, {
    key: '',
    label: 'ON',
    default: (p.defaultValue || 0) > 0.01 ? 1 : 0,
  }, {
    ...opts,
    onParamInput: (_k, on) => {
      const next = on ? (savedVal > 0.01 ? savedVal : (p.defaultValue || 0.8)) : 0;
      knob.setValue(kitSpecToNorm(p, next));
      if (valEl) valEl.textContent = formatKitValue(p, next, opts.locale);
      safeSetBridgeParam(bridge, p.key, next);
    },
  });
  tog = mountedTog.control;
  mountedTog.cell.dataset.mixerSwitch = p.key;

  scope.register('', knob);
  scope.register('', tog);
  scope.register(p.key, null, (v) => {
    if (v > 0.01) savedVal = v;
    knob.setValue(kitSpecToNorm(p, v));
    if (valEl) valEl.textContent = formatKitValue(p, v, opts.locale);
    tog.setValue(v > 0.01);
  });
}

export class MinMgEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'minimoog_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--minmg minmg-panel',
      defaultPresetName: 'MinMg Init',
      tabs: [{ id: 'minmg', label: 'Model D Panel', labelEs: 'Panel Model D' }],
      onBuild: (shell) => {
        const es = shell.locale === 'es';
        const pane = shell.getPane('minmg');
        createKitStatusPill(shell.auxEl, { label: 'MODEL D · 3-VCO LADDER', lit: true });

        const mainGrid = document.createElement('div');
        mainGrid.className = 'abd-kit-grid';
        const bodies = new Map();
        for (const sec of MINMG_MAIN_SECTIONS) {
          const card = createKitCard(mainGrid, { id: sec.id, title: sec.title, bodyClassName: 'abd-kit-controls' });
          bodies.set(sec.id, card.bodyEl);
        }
        const extCard = createKitCard(pane, { id: 'extended', title: es ? 'EXTENDIDO' : 'EXTENDED' });
        bodies.set('extended', extCard.bodyEl);
        pane.prepend(mainGrid);

        const rowHosts = new Map();
        const opts = { locale: shell.locale, context: shell.context };
        for (const p of MINMG_PARAM_SPECS) {
          const rowKey = `${p.section}:${p.row}`;
          if (!rowHosts.has(rowKey)) {
            const rowEl = document.createElement('div');
            rowEl.className = 'abd-kit-row';
            rowEl.dataset.row = String(p.row);
            bodies.get(p.section).appendChild(rowEl);
            rowHosts.set(rowKey, rowEl);
          }
          const host = rowHosts.get(rowKey);
          if (p.kind === 'switch') {
            mountKitToggle(host, shell.scope, this.bridge, p, opts);
          } else if (p.kind === 'range') {
            mountKitSegmented(host, shell.scope, this.bridge, { ...p, choices: MINMG_RANGES }, opts);
          } else if (p.kind === 'wave') {
            const waveChoices = MINMG_WAVES.map((w) => ({ value: w.value, label: w.title, glyph: w.svg }));
            mountKitSegmented(host, shell.scope, this.bridge, { ...p, choices: waveChoices }, opts);
          } else if (p.kind === 'mix') {
            mountMinMgMixerChannel(host, shell.scope, this.bridge, p, opts);
          } else {
            mountKitKnob(host, shell.scope, this.bridge, p, { ...opts, size: p.big ? 'md' : 'sm' });
          }
        }
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createMinMgEnginePanel(container, bridge, options = {}) {
  return new MinMgEnginePanel(container, bridge, options);
}

registerEnginePanel('minimoog_synth', createMinMgEnginePanel);
