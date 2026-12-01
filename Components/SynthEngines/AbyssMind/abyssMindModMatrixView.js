/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindModMatrixView.js
 * Host-agnostic 8/32-bus Modulation Matrix view powered by shared ModMatrix v2.
 * Strictly < 110 lines. 0 window.__JUCE__ calls.
 */

import modMatrixContract from '../../../Contracts/abdeep_modulation_matrix.json' with { type: 'json' };
import { ModMatrix } from '../../ModMatrix/index.js';
import { safeSetBridgeParam } from '../../UnitKit/index.js';

const SOURCES = Array.isArray(modMatrixContract?.sources) && modMatrixContract.sources.length
  ? modMatrixContract.sources
  : [{ label: 'None', category: 'none' }, { label: 'LFO 1', category: 'lfo' }, { label: 'LFO 2', category: 'lfo' }, { label: 'Env 2', category: 'envelope' }];

const DESTINATIONS = Array.isArray(modMatrixContract?.destinations) && modMatrixContract.destinations.length
  ? modMatrixContract.destinations.slice(0, 74)
  : [{ label: 'None', category: 'none', parameterId: null }, { label: 'VCF Frequency' }, { label: 'VCF Resonance' }];

export class AbyssMindModMatrixView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.slotCount = Number(options.slots) > 8 ? Number(options.slots) : 8;
    this.slots = Array.from({ length: this.slotCount }, () => ({ source: 0, depth: 0, destination: 0 }));

    this.el = document.createElement('div');
    this.el.className = 'abyssmind-mod-matrix';
    if (this.container) this.container.appendChild(this.el);

    this.matrix = new ModMatrix(this.el, {
      contract: { ...modMatrixContract, slots: this.slotCount, sources: SOURCES, destinations: DESTINATIONS },
      slots: this.slotCount,
      visibleSlots: 8,
      editable: true,
      depthMode: 'bipolar128',
      showGraphToggle: options.showGraphToggle ?? true,
      rowClassName: 'abyssmind-mod-row',
      locale: this.locale,
      onRouteChange: (slotIdx, route) => {
        this.slots[slotIdx] = { source: route.source, depth: route.depth, destination: route.destination };
        this._emitSlot(slotIdx);
      },
      onReset: () => this.reset(),
    });
    this.matrix.paint(this.slots);
  }

  _emitSlot(slotIdx) {
    const slot = this.slots[slotIdx];
    if (!slot) return;
    if (typeof this.bridge?.setModMatrixSlot === 'function') {
      this.bridge.setModMatrixSlot(slotIdx, { ...slot });
      return;
    }
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.source`, slot.source);
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.depth`, slot.depth);
    safeSetBridgeParam(this.bridge, `mod.${slotIdx}.destination`, slot.destination);
  }

  sync(state = {}) {
    const incoming = Array.isArray(state?.modMatrix) ? state.modMatrix : null;
    for (let i = 0; i < this.slotCount; i++) {
      const src = incoming?.[i]?.source ?? state?.[`mod.${i}.source`] ?? this.slots[i].source;
      const depth = incoming?.[i]?.depth ?? state?.[`mod.${i}.depth`] ?? this.slots[i].depth;
      const dst = incoming?.[i]?.destination ?? state?.[`mod.${i}.destination`] ?? this.slots[i].destination;
      this.slots[i] = { source: Number(src) || 0, depth: Number(depth) || 0, destination: Number(dst) || 0 };
    }
    this.matrix.paint(this.slots);
  }

  setLive(contributions = {}) {
    this.matrix.setLive(contributions);
  }

  setViewMode(mode) {
    this.matrix.setViewMode(mode);
  }

  setPage(pageIndex) {
    this.matrix.setPage(pageIndex);
  }

  reset() {
    for (let i = 0; i < this.slotCount; i++) {
      this.slots[i] = { source: 0, depth: 0, destination: 0 };
      this._emitSlot(i);
    }
    this.matrix.paint(this.slots);
  }

  destroy() {
    this.matrix.destroy();
    this.el.remove();
  }
}
