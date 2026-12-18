/**
 * ABDShared — CompactStereoVu.js
 * ===============================
 * Canonical wrapper component combining a compact dual-LED stereo indicator
 * (L/R) with an expandable high-resolution Studio StereoVuMeter modeless dialog.
 * Strict line limit: < 200 lines. 100% theme tokenized.
 */

import { StereoVuMeter } from '../stereoVuMeter.js';
import { AnalogStereoVuMeter } from './analogStereoVuMeter.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

export class CompactStereoVu {
  /**
   * @param {HTMLElement|string} container
   * @param {object} [options]
   */
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('CompactStereoVu: invalid container');

    this.opts = {
      labelL: options.labelL || 'L',
      labelR: options.labelR || 'R',
      title: options.title || 'Nivel Estéreo (Clic para abrir medidor de estudio)',
      dialogTitle: options.dialogTitle || 'MEDIDOR ESTÉREO MASTER',
      dialogSubtitle: options.dialogSubtitle || 'TRUE PEAK / dBFS',
      segments: options.segments ?? 24,
      scale: options.scale || ['CLIP', '0 dB', '-3', '-6', '-12', '-18', '-24', '-36', '-48', '-inf'],
      showModal: options.showModal !== false,
      onNotice: options.onNotice || null,
      onOpen: options.onOpen || null,
      onClose: options.onClose || null,
      ...options,
    };

    this.shell = null;
    this.dialog = null;
    this.modalMeter = null;
    this.analogMeter = null;
    this.viewMode = options.initialView === 'analog' ? 'analog' : 'led';
    this.peakL = 0;
    this.peakR = 0;

