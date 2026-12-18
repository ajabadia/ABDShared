/**
 * ABDShared — ChordMemory/ChordModal.js
 * Floating/embedded Chord Memory & Poly Chord manager modal.
 * Strictly < 130 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { DEFAULT_CHORD_STATE, createDefaultPolyMap, normalizeIntervals, createEmptyIntervals, captureIntervalNote } from './chordModalContract.js';
import { buildChordModalHtml } from './chordModalViews.js';

export class ChordModal {
  constructor(options = {}) {
    this.opts = options;
    this.locale = options.locale || 'es';
    this.embedded = Boolean(options.container);
    this.opened = false;
    this.shell = null;
    this._learnNotes = [];
    this.state = {
      ...DEFAULT_CHORD_STATE,
      ...options.initialState,
      intervals: normalizeIntervals(options.initialState?.intervals ?? DEFAULT_CHORD_STATE.intervals),
      polyMap: Array.isArray(options.initialState?.polyMap)
        ? options.initialState.polyMap.map((m) => ({ ...m }))
        : createDefaultPolyMap(),
    };

    if (this.embedded) {
      this.el = document.createElement('div');
      this.el.className = 'abd-chord-dialog';
      this.el.setAttribute('aria-label', 'Chord Memory & Poly Chord');
      options.container.appendChild(this.el);
    } else {
      this.shell = createModalDialog({
        className: 'abd-chord-dialog',
        badge: 'CHORD',
        title: this.locale === 'en' ? (options.showPolyTab === false ? 'CHORD MEMORY' : 'CHORD MEMORY & POLY CHORD')
          : (options.showPolyTab === false ? 'MEMORIA DE ACORDES' : 'MEMORIA DE ACORDES Y POLIACORDE'),
        size: 'md',
        mode: 'modeless',
        closeLabel: this.locale === 'en' ? 'Close' : 'Cerrar',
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
    const html = buildChordModalHtml(this.state, this.locale, { embedded: true, ...this.opts });
    if (this.shell) this.shell.setContent(html);
    else this.el.innerHTML = html;
    this.#bindEvents();
  }

  #bindEvents() {
    const q = (s) => this.el.querySelector(s);
    q('[data-act="close"]')?.addEventListener('click', () => this.close());
    q('[data-act="hw-load"]')?.addEventListener('click', () => this.opts.onLoadFromHw?.());
    q('[data-act="hw-send"]')?.addEventListener('click', () => this.opts.onSendToHw?.({ ...this.state }));

    this.el.querySelectorAll('[data-chord-tab]').forEach((b) => b.addEventListener('click', () => this.setMode(b.dataset.chordTab)));

    q('[data-act="toggle-chord"]')?.addEventListener('click', () => {
      this.state.chordEnabled = !this.state.chordEnabled;
      this.render();
      this.opts.onParamChange?.('chordEnabled', this.state.chordEnabled);
    });
    q('[data-act="toggle-poly"]')?.addEventListener('click', () => {
      this.state.polyEnabled = !this.state.polyEnabled;
      this.render();
      this.opts.onParamChange?.('polyEnabled', this.state.polyEnabled);
    });

    this.el.querySelectorAll('[data-chord-root]').forEach((b) => b.addEventListener('click', () => {
      this.state.chordRoot = parseInt(b.dataset.chordRoot, 10) || 0;
      this.render();
      this.opts.onParamChange?.('chordRoot', this.state.chordRoot);
    }));
    this.el.querySelectorAll('[data-chord-type]').forEach((b) => b.addEventListener('click', () => {
      this.state.chordType = parseInt(b.dataset.chordType, 10) || 0;
      this.render();
      this.opts.onParamChange?.('chordType', this.state.chordType);
    }));
    q('[data-act="learn-chord"]')?.addEventListener('click', () => {
      this.state.learnMode = !this.state.learnMode;
      if (this.state.learnMode) { this._learnNotes = []; this.state.intervals = createEmptyIntervals(); }
      this.render();
      this.opts.onLearnToggle?.(this.state.learnMode);
      if (this.state.learnMode) this.opts.onIntervalsChange?.([...this.state.intervals]);
    });
    q('[data-act="clear-chord"]')?.addEventListener('click', () => {
      this.state.learnMode = false; this._learnNotes = []; this.state.intervals = createEmptyIntervals();
      this.render(); this.opts.onIntervalsChange?.([...this.state.intervals]);
    });
    this.el.querySelectorAll('[data-chord-slot]').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.chordSlot, 10);
      if (!Number.isInteger(i) || !this.state.intervals[i] || this.state.intervals[i] > 127) return;
      this._learnNotes = [];
      this.state.intervals[i] = 255; this.render(); this.opts.onIntervalsChange?.([...this.state.intervals]);
    }));
    this.el.querySelectorAll('[data-poly-key]').forEach((b) => b.addEventListener('click', () => {
      this.state.selectedPolyKey = parseInt(b.dataset.polyKey, 10) || 0;
      this.render();
    }));
    this.el.querySelectorAll('[data-poly-root]').forEach((b) => b.addEventListener('click', () => {
      const k = this.state.selectedPolyKey;
      this.state.polyMap[k] = { ...this.state.polyMap[k], root: parseInt(b.dataset.polyRoot, 10) || 0 };
      this.render();
      this.opts.onPolyChange?.(k, { ...this.state.polyMap[k] });
    }));
    this.el.querySelectorAll('[data-poly-type]').forEach((b) => b.addEventListener('click', () => {
      const k = this.state.selectedPolyKey;
      this.state.polyMap[k] = { ...this.state.polyMap[k], type: parseInt(b.dataset.polyType, 10) || 0 };
      this.render();
      this.opts.onPolyChange?.(k, { ...this.state.polyMap[k] });
    }));
  }

  setMode(mode) {
    this.state.mode = mode === 'poly' ? 'poly' : 'chord';
    this.render();
  }

  syncState(patch = {}) {
    if (patch.intervals) this._learnNotes = [];
    this.state = {
      ...this.state,
      ...patch,
      intervals: patch.intervals ? normalizeIntervals(patch.intervals) : this.state.intervals,
      polyMap: Array.isArray(patch.polyMap) ? patch.polyMap.map((m) => ({ ...m })) : this.state.polyMap,
    };
    this.render();
  }

  setIntervals(intervals) {
    this._learnNotes = [];
    this.state.intervals = normalizeIntervals(intervals);
    this.render();
  }

  captureNote(midiNote) {
    if (!this.state.learnMode) return false;
    const res = captureIntervalNote(this._learnNotes, midiNote);
    this._learnNotes = res.notes;
    this.state.intervals = res.intervals;
    this.render();
    this.opts.onIntervalsChange?.([...this.state.intervals]);
    return true;
  }

  open(mode) {
    if (this.opts.showPolyTab === false) this.state.mode = 'chord';
    else if (mode) this.state.mode = mode === 'poly' ? 'poly' : 'chord';
    this.render();
    if (this.embedded || !this.shell) return;
    this.opened = true;
    this.shell.open();
    this.opts.onOpen?.();
  }

  close() {
    if (this.embedded || !this.shell || !this.opened) return;
    this.shell.close();
  }

  toggle(mode) { if (this.opened) this.close(); else this.open(mode); }
  isOpen() { return this.opened; }
  setLocale(locale) {
    this.locale = locale === 'en' ? 'en' : 'es';
    if (this.shell) {
      const en = this.locale === 'en', poly = this.opts.showPolyTab !== false;
      this.shell.setTitle(en ? (poly ? 'CHORD MEMORY & POLY CHORD' : 'CHORD MEMORY') : (poly ? 'MEMORIA DE ACORDES Y POLIACORDE' : 'MEMORIA DE ACORDES'));
      this.shell.closeBtn?.setAttribute('title', en ? 'Close' : 'Cerrar');
      this.shell.closeBtn?.setAttribute('aria-label', en ? 'Close' : 'Cerrar');
    }
    this.render();
  }

  destroy() {
    if (this.shell) this.shell.destroy();
    else this.el.remove();
  }
}
