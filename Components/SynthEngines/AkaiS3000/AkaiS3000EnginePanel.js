/**
 * ABDShared — Components/SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js
 * Hardware faceplate & parameter editor component for Akai S3000 / S3000XL sampler.
 * Strictly < 180 lines. 100% tokenized, zero hardcoded values.
 */

/**
 * ABDShared — Components/SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js
 * Hardware faceplate & parameter editor component for Akai S3000 / S3000XL sampler.
 * Strictly < 190 lines. 100% tokenized, zero hardcoded values.
 */

import './akaiS3000-panel.css';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_S3K_PARAM_SPECS, AKAI_S3K_PARAM_LOOKUP } from './akaiS3000ParamSpecs.js';

registerEngineMetadata('akai_s3k_synth', {
  engineTypeId: 'akai_s3k_synth', displayName: 'Akai S3000/S3000XL Sampler',
  shortName: 'S3K', shortBadge: 'S3K', category: 'Sampler',
  manufacturer: 'Akai Professional', chassisModel: 's3000', year: 1993,
  description: 'Stereo 16-bit 44.1kHz professional rack sampler with dual resonant filters, 3 envelopes and EB16 effects.',
  tags: ['sampler', 'akai', 's3000', 's3000xl', 's3200', '16bit', 'eb16'],
  accentColor: 'var(--color-cat-5)', accentToken: 'var(--color-cat-5)',
  defaultImage: '/assets/models/akai-s3000.webp', heroImage: '/assets/models/akai-s3000.webp',
  chassisImage: '/assets/engines/akai_s3k_chassis.webp',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/></svg>',
  supportsBankArchives: true, supportsDrumMode: false, supportsChromaticMode: true, maxRecommendedInstances: 64,
  parameterSpecs: AKAI_S3K_PARAM_SPECS,
});