    this.render();
    if (this.opts.showModal && typeof document !== 'undefined') this.renderModal();
    this.setLevels(0, 0);
  }

  render() {
    this.container.innerHTML = `
      <div class="abd-compact-vu" role="button" tabindex="0" title="${this.opts.title}">
        <div class="abd-compact-vu__ch">
          <span class="abd-compact-vu__lbl">${this.opts.labelL}</span>
          <span class="abd-compact-vu__led is-off" data-vu-ch="l"></span>
        </div>
        <div class="abd-compact-vu__ch">
          <span class="abd-compact-vu__lbl">${this.opts.labelR}</span>
          <span class="abd-compact-vu__led is-off" data-vu-ch="r"></span>
        </div>
        <span class="abd-compact-vu__expand" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="7.5,2 10,2 10,4.5"/><line x1="6.5" y1="5.5" x2="10" y2="2"/><polyline points="4.5,10 2,10 2,7.5"/><line x1="5.5" y1="6.5" x2="2" y2="10"/></svg></span>
      </div>
    `;

    const el = this.container.querySelector('.abd-compact-vu');
    el?.addEventListener('click', () => this.toggle());
    el?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggle(); }
    });
  }

  renderModal() {
    this.shell = createModalDialog({
      className: 'abd-compact-vu-dialog',
      badge: this.opts.dialogSubtitle,
      title: this.opts.dialogTitle,
      size: 'sm',
      mode: 'modeless',
      closeLabel: 'Cerrar',
      content: `<div class="abd-compact-vu-body">
        <div class="abd-compact-vu-readouts">
          <div class="abd-compact-vu-pill">
            <span class="abd-compact-vu-pill__ch">CH ${this.opts.labelL}</span>
            <span class="abd-compact-vu-pill__val" data-readout="l">-inf dB</span>
          </div>
          <div class="abd-compact-vu-pill">
            <span class="abd-compact-vu-pill__ch">CH ${this.opts.labelR}</span>
            <span class="abd-compact-vu-pill__val" data-readout="r">-inf dB</span>
          </div>
        </div>
        <div class="abd-compact-vu-meter-host" data-vu-panel="led"></div>
        <div class="abd-compact-vu-meter-host" data-vu-panel="analog" hidden></div>
      </div>`,
      onClose: () => this.opts.onClose?.(),
    });
    this.dialog = this.shell.dialog;
    this.shell.setSubbar(`
      <div class="abd-compact-vu-switcher" role="tablist" aria-label="VU View">
        <button type="button" class="abd-compact-vu-switch-btn" data-vu-view="led" aria-selected="true">LED</button>
        <button type="button" class="abd-compact-vu-switch-btn" data-vu-view="analog" aria-selected="false">VU</button>
      </div>
    `);
    this.dialog.querySelectorAll('[data-vu-view]').forEach((btn) => {
      btn.addEventListener('click', () => this.setViewMode(btn.dataset.vuView));
    });

    const ledHost = this.dialog.querySelector('[data-vu-panel="led"]');
    if (ledHost) {
      this.modalMeter = new StereoVuMeter(ledHost, {
        channels: 2,
        segments: this.opts.segments,
        labels: [this.opts.labelL, this.opts.labelR],
        showScale: true,
        scale: this.opts.scale,
        width: 26,
        segmentHeight: 6,
        gap: 2,
      });
    }
    const analogHost = this.dialog.querySelector('[data-vu-panel="analog"]');
    if (analogHost) {
      this.analogMeter = new AnalogStereoVuMeter(analogHost, {
        channels: 2,
        labels: [this.opts.labelL, this.opts.labelR],
      });
    }
    this.setViewMode(this.viewMode);
  }

  setViewMode(mode) {
    this.viewMode = mode === 'analog' ? 'analog' : 'led';
    const isAnalog = this.viewMode === 'analog';
    this.dialog?.classList.toggle('is-analog', isAnalog);
    const ledHost = this.dialog?.querySelector('[data-vu-panel="led"]');
    const analogHost = this.dialog?.querySelector('[data-vu-panel="analog"]');
    if (ledHost) ledHost.hidden = isAnalog;
    if (analogHost) analogHost.hidden = !isAnalog;
    this.dialog?.querySelectorAll('[data-vu-view]').forEach((btn) => {
      const active = btn.dataset.vuView === this.viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (this.isOpen()) this.setLevels(this.peakL, this.peakR);
  }

  setLevels(peakL, peakR) {
    this.peakL = peakL;
    this.peakR = peakR;

    const ledL = this.container.querySelector('[data-vu-ch="l"]');
    const ledR = this.container.querySelector('[data-vu-ch="r"]');
    if (ledL) ledL.className = `abd-compact-vu__led ${this.getLedClass(peakL)}`;
    if (ledR) ledR.className = `abd-compact-vu__led ${this.getLedClass(peakR)}`;

    if (this.isOpen()) {
      if (this.viewMode === 'analog') this.analogMeter?.setLevels(peakL, peakR);
      else this.modalMeter?.setLevels(peakL, peakR);
      const fmtDb = (v) => (v <= 0.0001 ? '-inf dB' : `${(20 * Math.log10(v)).toFixed(1)} dB`);
      const roL = this.dialog?.querySelector('[data-readout="l"]');
      const roR = this.dialog?.querySelector('[data-readout="r"]');
      if (roL) roL.textContent = fmtDb(peakL);
      if (roR) roR.textContent = fmtDb(peakR);
    }
  }

  getLedClass(v) {
    if (v < 0.005) return 'is-off';
    if (v < 0.60) return 'is-low';
    if (v < 0.85) return 'is-mid';
    if (v < 0.98) return 'is-hot';
    return 'is-clip';
  }

  open() {
    if (!this.shell || this.isOpen()) return;
    this.shell.open();
    this.opts.onNotice?.(`${this.opts.dialogTitle} ABIERTO`);
    this.opts.onOpen?.();
    this.setLevels(this.peakL, this.peakR);
  }

  close() {
    if (!this.shell || !this.isOpen()) return;
    this.shell.close();
  }

  toggle() { this.isOpen() ? this.close() : this.open(); }
  isOpen() { return Boolean(this.shell?.isOpen()); }

  destroy() {
    this.modalMeter?.destroy();
    this.analogMeter?.destroy();
    this.shell?.destroy();
    this.shell = null;
    this.dialog = null;
    this.container.innerHTML = '';
  }
}
