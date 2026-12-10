/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusModMatrixView.js
 * Access Virus C 6-slot (9-route) Modulation Matrix powered by shared ModMatrix v2.
 * Maps Virus SysEx/byte indices directly (byte_192..206 & byte_231..239). Strictly < 120 lines.
 */

import { ModMatrix } from '../../ModMatrix/index.js';
import { safeSetBridgeParam } from '../../UnitKit/index.js';

export const VIRUS_MOD_SOURCES = Object.freeze([
  { id: 0, label: 'Off', category: 'none' }, { id: 1, label: 'Pitch Bend', category: 'performance' },
  { id: 2, label: 'Aftertouch', category: 'performance' }, { id: 3, label: 'Mod Wheel', category: 'performance' },
  { id: 19, label: 'Amp Env', category: 'envelope' }, { id: 20, label: 'Filter Env', category: 'envelope' },
  { id: 21, label: 'LFO 1', category: 'lfo' }, { id: 22, label: 'LFO 2', category: 'lfo' },
  { id: 23, label: 'LFO 3', category: 'lfo' }, { id: 24, label: 'Velocity', category: 'performance' },
  { id: 25, label: 'Keyfollow', category: 'performance' }, { id: 26, label: 'Gate', category: 'envelope' },
]);

export const VIRUS_MOD_DESTS = Object.freeze([
  { id: 0, label: 'Off', category: 'none', parameterId: null },
  { id: 1, label: 'Patch Volume', category: 'envelope' }, { id: 3, label: 'Panorama', category: 'envelope' },
  { id: 6, label: 'Osc1 Shape', category: 'osc' }, { id: 7, label: 'Osc1 PW', category: 'osc' },
  { id: 9, label: 'Osc1 Pitch', category: 'osc' }, { id: 10, label: 'Osc 1+2 Pitch', category: 'osc' },
  { id: 11, label: 'Osc2 Shape', category: 'osc' }, { id: 12, label: 'Osc2 PW', category: 'osc' },
  { id: 14, label: 'Osc2 Pitch', category: 'osc' }, { id: 15, label: 'Osc2 Detune', category: 'osc' },
  { id: 16, label: 'Osc2 FM Amt', category: 'osc' }, { id: 17, label: 'Osc3 Pitch', category: 'osc' },
  { id: 18, label: 'Sub Vol', category: 'osc' }, { id: 19, label: 'Noise Vol', category: 'osc' },
  { id: 20, label: 'Osc Balance', category: 'osc' }, { id: 21, label: 'Ring Mod', category: 'osc' },
  { id: 24, label: 'Filter1 Cutoff', category: 'filter' }, { id: 25, label: 'Filter2 Cutoff', category: 'filter' },
  { id: 26, label: 'Filter1 Reso', category: 'filter' }, { id: 27, label: 'Filter2 Reso', category: 'filter' },
  { id: 28, label: 'Filter1 Env', category: 'filter' }, { id: 29, label: 'Filter2 Env', category: 'filter' },
  { id: 30, label: 'Filter Bal', category: 'filter' },
]);

const VIRUS_SLOTS = Object.freeze([
  { srcByte: 192, dstByte: 193, amtByte: 194, siblings: [] },
  { srcByte: 195, dstByte: 196, amtByte: 197, siblings: [2] },
  { srcByte: 195, dstByte: 198, amtByte: 199, siblings: [1] },
  { srcByte: 200, dstByte: 201, amtByte: 202, siblings: [4, 5] },
  { srcByte: 200, dstByte: 203, amtByte: 204, siblings: [3, 5] },
  { srcByte: 200, dstByte: 205, amtByte: 206, siblings: [3, 4] },
  { srcByte: 231, dstByte: 232, amtByte: 233, siblings: [] },
  { srcByte: 234, dstByte: 235, amtByte: 236, siblings: [] },
  { srcByte: 237, dstByte: 238, amtByte: 239, siblings: [] },
]);

const srcIdxById = new Map(VIRUS_MOD_SOURCES.map((s, i) => [s.id, i]));
const dstIdxById = new Map(VIRUS_MOD_DESTS.map((d, i) => [d.id, i]));

export class MikroViusModMatrixView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.routes = Array.from({ length: VIRUS_SLOTS.length }, () => ({ source: 0, depth: 0, destination: 0 }));
    this.el = document.createElement('div');
    this.el.className = 'mikrovius-mod-matrix';
    if (this.container) this.container.appendChild(this.el);

    this.matrix = new ModMatrix(this.el, {
      contract: { slots: VIRUS_SLOTS.length, sources: VIRUS_MOD_SOURCES, destinations: VIRUS_MOD_DESTS },
      slots: VIRUS_SLOTS.length,
      visibleSlots: VIRUS_SLOTS.length,
      editable: true,
      depthMode: 'bipolar128',
      depthRange: { min: -64, max: 63 },
      showGraphToggle: options.showGraphToggle ?? true,
      locale: this.locale,
      onRouteChange: (slotIdx, route) => {
        this.routes[slotIdx] = { source: route.source, depth: route.depth, destination: route.destination };
        const slot = VIRUS_SLOTS[slotIdx];
        if (slot?.siblings?.length) {
          for (const sib of slot.siblings) this.routes[sib] = { ...this.routes[sib], source: route.source };
        }
        this.#emitSlot(slotIdx);
        if (slot?.siblings?.length) this.matrix.paint(this.routes);
      },
      onReset: () => this.reset(),
    });
    this.matrix.paint(this.routes);
  }

  #emitSlot(slotIdx) {
    const slot = VIRUS_SLOTS[slotIdx], r = this.routes[slotIdx];
    if (!slot || !r) return;
    const srcId = VIRUS_MOD_SOURCES[r.source]?.id ?? 0;
    const dstId = VIRUS_MOD_DESTS[r.destination]?.id ?? 0;
    const amtByte = Math.max(0, Math.min(127, Math.round((Number(r.depth) || 0) + 64)));
    safeSetBridgeParam(this.bridge, `byte_${slot.srcByte}`, srcId);
    safeSetBridgeParam(this.bridge, `byte_${slot.dstByte}`, dstId);
    safeSetBridgeParam(this.bridge, `byte_${slot.amtByte}`, amtByte);
  }

  sync(state = {}) {
    for (let i = 0; i < VIRUS_SLOTS.length; i++) {
      const s = VIRUS_SLOTS[i];
      const srcByte = state[`byte_${s.srcByte}`] ?? this.bridge?.getParam?.(`byte_${s.srcByte}`);
      const dstByte = state[`byte_${s.dstByte}`] ?? this.bridge?.getParam?.(`byte_${s.dstByte}`);
      const amtByte = state[`byte_${s.amtByte}`] ?? this.bridge?.getParam?.(`byte_${s.amtByte}`);
      const source = srcIdxById.get(Math.round(Number(srcByte) || 0)) ?? 0;
      const destination = dstIdxById.get(Math.round(Number(dstByte) || 0)) ?? 0;
      const depth = Number.isFinite(Number(amtByte)) ? Math.max(-64, Math.min(63, Math.round(Number(amtByte)) - 64)) : 0;
      this.routes[i] = { source, depth, destination };
    }
    this.matrix.paint(this.routes);
  }

  reset() {
    for (let i = 0; i < VIRUS_SLOTS.length; i++) {
      this.routes[i] = { source: 0, depth: 0, destination: 0 };
      this.#emitSlot(i);
    }
    this.matrix.paint(this.routes);
  }

  destroy() {
    this.matrix.destroy();
    this.el.remove();
  }
}
