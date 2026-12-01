/**
 * ABDShared — ChordMemory/ChordModal.js
 * Floating/embedded Chord Memory & Poly Chord manager modal.
 * Strictly < 130 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { attachDialogDrag, bringToFront } from '../../Code/DiagnosticProbe/WebUI/DiagnosticProbeI18n.js';
import { DEFAULT_CHORD_STATE, createDefaultPolyMap } from './chordModalContract.js';
import { buildChordModalHtml } from './chordModalViews.js';

export class ChordModal {
  constructor(options = {}) {
    this.opts = options;
    this.locale = options.locale || 'es';
    this.embedded = Boolean(options.container);
    this.opened = false;
    this.state = {
      ...DEFAULT_CHORD_STATE,
      ...options.initialState,
      polyMap: Array.isArray(options.initialState?.polyMap)
        ? options.initialState.polyMap.map((m) => ({ ...m }))
        : createDefaultPolyMap(),
    };

    this.el = document.createElement(this.embedded ? 'div' : 'dialog');
    this.el.className = 'abd-chord-dialog';
    this.el.setAttribute('aria-label', 'Chord Memory & Poly Chord');
    (options.container || document.body).appendChild(this.el);

    this._onKeyDown = (ev) => { if (ev.key === 'Escape' && this.opened && !this.embedded) this.close(); };
    if (!this.embedded) {
      this.el.addEventListener('close', () => {
        const wasOpen = this.opened;
        this.opened = false;
        window.removeEventListener('keydown', this._onKeyDown);
        if (wasOpen) this.opts.onClose?.();
      });
    }
    this.render();
  }

  render() {
    this.el.innerHTML = buildChordModalHtml(this.state, this.locale, { embedded: this.embedded });
    if (!this.embedded) {
      const handle = this.el.querySelector('.abd-chord-head');
      if (handle) attachDialogDrag(this.el, handle);
    }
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
    this.state = {
      ...this.state,
      ...patch,
      polyMap: Array.isArray(patch.polyMap) ? patch.polyMap.map((m) => ({ ...m })) : this.state.polyMap,
    };
    this.render();
  }

  open(mode) {
    if (mode) this.state.mode = mode === 'poly' ? 'poly' : 'chord';
    this.render();
    if (this.embedded) return;
    this.opened = true;
    if (!this.el.open) {
      if (typeof this.el.show === 'function') this.el.show();
      else this.el.setAttribute('open', '');
    }
    bringToFront(this.el);
    window.addEventListener('keydown', this._onKeyDown);
    this.opts.onOpen?.();
  }

  close() {
    if (this.embedded) return;
    window.removeEventListener('keydown', this._onKeyDown);
    if (!this.opened) return;
    this.opened = false;
    if (this.el.open) {
      if (typeof this.el.close === 'function') this.el.close();
      else this.el.removeAttribute('open');
    }
    this.opts.onClose?.();
  }

  toggle(mode) { if (this.opened) this.close(); else this.open(mode); }
  isOpen() { return this.opened; }
  setLocale(locale) { this.locale = locale; this.render(); }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    this.el.remove();
  }
}
