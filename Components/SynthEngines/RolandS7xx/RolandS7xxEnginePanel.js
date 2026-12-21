/**
 * ABDShared — Components/SynthEngines/RolandS7xx/RolandS7xxEnginePanel.js
 * Unified UnitKit panel for Roland S-7xx / S-5xx Digital Samplers.
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + theme-safe .abd-kit-lcd).
 */

import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitLcdStrip,
  createKitStatusPill,
  formatKitValue,
  mountKitBlockGroup,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { ROLAND_S7XX_PARAM_SPECS } from './rolandS7xxParamSpecs.js';

registerEngineMetadata('roland_s7xx_synth', {
  typeId: 'roland_s7xx_synth',
  displayName: 'Roland S-7xx / S-5xx Sampler',
  shortBadge: 'S7XX',
  category: 'sampler',
  accentToken: 'var(--color-cat-1, var(--color-accent))',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 9h12M6 14h6M16 14h2"/></svg>',
  defaultImage: '/assets/models/roland-s7xx.webp',
  description: 'Sampler Roland S-7xx/S-5xx: Filtros ZDF TVF resonantes, envolventes 4-tiempos/4-niveles TVA y LFO.',
});

const S7XX_SECTION_DEFS = [
  { id: 'master', title: 'PATCH & MASTER', titleEs: 'PATCH & MASTER' },
  { id: 'pitch', title: 'PITCH & TUNING', titleEs: 'TONO & AFINACIÓN' },
  { id: 'tvf', title: 'TVF FILTER (ZDF)', titleEs: 'FILTRO TVF (ZDF)' },
  { id: 'tvfEnv', title: 'TVF ENV (T1..T4, L1..L4)', titleEs: 'ENV TVF (T1..T4, L1..L4)' },
  { id: 'tva', title: 'TVA AMPLITUDE', titleEs: 'AMPLITUD TVA' },
  { id: 'tvaEnv', title: 'TVA ENV (T1..T4, L1..L3)', titleEs: 'ENV TVA (T1..T4, L1..L3)' },
  { id: 'lfo', title: 'LFO & MODULATION', titleEs: 'LFO & MODULACIÓN' },
];

const S7XX_SECTIONS = S7XX_SECTION_DEFS.map((sec) => {
  const all = ROLAND_S7XX_PARAM_SPECS.filter((p) => p.section === sec.id);
  return {
    ...sec,
    basic: all.filter((p) => !p.expanded),
    expanded: all.filter((p) => p.expanded),
  };
});

export class RolandS7xxEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcd = null;
    this.lcdApi = null;
    this.ownsDisplayBus = !options.displayBus;
    this.displayBus = options.displayBus || createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init S7xx Patch',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'roland_s7xx_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      showPresetsTab: options.showPresetsTab,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--rolands7xx rolands7xx-panel',
      defaultPresetName: 'Init S7xx Patch',
      tabs: [{ id: 's7xx', label: 'S-7xx Panel', labelEs: 'Panel S-7xx' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'S-7XX' });
        createKitStatusPill(shell.auxEl, { label: 'ROLAND S-7xx / S-5xx SAMPLER', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['PATCH: INIT S7XX // 32 VOICES', 'TVF: 24dB LPF · TVA 4-STAGE ENV'],
        });
        mountKitBlockGroup(shell.getPane('s7xx'), shell.scope, this.bridge, S7XX_SECTIONS, {
          locale: shell.locale,
          context: shell.context,
          size: 'sm',
          onParamInput: (k, wire, spec) => {
            this.updateLcdStatus(spec.label, formatKitValue(spec, wire, shell.locale));
            this.lcdApi?.onParamInput(k, wire, spec);
          },
        });
      },
      onSync: (state) => {
        const pName = this.bridge.getPresetName?.() || 'Init S7xx Patch';
        this.lcd?.setLine(0, `PATCH: ${pName.toUpperCase()} // 32 VOICES`);
        this.lcdApi?.syncFromState(state);
      },
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
        if (this.ownsDisplayBus) this.displayBus?.destroy?.();
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  updateLcdStatus(label, valStr) {
    if (label) this.lcd?.setLine(1, `${label.toUpperCase()}: ${valStr}`);
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createRolandS7xxEnginePanel(container, bridge, options = {}) {
  return new RolandS7xxEnginePanel(container, bridge, options);
}

registerEnginePanel('roland_s7xx_synth', createRolandS7xxEnginePanel);
