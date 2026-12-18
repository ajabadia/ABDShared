/**
 * ABDShared — Components/SynthEngines/Emulator1/Emulator1EnginePanel.js
 * Unified UnitKit panel for E-mu Emulator I (1981). Strictly < 160 lines.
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
import { EMULATOR1_PARAM_SPECS } from './emulator1ParamSpecs.js';

registerEngineMetadata('emulator1_synth', {
  typeId: 'emulator1_synth',
  displayName: 'E-mu Emulator I (1981)',
  shortBadge: 'EMU1',
  category: 'sampler',
  accentToken: 'var(--color-cat-4, var(--color-accent))',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 10h12M6 14h6"/><circle cx="17.5" cy="14" r="1.5"/></svg>',
  defaultImage: '/assets/models/emu-emulator1.webp',
  description: 'Sampler clásico E-mu Emulator I (1981): 8 voces, split Lower/Upper, DAC-76 fijo, filtro 4 polos por VCF de 3 bits y Tune/Vibrato analógicos modelados (measured=false).',
});

const EMULATOR1_BLOCK_ROWS = [
  {
    row: 'pitch',
    sections: [
      { id: 'tune', title: 'MASTER TUNE', titleEs: 'AFINACIÓN MAESTRA' },
      { id: 'vibrato', title: 'VIBRATO / PITCH', titleEs: 'VIBRATO / PITCH' },
    ],
  },
  {
    row: 'sustain',
    sections: [
      { id: 'sustainL', title: 'SUSTAIN / FILTER LOWER', titleEs: 'SUSTAIN / FILTRO LOWER' },
      { id: 'sustainU', title: 'SUSTAIN / FILTER UPPER', titleEs: 'SUSTAIN / FILTRO UPPER' },
    ],
  },
  {
    row: 'modes-release',
    sections: [
      { id: 'modes', title: 'MODES (A1-A3 / B3)', titleEs: 'MODOS (A1-A3 / B3)' },
      { id: 'release', title: 'RELEASE / DOUBLING', titleEs: 'RELEASE / DOUBLING' },
    ],
  },
  {
    row: 'sys-out',
    sections: [
      { id: 'system', title: 'VOICE / SYSTEM', titleEs: 'VOZ / SISTEMA' },
      { id: 'output', title: 'OUTPUT', titleEs: 'SALIDA' },
    ],
  },
];

const EMULATOR1_ROWS = EMULATOR1_BLOCK_ROWS.map((r) => ({
  ...r,
  sections: r.sections.map((sec) => ({
    ...sec,
    basic: EMULATOR1_PARAM_SPECS.filter((p) => p.section === sec.id),
  })),
}));

export class Emulator1EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcd = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'E1 Warm Organ (Init)',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'emulator1_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--emulator1 emulator1-panel',
      defaultPresetName: 'E1 Warm Organ (Init)',
      tabs: [{ id: 'emulator1', label: 'Emulator I Panel', labelEs: 'Panel Emulator I' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'EMU1' });
        createKitStatusPill(shell.auxEl, { label: 'E-MU EMULATOR I (1981)', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['PRESET: E1 WARM ORGAN // 8 VOICES', 'LOWER/UPPER // DAC-76 FIJO'],
        });
        const pane = shell.getPane('emulator1');
        for (const row of EMULATOR1_ROWS) {
          const grid = document.createElement('div');
          grid.className = 'abd-kit-grid abd-kit-grid--blocks';
          grid.dataset.row = row.row;
          pane.appendChild(grid);
          mountKitBlockGroup(grid, shell.scope, this.bridge, row.sections, {
            locale: shell.locale,
            context: shell.context,
            size: 'sm',
            onParamInput: (k, wire, spec) => {
              this.updateLcdStatus(spec.label, formatKitValue(spec, wire, shell.locale));
              this.lcdApi?.onParamInput(k, wire, spec);
            },
          });
        }
      },
      onSync: (state) => {
        const pName = this.bridge.getPresetName?.() || 'E1 Warm Organ (Init)';
        this.lcd?.setLine(0, `PRESET: ${pName.toUpperCase()} // 8 VOICES`);
        this.lcdApi?.syncFromState(state);
      },
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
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

export function createEmulator1EnginePanel(container, bridge, options = {}) {
  return new Emulator1EnginePanel(container, bridge, options);
}

registerEnginePanel('emulator1_synth', createEmulator1EnginePanel);
