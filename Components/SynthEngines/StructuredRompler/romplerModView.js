/**
 * ABDShared — Components/SynthEngines/StructuredRompler/romplerModView.js
 * Chromatic: Vector 2D XYPad & Glide + Series Filter 2 + Voice LFO 1/2 sobre UnitKit.
 * Drum Kit: Clean Kit Master Filter & Drive (VCF 2), ocultando Vector y LFOs cromáticos.
 * Strictly < 200 lines. 0 overrides (hereda contexto 'ms2000').
 */

import { XYPad } from '../../xypad.js';
import {
  UnitBindingScope,
  createKitCard,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import {
  ROMPLER_FILTER_MODELS, ROMPLER_FILTER_MODES, ROMPLER_I18N,
  ROMPLER_LFO1_TARGETS, ROMPLER_LFO2_TARGETS, ROMPLER_LFO_SHAPES,
  ROMPLER_LFO_TRIGGERS, ROMPLER_PARAM_SPECS,
} from './romplerParamSpecs.js';

const toPad = (v) => (Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0)) + 1) * 0.5;
const fromPad = (n) => Math.max(-1, Math.min(1, n * 2 - 1));

export class RomplerModView {
  constructor(paneEl, bridge, options = {}) {
    this.paneEl = paneEl;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || bridge.getDescriptor?.()?.typeId || 'structured_rompler', options);
    this.isDrumMode = Boolean(options.isDrumMode);
    this.vecX = 0;
    this.vecY = 0;
    this.xyPad = null;
    this.f2MorphCell = null;
    this.onParamInput = options.onParamInput;
    this.scope = new UnitBindingScope();
    this.render();
  }

  setDrumMode(isDrum) {
    this.isDrumMode = Boolean(isDrum);
    this.applyDrumVisibility();
  }

  applyDrumVisibility() {
    const t = ROMPLER_I18N[this.locale] || ROMPLER_I18N.en;
    const vecWrap = this.paneEl.querySelector('[data-el="chrom-vec-wrap"]');
    const lfosWrap = this.paneEl.querySelector('[data-el="chrom-lfos-wrap"]');
    const vcfTitle = this.paneEl.querySelector('[data-el="vcf2-title"]');
    if (vecWrap) vecWrap.hidden = this.isDrumMode;
    if (lfosWrap) lfosWrap.hidden = this.isDrumMode;
    if (vcfTitle) vcfTitle.textContent = this.isDrumMode ? t.kitFilterTitle : t.vcf2;
  }

  render() {
    this.destroy();
    const t = ROMPLER_I18N[this.locale] || ROMPLER_I18N.en;
    const opts = { locale: this.locale, context: this.context, onParamInput: this.onParamInput };
    this.paneEl.innerHTML = `<div class="abd-kit-pane-body"><div class="abd-kit-grid-2" data-el="g1"></div><div class="abd-kit-grid-2" data-el="chrom-lfos-wrap"></div></div>`;
    const g1 = this.paneEl.querySelector('[data-el="g1"]');
    const g2 = this.paneEl.querySelector('[data-el="chrom-lfos-wrap"]');

    const cVec = createKitCard(g1, { id: 'rompler-vec', title: t.vectorGlide, hasHeaderActions: true });
    cVec.cardEl.dataset.el = 'chrom-vec-wrap';
    cVec.actionsEl.innerHTML = `<button type="button" class="btn btn-xs btn-outline" data-act="enable-vec" hidden>${t.activateVector}</button>`;
    const xyRow = document.createElement('div'); xyRow.className = 'abd-kit-row';
    const xyHost = document.createElement('div'); xyHost.dataset.el = 'vec-xy';
    const glideHost = document.createElement('div'); glideHost.className = 'abd-kit-row'; glideHost.dataset.el = 'vec-glide';
    const hint = document.createElement('div'); hint.className = 'abd-kit-label'; hint.dataset.el = 'vec-hint'; hint.textContent = t.vectorHint;
    xyRow.append(xyHost, glideHost);
    cVec.bodyEl.append(xyRow, hint);

    this.xyPad = new XYPad(xyHost, {
      x: 0.5, y: 0.5, width: 128, height: 128, step: 0.05, ariaLabel: t.vectorPad,
      corners: ['P3', 'P4', 'P1', 'P2'],
      onDragStart: () => { this.bridge.beginGesture?.('vector.x'); this.bridge.beginGesture?.('vector.y'); },
      onDragEnd: () => { this.bridge.endGesture?.('vector.x'); this.bridge.endGesture?.('vector.y'); },
      onChange: ({ x, y }) => {
        const nextX = fromPad(x);
        const nextY = fromPad(y);
        this.vecX = nextX;
        this.vecY = nextY;
        this.bridge.setParam('vector.x', nextX);
        this.bridge.setParam('vector.y', nextY);
      },
    });
    this.scope.register('vector.x', null, (v) => {
      this.vecX = v;
      if (!this.xyPad?._dragging) this.xyPad?.setValue({ x: toPad(this.vecX), y: toPad(this.vecY) });
    });
    this.scope.register('vector.y', null, (v) => {
      this.vecY = v;
      if (!this.xyPad?._dragging) this.xyPad?.setValue({ x: toPad(this.vecX), y: toPad(this.vecY) });
    });
    cVec.actionsEl.querySelector('[data-act="enable-vec"]')?.addEventListener('click', () => {
      this.bridge.setParam('structure', 3);
      this.updateVectorBanner(3);
    });

    mountKitToggle(glideHost, this.scope, this.bridge, { key: 'porta.enabled', label: t.glide, default: 0 }, opts);
    mountKitToggle(glideHost, this.scope, this.bridge, { key: 'porta.legato', label: t.legato, default: 1 }, opts);
    mountKitKnob(glideHost, this.scope, this.bridge, { ...ROMPLER_PARAM_SPECS.portaTimeMs, key: 'porta.timeMs' }, { ...opts, size: 'sm' });

    const updateMorphVis = (m) => { if (this.f2MorphCell) this.f2MorphCell.hidden = Math.round(m) !== 4; };
    const cVcf2 = createKitCard(g1, { id: 'rompler-vcf2', title: t.vcf2 });
    cVcf2.cardEl.dataset.el = 'vcf2-card';
    cVcf2.titleEl.dataset.el = 'vcf2-title';
    const f2Top = document.createElement('div'); f2Top.className = 'abd-kit-row';
    const f2Knobs = document.createElement('div'); f2Knobs.className = 'abd-kit-controls';
    cVcf2.bodyEl.append(f2Top, f2Knobs);

    mountKitToggle(f2Top, this.scope, this.bridge, { key: 'filter2.enabled', label: t.active, default: 0 }, opts);
    mountKitSegmented(f2Top, this.scope, this.bridge, { key: 'filter2.mode', label: t.filterMode, choices: ROMPLER_FILTER_MODES, default: 1 }, opts);
    mountKitSegmented(f2Top, this.scope, this.bridge, {
      key: 'filter2.model', label: t.filterModel, choices: ROMPLER_FILTER_MODELS, default: 0,
    }, { ...opts, onParamInput: (_k, v) => updateMorphVis(v) });
    this.scope.keyMap.get('filter2.model')?.push({ setter: (v) => updateMorphVis(v) });

    for (const [k, s] of [['filter2.cutoffHz', ROMPLER_PARAM_SPECS.cutoffHz], ['filter2.resonance', ROMPLER_PARAM_SPECS.resonance], ['filter2.morph', ROMPLER_PARAM_SPECS.morph], ['filter2.drive', ROMPLER_PARAM_SPECS.drive]]) {
      const { cell } = mountKitKnob(f2Knobs, this.scope, this.bridge, { ...s, key: k }, { ...opts, size: 'sm' });
      if (k === 'filter2.morph') this.f2MorphCell = cell;
    }

    for (const n of [1, 2]) {
      const cLfo = createKitCard(g2, { id: `rompler-lfo${n}`, title: n === 1 ? t.lfo1 : t.lfo2 });
      const shRow = document.createElement('div'); shRow.className = 'abd-kit-row';
      const metaRow = document.createElement('div'); metaRow.className = 'abd-kit-row';
      const kRow = document.createElement('div'); kRow.className = 'abd-kit-controls';
      cLfo.bodyEl.append(shRow, metaRow, kRow);

      mountKitSegmented(shRow, this.scope, this.bridge, { key: `lfo${n}.shape`, choices: ROMPLER_LFO_SHAPES, default: n === 1 ? 0 : 1 }, opts);
      mountKitToggle(metaRow, this.scope, this.bridge, { key: `lfo${n}.sync`, label: t.sync, default: 0 }, opts);
      mountKitSegmented(metaRow, this.scope, this.bridge, { key: `lfo${n}.target`, label: t.target, choices: n === 1 ? ROMPLER_LFO1_TARGETS : ROMPLER_LFO2_TARGETS, default: 0 }, opts);
      mountKitSegmented(metaRow, this.scope, this.bridge, { key: `lfo${n}.trigger`, label: t.trigger, choices: ROMPLER_LFO_TRIGGERS, default: 0 }, opts);
      for (const [sub, s] of [['rate', ROMPLER_PARAM_SPECS.lfoRate], ['depth', ROMPLER_PARAM_SPECS.lfoDepth], ['delayMs', ROMPLER_PARAM_SPECS.lfoDelayMs]]) {
        mountKitKnob(kRow, this.scope, this.bridge, { ...s, key: `lfo${n}.${sub}` }, { ...opts, size: 'sm' });
      }
    }

    this.applyDrumVisibility();
    updateMorphVis(this.bridge.getParam?.('filter2.model') ?? 0);
  }

  updateVectorBanner(structureVal) {
    const isVec = Math.round(structureVal) === 3;
    const btn = this.paneEl.querySelector('[data-act="enable-vec"]');
    const hint = this.paneEl.querySelector('[data-el="vec-hint"]');
    if (btn) btn.hidden = isVec;
    if (hint) hint.hidden = isVec;
  }

  sync(state = {}) {
    this.scope.sync(state, this.bridge);
    const st = Object.prototype.hasOwnProperty.call(state, 'structure') ? state.structure : (this.bridge.getParam?.('structure') ?? 0);
    this.updateVectorBanner(st);
  }

  setParamVisual(key, value) { this.scope.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); }

  destroy() {
    this.scope.destroy();
    this.xyPad = null;
  }
}
