/**
 * ABDShared — Components/SynthEngines/Eos/EosEnginePanel.js
 * Unified UnitKit panel for E-mu EOS Sampler (Emulator IV / E4 / E5000).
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
import { EOS_PARAM_SPECS } from './eosParamSpecs.js';

registerEngineMetadata('eos_synth', {
  typeId: 'eos_synth',
  displayName: 'E-mu EOS Sampler',
  shortBadge: 'EOS',
  category: 'sampler',
  accentToken: 'var(--color-cat-2, var(--color-accent))',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 10h12M6 14h8"/></svg>',
  defaultImage: '/assets/models/emu-eos.webp',
  description: 'Sampler E-mu EOS (Emulator IV/E4XT/E5000): Filtros Z-Plane morphing, matriz Cord y envolventes complejas.',
});

const EOS_SECTION_DEFS = [
  { id: 'osc', title: 'VOICE & POLYPHONY', titleEs: 'VOZ & POLIFONÍA' },
  { id: 'filter', title: 'Z-PLANE FILTER', titleEs: 'FILTRO Z-PLANE' },
  { id: 'mod', title: 'LFO & CORD MODULATION', titleEs: 'LFO & MATRIZ CORD' },
  { id: 'env', title: 'AMP ENVELOPE (A1..R2 RATES & SUSTAIN)', titleEs: 'ENVOLVENTE AMP (RATES A1..R2 & SOSTÉN)' },
];

const EOS_SECTIONS = EOS_SECTION_DEFS.map((sec) => ({
  ...sec,
  basic: EOS_PARAM_SPECS.filter((p) => p.section === sec.id),
}));

export class EosEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcd = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'EOS Init',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'eos_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--eos eos-panel',
      defaultPresetName: 'EOS Init',
      tabs: [{ id: 'eos', label: 'EOS E4/E5 Panel', labelEs: 'Panel EOS E4/E5' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'EOS' });
        createKitStatusPill(shell.auxEl, { label: 'E-MU EMULATOR IV / EOS', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['PRESET: EOS INIT // 32 VOICES', 'Z-PLANE FILTER // CORD MODULATION'],
        });
        mountKitBlockGroup(shell.getPane('eos'), shell.scope, this.bridge, EOS_SECTIONS, {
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
        const pName = this.bridge.getPresetName?.() || 'EOS Init';
        this.lcd?.setLine(0, `PRESET: ${pName.toUpperCase()} // 32 VOICES`);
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

export function createEosEnginePanel(container, bridge, options = {}) {
  return new EosEnginePanel(container, bridge, options);
}

registerEnginePanel('eos_synth', createEosEnginePanel);
