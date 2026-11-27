/**
 * ABDShared -- Components/MidiFaceplates/faceplates/GrooveMidiFaceplate.js
 * Universal Modular Groove & Shuffle Faceplate Component.
 * Strict line limit: < 200 lines. 100% tokenized.
 */

import { GROOVE_ALGORITHMS, GROOVE_RESOLUTIONS } from '../../GrooveShuffle/grooveShuffleContract.js';

export class GrooveMidiFaceplate {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.partIndex = options.partIndex ?? bridge?.getPartIndex?.() ?? 0;
    this.algorithm = 'mpc3000';
    this.resolution = '16';
    this.amount = 54; // 50..75%
    this.humanize = 12; // 0..100%
    this.mount();
  }

  mount() {
    this.container.innerHTML = `
      <div class="abd-groove-faceplate-wrap">
        <div class="abd-groove-top-row" style="display:flex;align-items:center;gap:12px;margin-bottom:14px;font-size:10px;">
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">MODELO GROOVE:</span>
            <select class="abd-midi-preset-select" id="abd-groove-algo">
              ${(GROOVE_ALGORITHMS || [{ id: 'mpc3000', name: 'Akai MPC3000' }, { id: 'sp1200', name: 'E-mu SP-1200' }, { id: 'linn9000', name: 'Linn 9000' }]).map((a) => `<option value="${a.id}"${a.id === this.algorithm ? ' selected' : ''}>${a.name}</option>`).join('')}
            </select>
          </label>
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">RESOLUCIÓN:</span>
            <select class="abd-midi-preset-select" id="abd-groove-res">
              ${(GROOVE_RESOLUTIONS || [{ id: '8', name: '8th Notes' }, { id: '16', name: '16th Notes' }]).map((r) => `<option value="${r.id}"${r.id === this.resolution ? ' selected' : ''}>${r.name}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="abd-groove-sliders-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
          <div class="abd-groove-card" style="padding:10px;border-radius:4px;border:1px solid var(--color-border-subtle);background:var(--color-control-bg);">
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;margin-bottom:6px;">
              <span>SWING / SHUFFLE</span>
              <span id="abd-groove-amount-val">${this.amount}%</span>
            </div>
            <input type="range" class="abd-fx-slider" id="abd-groove-amount" min="50" max="75" value="${this.amount}" style="width:100%" />
            <span style="font-size:9px;color:var(--color-text-muted);display:block;margin-top:4px;">50% = Recto | 66% = Triplete | 75% = Hard Shuffle</span>
          </div>
          <div class="abd-groove-card" style="padding:10px;border-radius:4px;border:1px solid var(--color-border-subtle);background:var(--color-control-bg);">
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;margin-bottom:6px;">
              <span>HUMANIZE / JITTER</span>
              <span id="abd-groove-humanize-val">${this.humanize}%</span>
            </div>
            <input type="range" class="abd-fx-slider" id="abd-groove-humanize" min="0" max="50" value="${this.humanize}" style="width:100%" />
            <span style="font-size:9px;color:var(--color-text-muted);display:block;margin-top:4px;">Micro-fluctuaciones analógicas de reloj y dinámicas</span>
          </div>
        </div>
      </div>
    `;
    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelector('#abd-groove-algo')?.addEventListener('change', (e) => {
      this.algorithm = e.target.value;
      this.bridge?.setParam?.('grooveModel', this.algorithm);
    });

    this.container.querySelector('#abd-groove-res')?.addEventListener('change', (e) => {
      this.resolution = e.target.value;
      this.bridge?.setParam?.('grooveResolution', this.resolution);
    });

    const amtSlider = this.container.querySelector('#abd-groove-amount');
    amtSlider?.addEventListener('input', (e) => {
      this.amount = parseInt(e.target.value, 10);
      const valEl = this.container.querySelector('#abd-groove-amount-val');
      if (valEl) valEl.textContent = `${this.amount}%`;
      this.bridge?.setParam?.('patternSwing', this.amount / 100);
    });

    const humSlider = this.container.querySelector('#abd-groove-humanize');
    humSlider?.addEventListener('input', (e) => {
      this.humanize = parseInt(e.target.value, 10);
      const valEl = this.container.querySelector('#abd-groove-humanize-val');
      if (valEl) valEl.textContent = `${this.humanize}%`;
      this.bridge?.setParam?.('grooveHumanize', this.humanize / 100);
    });
  }

  syncFromBridge() {
    this.partIndex = this.bridge?.getPartIndex?.() ?? this.partIndex;
    const sw = this.bridge?.getParam?.('patternSwing');
    if (typeof sw === 'number') {
      this.amount = Math.round(sw * 100);
      this.mount();
    }
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

export function createGrooveMidiFaceplate(container, bridge, options) {
  return new GrooveMidiFaceplate(container, bridge, options);
}
