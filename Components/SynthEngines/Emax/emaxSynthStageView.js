/**
 * ABDShared — Components/SynthEngines/Emax/emaxSynthStageView.js
 * Unified UnitKit synthesis stage view for E-mu Emax II + RomplerWavePicker.
 * Strictly < 200 lines. 0 overrides (inherits 'ms2000' context).
 */

import {
  UnitBindingScope,
  createKitCard,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
  resolveUnitContext,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { RomplerWavePicker } from '../StructuredRompler/romplerWavePicker.js';
import { EMAX_PARAM_LOOKUP } from './emaxParamSpecs.js';

const SECTIONS = [
  { id: 'amp', label: 'Voice & Amp AHDSR', labelEs: 'Voz y Amp AHDSR', keys: ['voice', 'voiceTune', 'voiceLevel', 'voiceDelay', 'ampAttack', 'ampHold', 'ampDecay', 'ampSustain', 'ampRelease', 'pan', 'chorus'] },
  { id: 'filter', label: 'H-Chip Filter & Env', labelEs: 'Filtro H-Chip y Env', keys: ['filterCutoff', 'filterQ', 'filterEnvAmount', 'filterEnvTrack', 'filterAttack', 'filterHold', 'filterDecay', 'filterSustain', 'filterRelease'] },
  { id: 'lfo', label: 'LFO Setup & Mod', labelEs: 'Config. LFO y Mod', keys: ['lfoRate', 'lfoDelay', 'lfoVariation', 'lfoToPitch', 'lfoToFilter', 'lfoToTrem', 'lfoToPan'] },
  { id: 'vel', label: 'Velocity A / B', labelEs: 'Velocidad A / B', keys: ['velToLevel', 'velToFilterCutoff', 'velToFilterQ', 'velToPitch', 'velToAttack', 'velToFilterAttack', 'velToPan'] },
];

const BIPOLAR_KEYS = new Set(['pan', 'voiceTune', 'filterEnvAmount']);

export class EmaxSynthStageView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext('emax_synth', options);
    this.waveLayer = 0;
    this.scope = new UnitBindingScope();
    this.wavePicker = null;
    this.el = document.createElement('div');
    this.el.className = 'emax-stage';
    this.render();
    this.container.appendChild(this.el);
  }

  render() {
    this.destroyChildren();
    const es = this.locale === 'es';
    const opts = { locale: this.locale, context: this.context };

    const topCard = createKitCard(this.el, { id: 'emax-top', bodyClassName: 'abd-kit-row abd-kit-row--between' });
    const leftRow = document.createElement('div');
    leftRow.className = 'abd-kit-row';
    const rightRow = document.createElement('div');
    rightRow.className = 'abd-kit-row';
    topCard.bodyEl.append(leftRow, rightRow);

    const voiceSeg = mountKitSegmented(leftRow, null, null, {
      key: '', label: es ? 'Capa' : 'Layer', choices: ['PRI', 'SEC', 'DUAL'], default: 0,
    }, {
      ...opts,
      onParamInput: (_k, val) => safeSetBridgeParam(this.bridge, 'voice', val),
    }).control;
    this.scope.register('', voiceSeg);

    mountKitSegmented(leftRow, this.scope, this.bridge, {
      key: 'keyboardMode', label: es ? '21 Tecl.' : '21 Kybd', choices: ['POLY', 'MONO', 'UNI', 'MIDI'], default: 0,
    }, opts);
    mountKitToggle(leftRow, this.scope, this.bridge, {
      key: 'nonTranspose', label: es ? 'Sin Transp.' : 'Fixed Pitch', default: 0,
    }, opts);
    mountKitToggle(leftRow, this.scope, this.bridge, {
      key: 'controlEnable', label: '22 Ctrl', default: 1,
    }, opts);

    const layerSeg = mountKitSegmented(rightRow, null, null, {
      key: '', label: es ? 'Onda PCM' : 'PCM Zone', choices: ['PRI', 'SEC'], default: this.waveLayer,
    }, {
      ...opts,
      onParamInput: (_k, i) => { this.waveLayer = i; this.wavePicker?.setTarget('partial_wave', i); },
    }).control;
    this.scope.register('', layerSeg);

    const pickerHost = document.createElement('div');
    rightRow.appendChild(pickerHost);
    this.wavePicker = new RomplerWavePicker(pickerHost, this.bridge, {
      locale: this.locale, targetKind: 'partial_wave', targetIndex: this.waveLayer,
    });

    const grid = document.createElement('div');
    grid.className = 'abd-kit-grid';
    this.el.appendChild(grid);

    for (const sec of SECTIONS) {
      const card = createKitCard(grid, { id: sec.id, title: es ? sec.labelEs : sec.label });
      for (const k of sec.keys) {
        const spec = EMAX_PARAM_LOOKUP.get(k);
        if (!spec) continue;
        mountKitKnob(card.bodyEl, this.scope, this.bridge, {
          ...spec,
          key: k,
          bipolar: BIPOLAR_KEYS.has(k),
        }, { ...opts, size: 'sm' });
      }
    }

    this.scope.register('voice', null, (v) => voiceSeg.setValue(v <= 0 ? 0 : (v === 1 ? 1 : 2)));
  }

  sync(state = {}) { this.scope.sync(state, this.bridge); }
  setParamVisual(key, value) { this.scope.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); }

  destroyChildren() {
    this.scope.destroy();
    this.wavePicker?.destroy?.();
    this.wavePicker = null;
    this.el.replaceChildren();
  }

  destroy() { this.destroyChildren(); this.el.remove(); }
}
