/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50ToneView.js
 * Vista UnitKit del Tone activo (Upper/Lower · Partial 1/2): Estructura, WG, LFO/Chorus, TVF/TVA y envolventes 5 etapas.
 * Strict line limit: < 200 lines. 0 overrides (hereda contexto 'ms2000').
 */

import {
  UnitBindingScope,
  createKitCard,
  createKitSubCard,
  mountKitKnob,
  mountKitSegmented,
  mountKitSelect,
  mountKitToggle,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import {
  LA50_CHORUS_MODES,
  LA50_I18N,
  LA50_PARAM_SPECS,
  LA50_PARTIALS,
  LA50_STRUCTURES,
  LA50_VA_WAVES,
} from './la50ParamSpecs.js';

const WG_KNOBS = [
  ['p', 'coarse'], ['p', 'fine'], ['p', 'pcmWave'], ['p', 'pulseWidth'],
  ['t', 'balance'], ['t', 'keyShift'], ['t', 'masterFine'],
];
const MOD_FX_KNOBS = [
  ['t', 'lfo0.rate', 'lfoRate'], ['t', 'lfo0.delay', 'lfoDelay'],
  ['t', 'pmodLfoDepth'], ['t', 'pmodLever'],
  ['t', 'chorusRate'], ['t', 'chorusDepth'], ['t', 'chorusBalance'],
];
const FILTER_AMP_KNOBS = [
  'tvfCutoff', 'tvfResonance', 'tvfEnvDepth', 'tvfEnvVelo', 'tvaLevel', 'tvaVeloRange',
];
const ENV_STAGES = [
  ['t0', 'T1', 'envT'], ['l0', 'L1', 'envL'], ['t1', 'T2', 'envT'],
  ['l1', 'L2', 'envL'], ['t2', 'T3', 'envT'], ['l2', 'L3', 'envL'],
  ['t3', 'T4', 'envT'], ['t4', 'T5', 'envT'], ['l3', 'L4', 'envL'],
];

export class La50ToneView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || 'la50_synth', options);
    this.tone = 'u';
    this.partial = 1;
    this.envType = 'tvfEnv';
    this.scope = new UnitBindingScope();
    this._lastState = {};

    this.el = document.createElement('div');
    this.el.className = 'la50-tone-view abd-kit-pane-body';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  setTone(tp) {
    const next = tp === 'l' ? 'l' : 'u';
    if (next === this.tone) return;
    this.tone = next;
    this.render();
    this.sync(this._lastState);
  }

  setPartial(p) {
    const next = p === 2 ? 2 : 1;
    if (next === this.partial) return;
    this.partial = next;
    this.render();
    this.sync(this._lastState);
  }

  setEnvType(env) {
    const next = env === 'tvaEnv' ? 'tvaEnv' : 'tvfEnv';
    if (next === this.envType) return;
    this.envType = next;
    this.render();
    this.sync(this._lastState);
  }

  render() {
    this.scope.destroy();
    this.el.replaceChildren();
    const txt = LA50_I18N[this.locale] || LA50_I18N.en;
    const es = this.locale === 'es';
    const opts = { locale: this.locale, context: this.context };
    const t = this.tone;
    const pKey = `${t}.p${this.partial}`;

    const toneTag = t === 'u' ? 'UPPER' : 'LOWER';
    const cStruct = createKitCard(this.el, { id: 'la50-struct', title: `[${toneTag}] · ${txt.structureSection}` });
    const topRow = document.createElement('div');
    topRow.className = 'abd-kit-row';
    cStruct.bodyEl.appendChild(topRow);

    const structWrap = mountKitSelect(topRow, this.scope, this.bridge, {
      key: `${t}.structure`, label: txt.structure, choices: LA50_STRUCTURES, default: 0,
    }, opts);
    structWrap.cell.dataset.el = 'struct-sel';

    const partSeg = mountKitSegmented(topRow, null, null, {
      key: '', label: txt.partial, choices: LA50_PARTIALS, default: this.partial - 1,
    }, { ...opts, onParamInput: (_k, i) => this.setPartial(Number(i) + 1) });
    partSeg.cell.dataset.el = 'partial-sel';
    this.scope.register('', partSeg.control);

    const enSw = mountKitToggle(topRow, this.scope, this.bridge, {
      key: `${pKey}.enabled`, label: txt.active, default: 1,
    }, opts);
    enSw.cell.dataset.el = 'p-enabled';

    const waveSeg = mountKitSegmented(topRow, this.scope, this.bridge, {
      key: `${pKey}.waveform`, label: txt.vaWave, choices: LA50_VA_WAVES, default: 0,
    }, opts);
    waveSeg.cell.dataset.el = 'p-wave';

    const chrSel = mountKitSelect(topRow, this.scope, this.bridge, {
      key: `${t}.chorusType`, label: txt.chorusMode, choices: LA50_CHORUS_MODES, default: 0,
    }, opts);
    chrSel.cell.dataset.el = 'chorus-mode';

    const g1 = document.createElement('div');
    g1.className = 'abd-kit-grid-2';
    cStruct.bodyEl.appendChild(g1);

    const subWg = createKitSubCard(g1, { id: 'la50-wg', title: es ? 'Generador Partial WG & Afinación' : 'Partial WG & Tuning' });
    for (const [scopeKind, k] of WG_KNOBS) {
      const fullKey = `${scopeKind === 'p' ? pKey : t}.${k}`;
      mountKitKnob(subWg.bodyEl, this.scope, this.bridge, { ...LA50_PARAM_SPECS[k], key: fullKey }, { ...opts, size: 'sm' });
    }

    const subMod = createKitSubCard(g1, { id: 'la50-mod', title: txt.fxSection });
    for (const [_, k, specId] of MOD_FX_KNOBS) {
      const spec = LA50_PARAM_SPECS[specId || k];
      mountKitKnob(subMod.bodyEl, this.scope, this.bridge, { ...spec, key: `${t}.${k}` }, { ...opts, size: 'sm' });
    }

    const cEnv = createKitCard(this.el, { id: 'la50-tvf-tva', title: `[${toneTag} P${this.partial}] · ${txt.tvfTvaSection}` });
    const g2 = document.createElement('div');
    g2.className = 'abd-kit-grid-2';
    cEnv.bodyEl.appendChild(g2);

    const subTvf = createKitSubCard(g2, { id: 'la50-tvf', title: 'TVF Filter & TVA Amp' });
    for (const k of FILTER_AMP_KNOBS) {
      mountKitKnob(subTvf.bodyEl, this.scope, this.bridge, { ...LA50_PARAM_SPECS[k], key: `${pKey}.${k}` }, { ...opts, size: 'sm' });
    }

    const subEnv = createKitSubCard(g2, { id: 'la50-env', title: es ? 'Envolvente 5 Etapas' : '5-Stage Envelope' });
    const envSeg = mountKitSegmented(subEnv.bodyEl, null, null, {
      key: '', label: es ? 'Etapa' : 'Envelope', choices: ['TVF Env', 'TVA Env'],
      default: this.envType === 'tvaEnv' ? 1 : 0,
    }, { ...opts, onParamInput: (_k, i) => this.setEnvType(Number(i) === 1 ? 'tvaEnv' : 'tvfEnv') });
    envSeg.cell.dataset.el = 'env-tabs';
    this.scope.register('', envSeg.control);

    for (const [stage, lbl, specId] of ENV_STAGES) {
      mountKitKnob(subEnv.bodyEl, this.scope, this.bridge, {
        ...LA50_PARAM_SPECS[specId], label: lbl, labelEs: lbl, key: `${pKey}.${this.envType}.${stage}`,
      }, { ...opts, size: 'xs' });
    }
  }

  sync(state = {}) {
    const base = typeof this.bridge.getState === 'function' ? (this.bridge.getState() || {}) : {};
    this._lastState = { ...base, ...this._lastState, ...state };
    this.scope.sync(this._lastState, this.bridge);
  }

  destroy() {
    this.scope.destroy();
    this.el.remove();
  }
}
