/**
 * ABDShared — ControlSequencer/ControlSequencerModal.js
 * Floating/embedded 16/32-step bipolar Control Sequencer (DOM + Canvas, tracks, stepRange).
 * Strictly < 195 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { ControlSequencerCanvas } from './controlSequencerCanvas.js';
import { DEFAULT_SEQ_STATE, SEQ_FACTORY_PRESETS, createEmptySeqSteps } from './controlSequencerContract.js';
import { buildControlSequencerHtml } from './controlSequencerViews.js';

export class ControlSequencerModal {
  constructor(options = {}) {
    this.opts = options;
    this.locale = options.locale || 'es';
    this.embedded = Boolean(options.container);
    this.maxSteps = [8, 16, 32].includes(options.maxSteps) ? options.maxSteps : 32;
    this.stepRange = options.stepRange || { min: -128, max: 127, step: 1 };
    this.tracks = Array.isArray(options.tracks) ? options.tracks : null;
    this.opened = false;
    this.shell = null;
    this.canvasView = null;
    this.state = {
      ...DEFAULT_SEQ_STATE,
      length: Math.min(options.initialState?.length ?? DEFAULT_SEQ_STATE.length, this.maxSteps),
      ...options.initialState,
      steps: Array.isArray(options.initialState?.steps)
        ? options.initialState.steps.slice(0, this.maxSteps)
        : createEmptySeqSteps(this.maxSteps),
    };

    if (this.embedded) {
      this.el = document.createElement('div');
      this.el.className = 'abd-seq-dialog';
      this.el.setAttribute('aria-label', 'Control Sequencer');
      options.container.appendChild(this.el);
    } else {
      this.shell = createModalDialog({
        className: 'abd-seq-dialog',
        badge: 'SEQ',
        title: 'CONTROL SEQUENCER',
        size: 'lg',
        mode: 'modeless',
        closeLabel: 'Cerrar',
        onClose: () => {
          const wasOpen = this.opened;
          this.opened = false;
          if (wasOpen) this.opts.onClose?.();
        },
      });
      this.el = this.shell.dialog;
    }
    this.render();
  }

  render() {
    this.canvasView?.destroy();
    const html = buildControlSequencerHtml(this.state, this.locale, {
      embedded: true, maxSteps: this.maxSteps, stepRange: this.stepRange, tracks: this.tracks,
    });
    if (this.shell) this.shell.setContent(html);
    else this.el.innerHTML = html;
    this.canvasView = new ControlSequencerCanvas(this.el.querySelector('[data-el="canvas-wrap"]'), {
      maxSteps: this.maxSteps, stepRange: this.stepRange,
      onStepChange: (step, val) => this.#updateStep(step, val, true),
    });
    this.canvasView.update(this.state);
    this.#bindEvents();
  }

  #bindEvents() {
    const q = (sel) => this.el.querySelector(sel);
    q('[data-act="close"]')?.addEventListener('click', () => this.close());
    q('[data-act="toggle-power"]')?.addEventListener('click', () => {
      this.state.enabled = !this.state.enabled;
      this.render();
      this.opts.onParamChange?.('enabled', this.state.enabled);
    });
    q('[data-act="seq-reset"]')?.addEventListener('click', () => this.reset());
    q('[data-act="save-preset"]')?.addEventListener('click', () => this.opts.onSavePreset?.({ ...this.state }));
    q('[data-act="load-preset"]')?.addEventListener('click', () => this.loadPreset(this.state.selectedPreset));
    q('[data-act="preset-select"]')?.addEventListener('change', (e) => { this.state.selectedPreset = parseInt(e.target.value, 10) || 0; });

    this.el.querySelectorAll('[data-act="seq-track"]').forEach((b) => b.addEventListener('click', () => {
      this.state.activeTrack = parseInt(b.dataset.track, 10) || 0;
      this.render();
      this.opts.onTrackChange?.(this.state.activeTrack);
      this.opts.onParamChange?.('activeTrack', this.state.activeTrack);
    }));
    this.el.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => this.setViewMode(b.dataset.view)));

    const bindInt = (act, key, cb) => q(`[data-act="${act}"]`)?.addEventListener('change', (e) => {
      this.state[key] = parseInt(e.target.value, 10) || 0;
      cb?.();
      this.opts.onParamChange?.(key, this.state[key]);
    });
    bindInt('clock', 'clock');
    bindInt('keyLoop', 'keyLoop');
    bindInt('length', 'length', () => this.syncLengthVisual());

    const bindRange = (act, key, valSel, suffix = '') => q(`[data-act="${act}"]`)?.addEventListener('input', (e) => {
      this.state[key] = parseInt(e.target.value, 10) || 0;
      const vEl = q(valSel);
      if (vEl) vEl.textContent = `${this.state[key]}${suffix}`;
      this.opts.onParamChange?.(key, this.state[key]);
    });
    bindRange('swing', 'swing', '#abd-seq-swing-val', '%');
    bindRange('slewRate', 'slewRate', '#abd-seq-slew-val');

    this.el.querySelectorAll('[data-act="seq-step"]').forEach((inp) => {
      const idx = parseInt(inp.dataset.step, 10);
      inp.addEventListener('input', () => this.#updateStep(idx, Number(inp.value) || 0, false));
      inp.addEventListener('dblclick', () => { inp.value = '0'; this.#updateStep(idx, 0, false); });
    });
  }

  #updateStep(stepIdx, val, syncDom) {
    const r = this.stepRange;
    const clamped = Math.min(r.max, Math.max(r.min, Number(val) || 0));
    const norm = clamped >= 0 ? clamped / (Math.abs(r.max) || 1) : clamped / (Math.abs(r.min) || 1);
    this.state.steps[stepIdx] = clamped;
    if (syncDom) {
      const inp = this.el.querySelector(`[data-act="seq-step"][data-step="${stepIdx}"]`);
      if (inp) inp.value = String(clamped);
    }
    this.canvasView?.update(this.state);
    this.opts.onStepChange?.(stepIdx, clamped, norm);
    this.opts.onParamChange?.('steps', [...this.state.steps]);
  }

  loadPreset(presetId = 0) {
    const preset = SEQ_FACTORY_PRESETS.find((p) => p.id === presetId) || SEQ_FACTORY_PRESETS[0];
    this.state.selectedPreset = preset.id;
    const r = this.stepRange;
    this.state.steps = preset.steps.slice(0, this.maxSteps).map((v) => {
      const norm = v >= 0 ? v / 127 : v / 128;
      const raw = norm >= 0 ? norm * Math.abs(r.max) : norm * Math.abs(r.min);
      return Number.isInteger(r.step) ? Math.round(raw) : Number(raw.toFixed(2));
    });
    this.render();
    this.opts.onLoadPreset?.(preset);
    this.opts.onParamChange?.('steps', [...this.state.steps]);
  }

  syncLengthVisual() {
    this.el.querySelectorAll('[data-step-col]').forEach((col, i) => col.classList.toggle('is-muted', i >= this.state.length));
    this.canvasView?.update(this.state);
  }

  setViewMode(mode) {
    this.state.viewMode = mode === 'canvas' ? 'canvas' : 'dom';
    const grid = this.el.querySelector('[data-el="dom-grid"]');
    const wrap = this.el.querySelector('[data-el="canvas-wrap"]');
    if (grid) grid.hidden = this.state.viewMode === 'canvas';
    if (wrap) wrap.hidden = this.state.viewMode !== 'canvas';
    this.el.querySelectorAll('[data-view]').forEach((b) => {
      const active = b.dataset.view === this.state.viewMode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (this.state.viewMode === 'canvas') this.canvasView?.resize();
  }

  setActiveStep(stepIdx = -1) {
    this.state.activeStep = Number.isFinite(stepIdx) ? stepIdx : -1;
    this.el.querySelectorAll('[data-step-col]').forEach((col, i) => col.classList.toggle('is-playing', i === this.state.activeStep));
    this.canvasView?.update({ activeStep: this.state.activeStep });
  }

  syncState(patch = {}) {
    this.state = {
      ...this.state, ...patch,
      steps: Array.isArray(patch.steps) ? patch.steps.slice(0, this.maxSteps) : this.state.steps,
    };
    this.render();
  }

  reset() { this.state = { ...DEFAULT_SEQ_STATE, length: Math.min(16, this.maxSteps), steps: createEmptySeqSteps(this.maxSteps) }; this.render(); this.opts.onReset?.(); }
  open() { if (this.embedded || !this.shell) return; this.opened = true; this.shell.open(); this.opts.onOpen?.(); }
  close() { if (this.embedded || !this.shell || !this.opened) return; this.shell.close(); }
  toggle() { if (this.opened) this.close(); else this.open(); }
  isOpen() { return this.opened; }
  setLocale(locale) { this.locale = locale; this.render(); }
  destroy() { this.canvasView?.destroy(); if (this.shell) this.shell.destroy(); else this.el.remove(); }
}
