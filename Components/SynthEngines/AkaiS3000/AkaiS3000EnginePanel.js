/**
 * ABDShared — Components/SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js
 * Unified UnitKit panel for Akai S3000 / S3000XL Digital Sampler.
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
import { AKAI_S3K_PARAM_LOOKUP, AKAI_S3K_PARAM_SPECS } from './akaiS3000ParamSpecs.js';

registerEngineMetadata('akai_s3k_synth', {
  engineTypeId: 'akai_s3k_synth',
  displayName: 'Akai S3000/S3000XL Sampler',
  shortName: 'S3K',
  shortBadge: 'S3K',
  category: 'sampler',
  manufacturer: 'Akai Professional',
  chassisModel: 's3000',
  year: 1993,
  description: 'Stereo 16-bit 44.1kHz professional rack sampler with dual resonant filters, 3 envelopes and EB16 effects.',
  tags: ['sampler', 'akai', 's3000', 's3000xl', 's3200', '16bit', 'eb16'],
  accentColor: 'var(--color-cat-5)',
  accentToken: 'var(--color-cat-5)',
  defaultImage: '/assets/models/akai-s3000.webp',
  heroImage: '/assets/models/akai-s3000.webp',
  chassisImage: '/assets/engines/akai_s3k_chassis.webp',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/></svg>',
  supportsBankArchives: true,
  supportsDrumMode: false,
  supportsChromaticMode: true,
  maxRecommendedInstances: 64,
  parameterSpecs: AKAI_S3K_PARAM_SPECS,
});

const S3K_SECTION_DEFS = [
  { id: 'tuning', title: 'PROGRAM & TUNING', titleEs: 'PROGRAMA Y AFINACIÓN', params: ['programTune', 'pitchBendRange', 'polyphony', 'outputPort'] },
  { id: 'filter', title: 'DUAL FILTERS (VCF1 & VCF2)', titleEs: 'FILTROS DUALES (VCF1 Y VCF2)', params: ['filter1Cutoff', 'filter1Resonance', 'filter1KeyTrack', 'filter2Cutoff', 'filter2Resonance'] },
  { id: 'env1', title: 'AMP ENVELOPE (TVA)', titleEs: 'ENVOLVENTE AMP (TVA)', params: ['env1Attack', 'env1Decay', 'env1Sustain', 'env1Release'] },
  { id: 'env2', title: 'FILTER ENVELOPE (TVF)', titleEs: 'ENVOLVENTE FILTRO (TVF)', params: ['env2Attack', 'env2Decay', 'env2Sustain', 'env2Release'] },
  { id: 'env3', title: 'AUX / PITCH ENVELOPE', titleEs: 'ENVOLVENTE AUX / TONO', params: ['env3Attack', 'env3Decay', 'env3Sustain', 'env3Release'] },
  { id: 'lfo', title: 'LFO 1 & 2 MODULATION', titleEs: 'MODULACIÓN LFO 1 Y 2', params: ['lfo1Shape', 'lfo1Rate', 'lfo1Depth', 'lfo1Delay', 'lfo2Rate', 'lfo2Depth'] },
  { id: 'effects', title: 'EB16 EFFECTS & SENDS', titleEs: 'EFECTOS EB16 Y ENVÍOS', params: ['fx1Send', 'fx2Send', 'modWheelDepth', 'aftertouchDepth'] },
  { id: 'master', title: 'MASTER OUTPUT', titleEs: 'SALIDA MAESTRA', params: ['masterLevel', 'masterPan'] },
];

const S3K_SECTIONS = S3K_SECTION_DEFS.map((sec) => ({
  id: sec.id,
  title: sec.title,
  titleEs: sec.titleEs,
  basic: sec.params.map((pid) => AKAI_S3K_PARAM_LOOKUP.get(pid)).filter(Boolean),
}));

export class AkaiS3000EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.options = options;
    this.state = { ...(options.state || {}) };
    this.lcd = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init Program',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'akai_s3k_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--akais3k akai-s3k-panel',
      defaultPresetName: 'Init Program',
      tabs: [{ id: 's3k', label: 'S3000XL Panel', labelEs: 'Panel S3000XL' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'S3000' });
        createKitStatusPill(shell.auxEl, { label: 'AKAI S3000XL', value: 'STEREO 16-BIT', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['PROG: INIT PROGRAM · 32 VOICES', 'DUAL FILTERS · 3 ENVELOPES · EB16 READY'],
        });
        mountKitBlockGroup(shell.getPane('s3k'), shell.scope, this.bridge, S3K_SECTIONS, {
          locale: shell.locale,
          context: shell.context,
          size: 'sm',
          onParamInput: (key, wire, spec) => {
            this.state[key] = wire;
            this.updateLcdStatus(spec.label, formatKitValue(spec, wire, shell.locale));
            this.lcdApi?.onParamInput(key, wire, spec);
            this.options.onParamChange?.(key, wire);
          },
        });
      },
      onSync: (state) => {
        const pName = this.bridge?.getPresetName?.() || 'Init Program';
        this.lcd?.setLine(0, `PROG: ${pName.toUpperCase()} · 32 VOICES`);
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

  getElement() { return this.el; }

  updateLcdStatus(label, valStr) {
    if (label) this.lcd?.setLine(1, `${label.toUpperCase()}: ${valStr}`);
  }

  setState(nextState = {}) {
    this.state = { ...this.state, ...nextState };
    this.shell.scope.sync(this.state, this.bridge);
  }

  setParamVisual(key, value) {
    this.state[key] = value;
    this.shell.setParamVisual(key, value);
    const spec = AKAI_S3K_PARAM_LOOKUP.get(key);
    if (spec) this.updateLcdStatus(spec.label, formatKitValue(spec, value, this.shell.locale));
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

export function createAkaiS3000EnginePanel(container, bridge, options = {}) {
  return new AkaiS3000EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s3k_synth', createAkaiS3000EnginePanel);
