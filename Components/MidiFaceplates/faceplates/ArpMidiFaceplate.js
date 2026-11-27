/**
 * ABDShared -- Components/MidiFaceplates/faceplates/ArpMidiFaceplate.js
 * Universal Modular Groove Arpeggiator Faceplate Component.
 * Strict line limit: < 200 lines. 100% tokenized.
 */

import { buildArpeggiatorHtml } from '../../Arpeggiator/grooveArpeggiatorViews.js';
import { DEFAULT_ARP_STATE, ARP_MOTIFS } from '../../Arpeggiator/grooveArpeggiatorContract.js';

export class ArpMidiFaceplate {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.partIndex = options.partIndex ?? bridge?.getPartIndex?.() ?? 0;
    this.locale = options.locale || 'es';
    this.state = {
      ...DEFAULT_ARP_STATE,
      enabled: bridge?.getParam?.('arpEnabled') ?? true,
      motif: bridge?.getParam?.('arpMotif') ?? 0,
      rate: bridge?.getParam?.('arpRate') ?? '1/16',
      octaves: bridge?.getParam?.('arpOctaves') ?? 1,
      gate: bridge?.getParam?.('arpGate') ?? 80,
      swing: bridge?.getParam?.('patternSwing') ?? 50,
      latch: bridge?.getParam?.('arpLatch') ?? 0,
    };
    this.mount();
  }

  mount() {
    this.container.innerHTML = `
      <div class="abd-arp-embedded-wrap">
        ${buildArpeggiatorHtml({ ...this.state, partIndex: this.partIndex }, this.locale)}
      </div>
    `;
    const head = this.container.querySelector('.abd-arp-head');
    if (head) head.style.display = 'none'; // Hide inner dialog header when embedded in faceplate chassis
    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelector('[data-act="toggle-power"]')?.addEventListener('click', () => {
      this.state.enabled = !this.state.enabled;
      this.bridge?.setParam?.('arpEnabled', this.state.enabled ? 1 : 0);
      this.mount();
    });

    this.container.querySelectorAll('[data-act="motif"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.motifId, 10);
        this.state.motif = id;
        this.bridge?.setParam?.('arpMotif', id);
        this.mount();
      });
    });

    this.container.querySelector('[data-act="rate"]')?.addEventListener('change', (e) => {
      this.state.rate = e.target.value;
      this.bridge?.setParam?.('arpRate', this.state.rate);
      this.syncLcd();
    });

    this.container.querySelector('[data-act="octaves"]')?.addEventListener('change', (e) => {
      this.state.octaves = parseInt(e.target.value, 10);
      this.bridge?.setParam?.('arpOctaves', this.state.octaves);
      this.syncLcd();
    });

    const gateSlider = this.container.querySelector('[data-act="gate"]');
    gateSlider?.addEventListener('input', (e) => {
      this.state.gate = parseInt(e.target.value, 10);
      const valEl = this.container.querySelector('#abd-arp-gate-val');
      if (valEl) valEl.textContent = `${this.state.gate}%`;
      this.bridge?.setParam?.('arpGate', this.state.gate);
      this.syncLcd();
    });

    const swingSlider = this.container.querySelector('[data-act="swing"]');
    swingSlider?.addEventListener('input', (e) => {
      this.state.swing = parseInt(e.target.value, 10);
      const valEl = this.container.querySelector('#abd-arp-swing-val');
      if (valEl) valEl.textContent = `${this.state.swing}%`;
      this.bridge?.setParam?.('patternSwing', this.state.swing / 100);
      this.syncLcd();
    });

    this.container.querySelectorAll('[data-act="latch"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const latchId = parseInt(btn.dataset.latchId, 10);
        this.state.latch = latchId;
        this.bridge?.setParam?.('arpLatch', latchId);
        this.mount();
      });
    });

    this.container.querySelector('[data-act="print-seq"]')?.addEventListener('click', () => {
      this.bridge?.printToSequence?.(this.partIndex, { ...this.state });
    });
  }

  syncLcd() {
    const lcdLine1 = this.container.querySelector('#abd-arp-lcd-l1');
    const lcdLine2 = this.container.querySelector('#abd-arp-lcd-l2');
    if (!lcdLine1 || !lcdLine2) return;
    const motifName = ARP_MOTIFS[this.state.motif]?.name || 'UP';
    lcdLine1.textContent = `P${String(this.partIndex + 1).padStart(2, '0')} · ARP ${motifName} · ${this.state.rate}`;
    lcdLine2.textContent = `OCT: ${this.state.octaves} | GATE: ${this.state.gate}% | SWG: ${this.state.swing}%`;
  }

  syncFromBridge() {
    if (!this.bridge) return;
    this.partIndex = this.bridge.getPartIndex?.() ?? this.partIndex;
    this.state.enabled = Boolean(this.bridge.getParam?.('arpEnabled') ?? this.state.enabled);
    this.state.motif = Number(this.bridge.getParam?.('arpMotif') ?? this.state.motif);
    this.state.rate = String(this.bridge.getParam?.('arpRate') ?? this.state.rate);
    this.state.octaves = Number(this.bridge.getParam?.('arpOctaves') ?? this.state.octaves);
    this.state.gate = Number(this.bridge.getParam?.('arpGate') ?? this.state.gate);
    this.state.swing = Math.round(Number(this.bridge.getParam?.('patternSwing') ?? (this.state.swing / 100)) * 100);
    this.mount();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

export function createArpMidiFaceplate(container, bridge, options) {
  return new ArpMidiFaceplate(container, bridge, options);
}
