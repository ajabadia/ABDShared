/**
 * ABDShared — Components/SynthEngines/MinMg/MinMgEnginePanel.js
 * Unified UnitKit + UnitEngineShell panel for Minimoog Model D (minimoog_synth).
 * Authentic 5-column hardware flow + extended modern bottom strip.
 * Strictly < 150 lines.
 */

import './minMg-panel.css';
import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitStatusPill,
  mountKitKnob,
  mountKitRockerSwitch,
  mountKitSegmented,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { MINMG_PARAM_SPECS } from './minMgParamSpecs.js';

const MODEL_D_SECTIONS = [
  { id: 'controllers', title: 'CONTROLLERS' },
  { id: 'oscillators', title: 'OSCILLATOR BANK' },
  { id: 'mixer', title: 'MIXER' },
  { id: 'modifiers', title: 'MODIFIERS' },
  { id: 'output', title: 'OUTPUT' },
];

export class MinMgEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'MinMg Init',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'minimoog_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--minmg minmg-panel',
      defaultPresetName: 'MinMg Init',
      tabs: [{ id: 'minmg', label: 'Model D Panel', labelEs: 'Panel Model D' }],
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => this.lcdApi?.syncFromState(state),
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const es = shell.locale === 'es';
    this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'MINMG' });
    createKitStatusPill(shell.auxEl, { label: 'MODEL D · 3-VCO LADDER', lit: true });

    const pane = shell.getPane('minmg');
    pane.classList.add('minmg-board-wrap');

    const mainChassis = document.createElement('div');
    mainChassis.className = 'minmg-chassis';
    const extStrip = document.createElement('div');
    extStrip.className = 'minmg-ext-strip';
    extStrip.innerHTML = `<span class="minmg-ext-badge">${es ? 'EXTENDIDO' : 'EXTENDED'}</span>`;
    pane.append(mainChassis, extStrip);

    const rowHosts = new Map();
    for (const sec of MODEL_D_SECTIONS) {
      const secEl = document.createElement('section');
      secEl.className = 'minmg-section';
      secEl.dataset.section = sec.id;
      const body = document.createElement('div');
      body.className = 'minmg-section-body';
      const foot = document.createElement('h5');
      foot.className = 'minmg-section-title';
      foot.textContent = sec.title;
      secEl.append(body, foot);
      mainChassis.appendChild(secEl);
      rowHosts.set(sec.id, body);
    }
    rowHosts.set('extended', extStrip);

    const rowMap = new Map();
    const opts = {
      locale: shell.locale,
      context: shell.context,
      showValue: false,
      onParamInput: this.lcdApi.onParamInput,
    };

    for (const p of MINMG_PARAM_SPECS) {
      const rowKey = `${p.section}:${p.row}`;
      if (!rowMap.has(rowKey)) {
        const rowEl = document.createElement('div');
        rowEl.className = `minmg-hw-row minmg-hw-row--${p.section}`;
        rowEl.dataset.row = String(p.row);
        rowHosts.get(p.section).appendChild(rowEl);
        rowMap.set(rowKey, rowEl);
      }
      const host = rowMap.get(rowKey);

      if (p.kind === 'rocker') {
        mountKitRockerSwitch(host, shell.scope, this.bridge, p, opts);
      } else if (p.kind === 'range' || p.kind === 'wave') {
        mountKitSegmented(host, shell.scope, this.bridge, p, { ...opts, compact: true });
      } else if (p.kind === 'mix') {
        this._mountMixerChannel(host, shell.scope, p, opts);
      } else {
        mountKitKnob(host, shell.scope, this.bridge, p, { ...opts, size: p.big ? 'md' : 'xs' });
      }
    }
  }

  _mountMixerChannel(host, scope, spec, opts) {
    let savedVal = spec.defaultValue || 0.8;
    const { knob } = mountKitKnob(host, null, this.bridge, spec, { ...opts, size: 'xs' });
    const { setChecked } = mountKitRockerSwitch(host, null, this.bridge, { ...spec, rockerColor: 'blue' }, {
      ...opts,
      compact: true,
      skipScope: true,
      onToggle: (on) => {
        const next = on ? (savedVal > 0.01 ? savedVal : (spec.defaultValue || 0.8)) : 0;
        knob.setValue?.(Math.max(0, Math.min(1, (next - spec.min) / Math.max(1e-6, spec.max - spec.min))));
        safeSetBridgeParam(this.bridge, spec.key, next);
      },
    });
    scope.register(spec.key, knob, (raw) => {
      if (raw > 0.01) savedVal = raw;
      knob.setValue?.(Math.max(0, Math.min(1, (raw - spec.min) / Math.max(1e-6, spec.max - spec.min))));
      setChecked(raw > 0.01);
    });
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createMinMgEnginePanel(container, bridge, options = {}) {
  return new MinMgEnginePanel(container, bridge, options);
}

registerEnginePanel('minimoog_synth', createMinMgEnginePanel);
