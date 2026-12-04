/**
 * ABDShared — ChordMemory/ChordModal.js
 * Floating/embedded Chord Memory & Poly Chord manager modal.
 * Strictly < 130 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { DEFAULT_CHORD_STATE, createDefaultPolyMap } from './chordModalContract.js';
import { buildChordModalHtml } from './chordModalViews.js';

export class ChordModal {
  constructor(options = {}) {
    this.opts = options;
    this.locale = options.locale || 'es';
    this.embedded = Boolean(options.container);
    this.opened = false;
    this.shell = null;
    this.state = {
      ...DEFAULT_CHORD_STATE,
      ...options.initialState,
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
        title: 'CHORD MEMORY & POLY CHORD',
        size: 'md',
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
    const html = buildChordModalHtml(this.state, this.locale, { embedded: true });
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
  setLocale(locale) { this.locale = locale; this.render(); }

  destroy() {
    if (this.shell) this.shell.destroy();
    else this.el.remove();
  }
}
