/**
 * ABDShared — Components/SynthEngines/StructuredRompler/romplerPartialsView.js
 * Chromatic Partials P1..P4 UnitKit editor: Structure, Osc Source, PW/PCM WavePicker, VCF1 & [Amp|Filter|Pitch] Env.
 * Strictly < 200 lines. 0 overrides (hereda contexto 'ms2000').
 */

import {
  UnitBindingScope,
  createKitCard,
  createKitSubCard,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import {
  ROMPLER_FILTER_MODELS, ROMPLER_FILTER_MODES, ROMPLER_I18N, ROMPLER_PARAM_SPECS,
  ROMPLER_SOURCES, ROMPLER_STRUCTURES, ROMPLER_VA_WAVES,
} from './romplerParamSpecs.js';
import { RomplerWavePicker } from './romplerWavePicker.js';

const OSC_KNOBS = [['coarse', ROMPLER_PARAM_SPECS.coarse], ['fine', ROMPLER_PARAM_SPECS.fine], ['pw', ROMPLER_PARAM_SPECS.pw], ['level', ROMPLER_PARAM_SPECS.level], ['pan', ROMPLER_PARAM_SPECS.pan], ['velLo', ROMPLER_PARAM_SPECS.velLo], ['velHi', ROMPLER_PARAM_SPECS.velHi], ['velCurve', ROMPLER_PARAM_SPECS.velCurve]];
const FILT_KNOBS = [['cutoffHz', ROMPLER_PARAM_SPECS.cutoffHz], ['resonance', ROMPLER_PARAM_SPECS.resonance], ['morph', ROMPLER_PARAM_SPECS.morph], ['drive', ROMPLER_PARAM_SPECS.drive], ['filterEnvOct', ROMPLER_PARAM_SPECS.filterEnvOct], ['pitchEnvSemi', ROMPLER_PARAM_SPECS.pitchEnvSemi]];
const ENV_SUBKEYS = [['t0Ms', ROMPLER_PARAM_SPECS.t0Ms], ['l0', ROMPLER_PARAM_SPECS.l0], ['t1Ms', ROMPLER_PARAM_SPECS.t1Ms], ['l1', ROMPLER_PARAM_SPECS.l1], ['t2Ms', ROMPLER_PARAM_SPECS.t2Ms], ['l2', ROMPLER_PARAM_SPECS.l2], ['t3Ms', ROMPLER_PARAM_SPECS.t3Ms], ['l3', ROMPLER_PARAM_SPECS.l3], ['t4Ms', ROMPLER_PARAM_SPECS.t4Ms], ['l4', ROMPLER_PARAM_SPECS.l4]];
const ENV_KINDS = ['amp', 'flt', 'pit'];

export class RomplerPartialsView {
  constructor(paneEl, bridge, options = {}) {
    this.paneEl = paneEl;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || bridge.getDescriptor?.()?.typeId || 'structured_rompler', options);
    this.activePartial = 1;
    this.activeEnv = 'amp';
    this.pwCell = null;
    this.morphCell = null;
    this.onParamInput = options.onParamInput;
    this.scope = new UnitBindingScope();
    this.envScope = new UnitBindingScope();
    this.wavePicker = null;
    this.render();
  }

  get keyMap() { return this.scope.keyMap; }

  render() {
    this.destroy();
    const t = ROMPLER_I18N[this.locale] || ROMPLER_I18N.en;
    const pPrefix = `p${this.activePartial}`;
    const typeId = this.bridge.getDescriptor?.()?.typeId || '';
    const isJv = typeId === 'jv880_synth', isD70 = typeId === 'd70_synth';
    const isPcmOnly = isJv || typeId === 'u220_synth' || isD70;
    const opts = { locale: this.locale, context: this.context, onParamInput: this.onParamInput };

    this.paneEl.innerHTML = `<div class="abd-kit-pane-body"><div class="abd-kit-grid-2" data-el="g1"></div><div class="abd-kit-grid-2" data-el="g2"></div></div>`;
    const g1 = this.paneEl.querySelector('[data-el="g1"]');
    const g2 = this.paneEl.querySelector('[data-el="g2"]');

    const cOsc = createKitCard(g1, { id: 'rompler-struct', title: `${t.structure} & ${t.partial} P1–P4` });
    const row1 = document.createElement('div'); row1.className = 'abd-kit-row'; row1.dataset.el = 'struct-mount';
    const row2 = document.createElement('div'); row2.className = 'abd-kit-row'; row2.dataset.el = 'partial-sel';
    const row3 = document.createElement('div'); row3.className = 'abd-kit-row';
    const vaRow = document.createElement('div'); vaRow.className = 'abd-kit-row'; vaRow.dataset.el = 'va-row';
    const pcmRow = document.createElement('div'); pcmRow.className = 'abd-kit-row'; pcmRow.dataset.el = 'pcm-row'; pcmRow.hidden = true;
    const pcmWave = document.createElement('div'); pcmWave.className = 'abd-engine-flex-1'; pcmWave.dataset.el = 'pcm-wave-mount';
    const pcmTogs = document.createElement('div'); pcmTogs.className = 'abd-kit-row'; pcmTogs.dataset.el = 'pcm-toggles';
    pcmRow.append(pcmWave, pcmTogs);
    cOsc.bodyEl.append(row1, row2, row3, vaRow, pcmRow);

    const applySrcVis = (srcIdx) => { const isVa = !isPcmOnly && Math.round(srcIdx) === 2; vaRow.hidden = !isVa; pcmRow.hidden = isVa; };
    const updPwVis = (wIdx) => { const w = Math.round(wIdx); if (this.pwCell) this.pwCell.hidden = isPcmOnly || !(w === 1 || w === 4); };
    const updMorphVis = (fmIdx) => { if (this.morphCell) this.morphCell.hidden = isPcmOnly || Math.round(fmIdx) !== 4; };

    mountKitSegmented(row1, this.scope, this.bridge, {
      key: 'structure', label: t.structure, default: 0,
      choices: ROMPLER_STRUCTURES.map((l, i) => ({ label: l, value: i, disabled: isJv && i === 3 })),
    }, opts);

    const pSel = mountKitSegmented(row2, null, null, {
      key: '', label: t.partial, choices: ['P1', 'P2', 'P3', 'P4'], default: this.activePartial - 1,
    }, { ...opts, onParamInput: (_k, i) => { this.activePartial = Number(i) + 1; this.render(); this.sync(this.bridge.getState?.() || {}); } });
    this.scope.register('', pSel.control);

    const enWrap = document.createElement('div'); enWrap.dataset.el = 'p-enabled';
    const srcWrap = document.createElement('div'); srcWrap.dataset.el = 'p-src';
    row3.append(enWrap, srcWrap);
    mountKitToggle(enWrap, this.scope, this.bridge, { key: `${pPrefix}.enabled`, label: t.active, default: this.activePartial === 1 ? 1 : 0 }, opts);
    mountKitSegmented(srcWrap, this.scope, this.bridge, {
      key: `${pPrefix}.source`, label: t.source, default: isPcmOnly ? 1 : 2,
      choices: ROMPLER_SOURCES.map((l, i) => ({ label: l, value: i, disabled: isPcmOnly && i !== 1 })),
    }, { ...opts, onParamInput: (k, v, s) => { applySrcVis(v); this.onParamInput?.(k, v, s); } });
    this.scope.keyMap.get(`${pPrefix}.source`)?.push({ setter: (v) => applySrcVis(v) });

    mountKitSegmented(vaRow, this.scope, this.bridge, {
      key: `${pPrefix}.wave`, label: t.vaWave, choices: ROMPLER_VA_WAVES, default: 0,
    }, { ...opts, onParamInput: (_k, v) => updPwVis(v) });
    this.scope.keyMap.get(`${pPrefix}.wave`)?.push({ setter: (v) => updPwVis(v) });

    this.wavePicker = new RomplerWavePicker(pcmWave, this.bridge, { locale: this.locale, targetKind: 'partial_wave', targetIndex: this.activePartial - 1 });
    mountKitToggle(pcmTogs, this.scope, this.bridge, { key: `${pPrefix}.oneShot`, label: t.oneShot, default: 0 }, opts);
    mountKitToggle(pcmTogs, this.scope, this.bridge, { key: `${pPrefix}.pingPong`, label: t.pingPong, default: 0 }, opts);

    const cTon = createKitCard(g1, { id: 'rompler-tone', title: `${t.filterModel} & ${t.partialsSection} (P${this.activePartial})` });
    const fTop = document.createElement('div'); fTop.className = 'abd-kit-row';
    const fModW = document.createElement('div'); fModW.dataset.el = 'p-fmodel';
    const fModeW = document.createElement('div'); fModeW.dataset.el = 'p-fmode';
    fTop.append(fModW, fModeW);
    cTon.bodyEl.appendChild(fTop);

    mountKitSegmented(fModW, this.scope, this.bridge, {
      key: `${pPrefix}.filterModel`, label: t.filterModel, default: (isJv || isD70) ? 1 : 5,
      choices: ROMPLER_FILTER_MODELS.map((l, i) => ({ label: l, value: i, disabled: (isJv || isD70) && i !== 1 })),
    }, { ...opts, onParamInput: (_k, v) => updMorphVis(v) });
    this.scope.keyMap.get(`${pPrefix}.filterModel`)?.push({ setter: (v) => updMorphVis(v) });
    mountKitSegmented(fModeW, this.scope, this.bridge, { key: `${pPrefix}.filterMode`, label: t.filterMode, choices: ROMPLER_FILTER_MODES, default: 0 }, opts);

    const subOsc = createKitSubCard(cTon.bodyEl, { id: 'rompler-osc', title: this.locale === 'es' ? 'Osc & Tono' : 'Osc & Tone' });
    subOsc.bodyEl.dataset.el = 'osc-knobs';
    for (const [sfx, sp] of OSC_KNOBS) {
      const { cell } = mountKitKnob(subOsc.bodyEl, this.scope, this.bridge, { ...sp, key: `${pPrefix}.${sfx}` }, { ...opts, size: 'sm' });
      if (sfx === 'pw') this.pwCell = cell;
    }
    if (isD70) {
      mountKitKnob(subOsc.bodyEl, this.scope, this.bridge, { ...ROMPLER_PARAM_SPECS.altStart, key: `${pPrefix}.altStart` }, { ...opts, size: 'sm' });
      mountKitKnob(subOsc.bodyEl, this.scope, this.bridge, { ...ROMPLER_PARAM_SPECS.loopTune, key: `${pPrefix}.loopTune` }, { ...opts, size: 'sm' });
    }

    const cFlt = createKitCard(g2, { id: 'rompler-flt', title: this.locale === 'es' ? 'Filtro 1 & Prof. Envolventes' : 'Filter 1 & Env Depths' });
    cFlt.bodyEl.dataset.el = 'filt-knobs';
    for (const [sfx, sp] of FILT_KNOBS) {
      const { cell } = mountKitKnob(cFlt.bodyEl, this.scope, this.bridge, { ...sp, key: `${pPrefix}.${sfx}` }, { ...opts, size: 'sm' });
      if (sfx === 'morph') this.morphCell = cell;
    }

    const cEnv = createKitCard(g2, { id: 'rompler-env', title: `${this.locale === 'es' ? 'Envolventes P' : 'Envelopes P'}${this.activePartial}`, hasHeaderActions: true });
    cEnv.actionsEl.dataset.el = 'env-tabs';
    cEnv.bodyEl.dataset.el = 'env-knobs';
    const envSeg = mountKitSegmented(cEnv.actionsEl, null, null, {
      key: '', choices: [t.envAmp, t.envFlt, t.envPit], default: Math.max(0, ENV_KINDS.indexOf(this.activeEnv)),
    }, { ...opts, onParamInput: (_k, i) => { this.activeEnv = ENV_KINDS[Number(i)] || 'amp'; this.renderEnvKnobs(); this.sync(this.bridge.getState?.() || {}); } });
    this.scope.register('', envSeg.control);

    this.renderEnvKnobs();
    applySrcVis(isPcmOnly ? 1 : (this.bridge.getParam?.(`${pPrefix}.source`) ?? 2));
    updPwVis(this.bridge.getParam?.(`${pPrefix}.wave`) ?? 0);
    updMorphVis(this.bridge.getParam?.(`${pPrefix}.filterModel`) ?? ((isJv || isD70) ? 1 : 5));
  }

  renderEnvKnobs() {
    this.envScope.destroy();
    const host = this.paneEl.querySelector('[data-el="env-knobs"]');
    if (!host) return;
    host.replaceChildren();
    const pPrefix = `p${this.activePartial}`;
    for (const [sub, sp] of ENV_SUBKEYS) {
      mountKitKnob(host, this.envScope, this.bridge, { ...sp, key: `${pPrefix}.${this.activeEnv}.${sub}` }, { locale: this.locale, context: this.context, size: 'xs' });
    }
    mountKitToggle(host, this.envScope, this.bridge, { key: `${pPrefix}.${this.activeEnv}.useRomLut`, label: 'ROM LUT', default: 0 }, { locale: this.locale, context: this.context });
  }

  sync(state = {}) {
    this.scope.sync(state, this.bridge);
    this.envScope.sync(state, this.bridge);
    this.paneEl.querySelectorAll('[data-el="partial-sel"] .abd-segmented__segment').forEach((seg, i) => {
      const key = `p${i + 1}.enabled`;
      const on = (Object.prototype.hasOwnProperty.call(state, key) ? state[key] : this.bridge.getParam?.(key)) >= 0.5;
      seg.dataset.enabled = on ? 'true' : 'false';
    });
  }

  syncMeta(patchMeta) { const pt = patchMeta?.partials?.[this.activePartial - 1]; if (pt) this.wavePicker?.setMeta(pt); }
  setParamVisual(key, value) { this.scope.setParamVisual(key, value); this.envScope.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); this.envScope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); }

  destroy() {
    this.wavePicker?.destroy(); this.wavePicker = null;
    this.envScope.destroy();
    this.scope.destroy();
  }
}
