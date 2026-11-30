/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindModMatrixView.js
 * Host-agnostic 8-bus Modulation Matrix view fed by abdeep_modulation_matrix.json.
 * Strictly < 200 lines. 0 window.__JUCE__ calls.
 */

import modMatrixContract from '../../../Contracts/abdeep_modulation_matrix.json' with { type: 'json' };
import { safeSetBridgeParam } from '../../UnitKit/index.js';

const SOURCES = Array.isArray(modMatrixContract?.sources) && modMatrixContract.sources.length
  ? modMatrixContract.sources.map((s, i) => ({ index: i, label: s.label || `Src ${i}` }))
  : [{ index: 0, label: 'None' }, { index: 7, label: 'LFO 1' }, { index: 8, label: 'LFO 2' }, { index: 10, label: 'Env 2' }];

const DESTINATIONS = Array.isArray(modMatrixContract?.destinations) && modMatrixContract.destinations.length
  ? modMatrixContract.destinations.slice(0, 74).map((d, i) => ({ index: i, label: d.label || `Dest ${i}` }))
  : [{ index: 0, label: 'None' }, { index: 19, label: 'VCF Frequency' }, { index: 20, label: 'VCF Resonance' }];

const BUS_COUNT = 8;

export class AbyssMindModMatrixView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.slots = Array.from({ length: BUS_COUNT }, () => ({ source: 0, depth: 0, destination: 0 }));
    this.rows = [];

    this.el = document.createElement('div');
    this.el.className = 'abyssmind-mod-matrix';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  _emitSlot(slotIdx) {
    const slot = this.slots[slotIdx];
    if (typeof this.bridge?.setModMatrixSlot === 'function') {
      this.bridge.setModMatrixSlot(slotIdx, { ...slot });
      return;
    }
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.source`, slot.source);
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.depth`, slot.depth);
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.destination`, slot.destination);
  }

  _updateRowVisual(slotIdx) {
    const r = this.rows[slotIdx];
    const s = this.slots[slotIdx];
    if (!r || !s) return;
    const v = Number(s.depth) || 0;
    const active = Number(s.source) !== 0 && Number(s.destination) !== 0 && v !== 0;
    r.rowEl.classList.toggle('is-active', active);
    r.depthVal.textContent = v > 0 ? `+${v}` : String(v);

    if (v >= 0) {
      r.fillEl.style.left = '50%';
      r.fillEl.style.width = `${(v / 127) * 50}%`;
    } else {
      const pct = (Math.abs(v) / 128) * 50;
      r.fillEl.style.left = `${50 - pct}%`;
      r.fillEl.style.width = `${pct}%`;
    }
  }

  render() {
    this.el.replaceChildren();
    this.rows = [];
    const es = this.locale === 'es';
    const srcOpts = SOURCES.map((s) => `<option value="${s.index}">${s.label}</option>`).join('');
    const dstOpts = DESTINATIONS.map((d) => `<option value="${d.index}">${d.label}</option>`).join('');

    const hdr = document.createElement('div');
    hdr.className = 'abyssmind-mod-hdr';
    hdr.innerHTML = `<span>Bus</span><span>${es ? 'Origen' : 'Source'}</span>`
      + `<span class="abyssmind-mod-hdr-depth"><span>${es ? 'Profundidad' : 'Depth'}</span><button type="button" class="btn btn-xs btn-outline abyssmind-mod-reset" data-el="mod-reset">Reset</button></span>`
      + `<span>${es ? 'Destino' : 'Destination'}</span>`;
    hdr.querySelector('[data-el="mod-reset"]')?.addEventListener('click', () => this.reset());
    this.el.appendChild(hdr);

    for (let i = 0; i < BUS_COUNT; i++) {
      const row = document.createElement('div');
      row.className = 'abyssmind-mod-row';
      row.dataset.bus = String(i);
      row.innerHTML = `<span class="abyssmind-mod-bus">#${i + 1}</span>`
        + `<select class="abd-engine-select" data-field="source" aria-label="Bus ${i + 1} Source">${srcOpts}</select>`
        + `<div class="abyssmind-mod-depth-wrap">`
        + `<div class="abyssmind-bipolar-wrap"><div class="abyssmind-bipolar-track"><div class="abyssmind-bipolar-center"></div><div class="abyssmind-bipolar-fill" data-field="fill"></div></div><input type="range" class="abyssmind-mod-depth" data-field="depth" min="-128" max="127" step="1" value="0" aria-label="Bus ${i + 1} Depth"></div>`
        + `<span class="abyssmind-mod-val" data-field="depthVal">0</span></div>`
        + `<select class="abd-engine-select" data-field="destination" aria-label="Bus ${i + 1} Destination">${dstOpts}</select>`;

      const srcSel = row.querySelector('[data-field="source"]');
      const depthInp = row.querySelector('[data-field="depth"]');
      const depthVal = row.querySelector('[data-field="depthVal"]');
      const fillEl = row.querySelector('[data-field="fill"]');
      const dstSel = row.querySelector('[data-field="destination"]');

      srcSel.addEventListener('change', () => { this.slots[i].source = Number(srcSel.value) || 0; this._updateRowVisual(i); this._emitSlot(i); });
      dstSel.addEventListener('change', () => { this.slots[i].destination = Number(dstSel.value) || 0; this._updateRowVisual(i); this._emitSlot(i); });
      depthInp.addEventListener('input', () => {
        this.slots[i].depth = Number(depthInp.value) || 0;
        this._updateRowVisual(i);
        this._emitSlot(i);
      });

      this.rows.push({ rowEl: row, srcSel, depthInp, depthVal, fillEl, dstSel });
      this._updateRowVisual(i);
      this.el.appendChild(row);
    }
  }

  sync(state = {}) {
    const incoming = Array.isArray(state?.modMatrix) ? state.modMatrix : null;
    for (let i = 0; i < BUS_COUNT; i++) {
      const src = incoming?.[i]?.source ?? state?.[`mod.${i}.source`] ?? this.slots[i].source;
      const depth = incoming?.[i]?.depth ?? state?.[`mod.${i}.depth`] ?? this.slots[i].depth;
      const dst = incoming?.[i]?.destination ?? state?.[`mod.${i}.destination`] ?? this.slots[i].destination;
      this.slots[i] = { source: Number(src) || 0, depth: Number(depth) || 0, destination: Number(dst) || 0 };
      const r = this.rows[i];
      if (!r) continue;
      r.srcSel.value = String(this.slots[i].source);
      r.dstSel.value = String(this.slots[i].destination);
      r.depthInp.value = String(this.slots[i].depth);
      this._updateRowVisual(i);
    }
  }

  reset() {
    for (let i = 0; i < BUS_COUNT; i++) {
      this.slots[i] = { source: 0, depth: 0, destination: 0 };
      this._emitSlot(i);
    }
    this.sync({});
  }

  destroy() {
    this.el.remove();
    this.rows = [];
  }
}
