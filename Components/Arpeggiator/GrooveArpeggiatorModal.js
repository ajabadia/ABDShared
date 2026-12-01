/**
 * ABDShared — Arpeggiator/GrooveArpeggiatorModal.js
 * Universal Floating Modeless Groove Arpeggiator Dialog (12 motifs, 32-step gate, 64 patterns).
 * Strictly < 190 lines. 100% tokenized.
 */

import { buildArpeggiatorHtml } from './grooveArpeggiatorViews.js';
import { ARP_MOTIFS, DEFAULT_ARP_STATE, createDefaultArpSteps } from './grooveArpeggiatorContract.js';
import { attachDialogDrag, bringToFront } from '../../Code/DiagnosticProbe/WebUI/DiagnosticProbeI18n.js';

export class GrooveArpeggiatorModal {
  constructor(options = {}) {
    this.opts = options;
    this.partIndex = options.partIndex ?? 0;
    this.locale = options.locale || 'es';
    this.stepCount = [8, 16, 32].includes(options.stepCount) ? options.stepCount : 32;
    this.state = {
      ...DEFAULT_ARP_STATE,
      ...options.initialState,
      steps: Array.isArray(options.initialState?.steps) ? options.initialState.steps.slice(0, this.stepCount) : createDefaultArpSteps(this.stepCount),
    };
    this.opened = false;

    this.el = document.createElement('dialog');
    this.el.className = 'abd-arp-dialog';
    this.el.setAttribute('aria-label', 'Groove Arpeggiator');
    document.body.appendChild(this.el);
    this._onKeyDown = (ev) => { if (ev.key === 'Escape' && this.opened) this.close(); };
    this.el.addEventListener('close', () => {
      const wasOpen = this.opened;
      this.opened = false;
      window.removeEventListener('keydown', this._onKeyDown);
      if (wasOpen) this.opts.onClose?.();
    });
    this.render();
  }

  render() {
    this.el.innerHTML = buildArpeggiatorHtml({ ...this.state, partIndex: this.partIndex }, this.locale, this.opts);
    const handle = this.el.querySelector('.abd-arp-head');
    if (handle) attachDialogDrag(this.el, handle);
    this.bindEvents();
  }

  bindEvents() {
    const q = (sel) => this.el.querySelector(sel);
    q('[data-act="close"]')?.addEventListener('click', () => this.close());
    q('[data-act="print-seq"]')?.addEventListener('click', () => this.opts.onPrintToSeq?.(this.partIndex, { ...this.state }));
    q('[data-act="load-preset"]')?.addEventListener('click', () => this.opts.onLoadPreset?.(this.partIndex, this.state.pattern));
    q('[data-act="save-preset"]')?.addEventListener('click', () => this.opts.onSavePreset?.(this.partIndex, { ...this.state }));
    q('[data-act="arp-reset"]')?.addEventListener('click', () => this.reset());

    q('[data-act="toggle-power"]')?.addEventListener('click', () => {
      this.state.enabled = !this.state.enabled;
      this.render();
      this.emitChange('enabled', this.state.enabled);
    });
    q('[data-act="keySync"]')?.addEventListener('click', () => {
      this.state.keySync = !this.state.keySync;
      this.render();
      this.emitChange('keySync', this.state.keySync);
    });

    this.el.querySelectorAll('[data-act="motif"]').forEach((btn) => btn.addEventListener('click', () => {
      this.state.motif = parseInt(btn.dataset.motifId, 10);
      this.render();
      this.emitChange('motif', this.state.motif);
    }));
    this.el.querySelectorAll('[data-act="latch"]').forEach((btn) => btn.addEventListener('click', () => {
      this.state.latch = parseInt(btn.dataset.latchId, 10);
      this.render();
      this.emitChange('latch', this.state.latch);
    }));
    this.el.querySelectorAll('[data-act="arp-step"]').forEach((btn) => btn.addEventListener('click', () => {
      const stepIdx = parseInt(btn.dataset.step, 10);
      const next = this.state.steps[stepIdx] ? 0 : 1;
      this.state.steps[stepIdx] = next;
      btn.classList.toggle('is-on', Boolean(next));
      btn.setAttribute('aria-pressed', String(Boolean(next)));
      this.opts.onStepChange?.(this.partIndex, stepIdx, next);
      this.emitChange('steps', [...this.state.steps]);
    }));

    const bindSelect = (act, key, parseIntVal = false) => {
      q(`[data-act="${act}"]`)?.addEventListener('change', (e) => {
        this.state[key] = parseIntVal ? parseInt(e.target.value, 10) : e.target.value;
        this.syncLcd();
        this.emitChange(key, this.state[key]);
      });
    };
    bindSelect('rate', 'rate', false);
    bindSelect('octaves', 'octaves', true);
    bindSelect('pattern', 'pattern', true);
    bindSelect('velGate', 'velGate', true);

    const bindRange = (act, key, valId) => {
      q(`[data-act="${act}"]`)?.addEventListener('input', (e) => {
        this.state[key] = parseInt(e.target.value, 10);
        const valEl = q(`#${valId}`);
        if (valEl) valEl.textContent = `${this.state[key]}%`;
        this.syncLcd();
        this.emitChange(key, this.state[key]);
      });
    };
    bindRange('gate', 'gate', 'abd-arp-gate-val');
    bindRange('swing', 'swing', 'abd-arp-swing-val');
  }