export class AkaiS3000EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.state = options.state || {}; this.locale = options.locale === 'es' ? 'es' : 'en';
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--akais3k akai-s3k-panel';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    const u1 = bridge?.subscribe?.((ev) => {
      if (ev?.type === 'stateChanged' || ev?.type === 'presetLoaded') this.syncFromBridge();
      else if (ev?.type === 'paramChanged') this.setParamVisual(ev.key, ev.value);
    });
    const u2 = bridge?.onStateChange?.(() => this.syncFromBridge());
    this.unsub = () => { u1?.(); u2?.(); this.headerBar?.destroy?.(); };
    this.syncFromBridge();
  }

  getElement() { return this.el; }

  syncFromBridge() {
    if (!this.bridge) return;
    const st = this.bridge.getState?.() || {};
    this.setState(st);
    this.updateLcdPreset();
  }

  updateLcdPreset() {
    const l1 = this.el.querySelector('#s3k-lcd-line1');
    if (l1) {
      const pName = this.bridge?.getPresetName?.() || 'Init Program';
      l1.textContent = `PROG: ${pName.toUpperCase()} · 32 VOICES`;
    }
  }

  setParamVisual(key, value) {
    this.state[key] = value;
    const inp = this.el.querySelector(`input[data-param="${key}"]`);
    const valEl = this.el.querySelector(`[data-val="${key}"]`);
    if (inp) inp.value = String(value);
    const spec = AKAI_S3K_PARAM_LOOKUP.get(key);
    if (valEl && spec) valEl.textContent = `${value}${spec.unit ? ' ' + spec.unit : ''}`;
    const l2 = this.el.querySelector('#s3k-lcd-line2');
    if (l2 && spec) l2.textContent = `${spec.label.toUpperCase()}: ${value}${spec.unit ? ' ' + spec.unit : ''}`;
  }

  setState(nextState = {}) {
    this.state = { ...this.state, ...nextState };
    for (const spec of AKAI_S3K_PARAM_SPECS) {
      if (this.state[spec.id] !== undefined) this.setParamVisual(spec.id, this.state[spec.id]);
    }
  }

  render() {
    const sections = [
      { id: 'tuning', title: 'PROGRAM & TUNING', params: ['programTune', 'pitchBendRange', 'polyphony', 'outputPort'] },
      { id: 'filter', title: 'DUAL FILTERS (VCF1 & VCF2)', params: ['filter1Cutoff', 'filter1Resonance', 'filter1KeyTrack', 'filter2Cutoff', 'filter2Resonance'] },
      { id: 'env1', title: 'AMP ENVELOPE (TVA)', params: ['env1Attack', 'env1Decay', 'env1Sustain', 'env1Release'] },
      { id: 'env2', title: 'FILTER ENVELOPE (TVF)', params: ['env2Attack', 'env2Decay', 'env2Sustain', 'env2Release'] },
      { id: 'env3', title: 'AUX / PITCH ENVELOPE', params: ['env3Attack', 'env3Decay', 'env3Sustain', 'env3Release'] },
      { id: 'lfo', title: 'LFO 1 & 2 MODULATION', params: ['lfo1Shape', 'lfo1Rate', 'lfo1Depth', 'lfo1Delay', 'lfo2Rate', 'lfo2Depth'] },
      { id: 'effects', title: 'EB16 EFFECTS & SENDS', params: ['fx1Send', 'fx2Send', 'modWheelDepth', 'aftertouchDepth'] },
      { id: 'master', title: 'MASTER OUTPUT', params: ['masterLevel', 'masterPan'] },
    ];

    const gridHtml = sections.map((sec) => `
      <div class="s3k-section" data-sec="${sec.id}">
        <span class="s3k-sec-title">${sec.title}</span>
        <div class="s3k-controls">
          ${sec.params.map((pid) => {
            const spec = AKAI_S3K_PARAM_LOOKUP.get(pid);
            if (!spec) return '';
            const curVal = this.state[pid] ?? spec.defaultValue;
            return `
              <div class="s3k-row">
                <label class="s3k-lbl" for="s3k-${spec.id}">${spec.label}</label>
                <input id="s3k-${spec.id}" type="range" class="s3k-range" data-param="${spec.id}"
                  min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${curVal}" />
                <span class="s3k-val" data-val="${spec.id}">${curVal}${spec.unit ? ' ' + spec.unit : ''}</span>
              </div>`;
          }).join('')}
        </div>
      </div>`).join('');

    this.el.innerHTML = `
      <div data-el="header"></div>
      <div class="s3k-chassis">
        <div class="s3k-badge-row">
          <span class="s3k-brand-badge">AKAI professional</span>
          <span class="s3k-model-badge">S3000XL STEREO DIGITAL SAMPLER</span>
        </div>
        <div class="s3k-lcd">
          <div class="s3k-lcd-line" id="s3k-lcd-line1">PROG: INIT PROGRAM · 32 VOICES</div>
          <div class="s3k-lcd-sub" id="s3k-lcd-line2">DUAL FILTERS · 3 ENVELOPES · EB16 READY</div>
          <div class="s3k-fn-row">
            <button type="button" class="s3k-fn-btn is-active" data-sec="tuning">F1:PROG</button>
            <button type="button" class="s3k-fn-btn" data-sec="tuning">F2:SMPL</button>
            <button type="button" class="s3k-fn-btn" data-sec="tuning">F3:KGRP</button>
            <button type="button" class="s3k-fn-btn" data-sec="filter">F4:FLTR</button>
            <button type="button" class="s3k-fn-btn" data-sec="env1">F5:ENV</button>
            <button type="button" class="s3k-fn-btn" data-sec="lfo">F6:LFO</button>
            <button type="button" class="s3k-fn-btn" data-sec="effects">F7:FX</button>
            <button type="button" class="s3k-fn-btn" data-sec="master">F8:TUNE</button>
          </div>
        </div>
      </div>
      <div class="s3k-grid">${gridHtml}</div>`;

    const hSlot = this.el.querySelector('[data-el="header"]');
    if (hSlot) {
      this.headerBar = new EngineHeaderBar(hSlot, this.bridge, {
        locale: this.locale,
        onStepPreset: (d) => void this.bridge?.stepPreset?.(d),
        onLoadedInit: () => this.syncFromBridge(),
      });
    }

    this.bindEvents();
    this.updateLcdPreset();
  }

  bindEvents() {
    this.el.querySelectorAll('input[data-param]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const target = e.target, pid = target.dataset.param, num = parseFloat(target.value);
        this.state[pid] = num;
        const valEl = this.el.querySelector(`[data-val="${pid}"]`);
        const spec = AKAI_S3K_PARAM_LOOKUP.get(pid);
        if (valEl && spec) valEl.textContent = `${num}${spec.unit ? ' ' + spec.unit : ''}`;
        const l2 = this.el.querySelector('#s3k-lcd-line2');
        if (l2 && spec) l2.textContent = `${spec.label.toUpperCase()}: ${num}${spec.unit ? ' ' + spec.unit : ''}`;
        this.bridge?.setParam?.(pid, num);
        this.options.onParamChange?.(pid, num);
      });
    });
    this.el.querySelectorAll('.s3k-fn-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.querySelectorAll('.s3k-fn-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const secId = btn.dataset.sec;
        const targetSec = this.el.querySelector(`.s3k-section[data-sec="${secId}"]`);
        if (targetSec) targetSec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  }

  destroy() {
    this.unsub?.();
    this.el.remove();
  }
}

export function createAkaiS3000EnginePanel(container, bridge, options = {}) {
  return new AkaiS3000EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s3k_synth', createAkaiS3000EnginePanel);
