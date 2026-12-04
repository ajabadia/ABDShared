/**
 * ABDShared — Components/SynthEngines/AkaiS950/AkaiS950EnginePanel.js
 * Unified UnitKit panel for Akai S900 / S950 12-Bit Digital Sampler.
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
import { AKAI_S950_PARAM_LOOKUP, AKAI_S950_PARAM_SPECS } from './akaiS950ParamSpecs.js';

registerEngineMetadata('akai_s950_synth', {
  typeId: 'akai_s950_synth',
  displayName: 'Akai S900/S950 Sampler',
  shortBadge: 'S950',
  category: 'sampler',
  accentToken: 'var(--color-accent)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="12" cy="12" r="3"/></svg>',
  defaultImage: '/assets/models/akai-s950.webp',
  description: 'Sampler icónico Akai S950: 12-bit, filtro analógico Butterworth MF6CN-50 de 6 polos, timestretch y envolventes VCF/VCA.',
});

const S950_SECTION_DEFS = [
  { id: 'zone', title: 'ZONE & PLAYBACK', titleEs: 'ZONA Y REPRODUCCIÓN' },
  { id: 'filter', title: 'VCF MF6 FILTER', titleEs: 'FILTRO VCF MF6' },
  { id: 'vcfEnv', title: 'VCF ENVELOPE', titleEs: 'ENVOLVENTE VCF' },
  { id: 'vcaEnv', title: 'VCA ENVELOPE', titleEs: 'ENVOLVENTE VCA' },
  { id: 'tuning', title: 'TUNING & WARP', titleEs: 'AFINACIÓN Y WARP' },
  { id: 'lfo', title: 'LFO MODULATION', titleEs: 'MODULACIÓN LFO' },
  { id: 'master', title: 'MASTER OUTPUT', titleEs: 'SALIDA MASTER' },
];

const S950_SECTIONS = S950_SECTION_DEFS.map((sec) => ({
  ...sec,
  basic: AKAI_S950_PARAM_SPECS.filter((p) => p.section === sec.id),
}));

export class AkaiS950EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcd = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Akai S950 Preset',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'akai_s950_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--akais950 akais950-panel',
      defaultPresetName: 'Akai S950 Preset',
      tabs: [{ id: 's950', label: 'S950 Panel', labelEs: 'Panel S950' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'S950' });
        createKitStatusPill(shell.auxEl, { label: 'AKAI S950', value: '12-BIT // MF6 FILTER', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['MODE: PLAY // INIT · 8 VOICES · 12-BIT', 'VCF CUTOFF (0..99): 70'],
        });
        mountKitBlockGroup(shell.getPane('s950'), shell.scope, this.bridge, S950_SECTIONS, {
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
        const pName = this.bridge.getPresetName?.() || 'Init';
        this.lcd?.setLine(0, `MODE: PLAY // ${pName.toUpperCase()} · 8 VOICES · 12-BIT`);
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

  setParamVisual(key, val) {
    this.shell.setParamVisual(key, val);
    const spec = AKAI_S950_PARAM_LOOKUP.get(key);
    if (spec && Number.isFinite(val)) {
      this.updateLcdStatus(spec.label, formatKitValue(spec, val, this.shell.locale));
    }
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createAkaiS950EnginePanel(container, bridge, options = {}) {
  return new AkaiS950EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s950_synth', createAkaiS950EnginePanel);