  setActiveStep(stepIdx = -1) {
    this.state.activeStep = Number.isFinite(stepIdx) ? stepIdx : -1;
    this.el.querySelectorAll('[data-act="arp-step"]').forEach((btn, i) => {
      btn.classList.toggle('is-playing', i === this.state.activeStep);
    });
  }

  reset() {
    this.state = { ...DEFAULT_ARP_STATE, steps: createDefaultArpSteps(this.stepCount) };
    this.render();
    this.opts.onReset?.(this.partIndex);
  }

  syncLcd() {
    const motifs = Array.isArray(this.opts.motifs) && this.opts.motifs.length ? this.opts.motifs : ARP_MOTIFS;
    const curMotif = motifs.find((m) => m.id === this.state.motif) || motifs[0];
    const mEl = this.el.querySelector('#abd-arp-lcd-motif');
    if (mEl) mEl.textContent = `${curMotif.name.toUpperCase()} · ${this.state.rate}`;
    const hEl = this.el.querySelector('#abd-arp-lcd-hint');
    if (hEl) hEl.textContent = this.locale === 'es' ? curMotif.desc : (curMotif.descEn || curMotif.desc);
    const swEl = this.el.querySelector('.abd-arp-lcd-swing');
    if (swEl) swEl.textContent = `SWING: ${this.state.swing}%`;
  }

  emitChange(paramKey, val) { this.opts.onParamChange?.(this.partIndex, paramKey, val); }

  open(partIdx = this.partIndex) {
    this.partIndex = partIdx;
    this.opened = true;
    const badge = this.el.querySelector('#abd-arp-part-badge');
    if (badge) badge.textContent = `P${String(partIdx + 1).padStart(2, '0')}`;
    if (!this.el.open) {
      if (typeof this.el.show === 'function') this.el.show();
      else this.el.setAttribute('open', '');
    }
    bringToFront(this.el);
    window.addEventListener('keydown', this._onKeyDown);
    this.syncTheme();
    this.opts.onOpen?.(this.partIndex);
  }

  close() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (!this.opened) return;
    this.opened = false;
    if (this.el.open) {
      if (typeof this.el.close === 'function') this.el.close();
      else this.el.removeAttribute('open');
    }
    this.opts.onClose?.();
  }

  toggle(partIdx = this.partIndex) {
    if (this.opened && this.partIndex === partIdx) this.close();
    else this.open(partIdx);
  }

  isOpen() { return this.opened; }
  getPart() { return this.partIndex; }

  syncPart(partIdx, statePatch) {
    this.partIndex = partIdx;
    if (statePatch) {
      this.state = {
        ...this.state,
        ...statePatch,
        steps: Array.isArray(statePatch.steps) ? [...statePatch.steps] : this.state.steps,
      };
    }
    this.render();
  }

  syncTheme() {
    this.el.removeAttribute('data-theme');
  }

  setModeOptions(patch = {}) {
    this.opts = { ...this.opts, ...patch };
    this.render();
  }

  setLocale(locale) { this.locale = locale; this.render(); }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    this.el.remove();
  }
}
