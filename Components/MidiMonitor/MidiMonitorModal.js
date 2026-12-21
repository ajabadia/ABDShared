/**
 * ABDShared -- Components/MidiMonitor/MidiMonitorModal.js
 * Universal modeless MIDI Monitor (IN / OUT / INT, ring buffer, filters, pause, copy, bridge tap).
 * Strictly < 190 lines. 100% tokenized CSS. ES/EN bilingual.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { decodeMidiMessage, formatMidiMonitorText } from './midiMonitorDecoder.js';
import { buildMonitorShellSlots, mmonText, renderMonitorRowsHtml } from './midiMonitorView.js';

export class MidiMonitorModal {
  constructor(options = {}) {
    this.options = { maxEntries: 250, locale: 'es', title: '', autoWebMidi: true, ...options };
    this.locale = this.options.locale === 'en' ? 'en' : 'es';
    this.entries = []; this.originMs = Date.now(); this.paused = false;
    this.dirFilter = 'all'; this.chFilter = 0;
    this.cats = new Set(['note', 'cc', 'expr', 'sysex', 'sys']);
    this.rxCount = 0; this.txCount = 0; this.shell = null;
    this.unwraps = []; this.webMidiBindings = []; this.webMidiAccess = null;
    this._renderPending = false;
  }

  _t(k) { return mmonText(this.locale, k); }
  isOpen() { return Boolean(this.shell?.isOpen?.()); }

  open() {
    this._ensureShell();
    this.shell.open();
    if (this.options.autoWebMidi) void this._attachWebMidi();
    this._renderNow();
    return this;
  }

  close() { this.shell?.close?.(); return this; }
  toggle() { return this.isOpen() ? this.close() : this.open(); }

  setLocale(loc) {
    this.locale = loc === 'en' ? 'en' : 'es';
    if (!this.shell) return;
    this.shell.titleEl.textContent = this.options.title || this._t('title');
    this._syncToolbarLabels();
    this._renderNow();
  }

  clear() {
    this.entries = []; this.rxCount = 0; this.txCount = 0; this.originMs = Date.now();
    this._renderNow();
  }

  logRaw(bytes, meta = {}) {
    const entry = decodeMidiMessage(bytes, meta);
    if (entry.dir === 'in') this.rxCount += 1; else this.txCount += 1;
    if (this.paused) { this._updateStats(); return entry; }
    this.entries.push(entry);
    if (this.entries.length > this.options.maxEntries) this.entries.shift();
    this._scheduleRender();
    return entry;
  }

  _chByte(meta) { return Math.max(1, Math.min(16, meta?.ch || 1)) - 1; }
  logNoteOn(note, vel01 = 0.85, meta = {}) {
    const v = vel01 <= 1 ? Math.max(1, Math.min(127, Math.round(vel01 * 127))) : Math.max(1, Math.min(127, Math.round(vel01)));
    return this.logRaw([0x90 | this._chByte(meta), note & 0x7f, v], { dir: 'int', ...meta });
  }
  logNoteOff(note, meta = {}) { return this.logRaw([0x80 | this._chByte(meta), note & 0x7f, 0], { dir: 'int', ...meta }); }
  logCc(cc, val, meta = {}) { return this.logRaw([0xb0 | this._chByte(meta), cc & 0x7f, Math.max(0, Math.min(127, Math.round(val)))], { dir: 'int', ...meta }); }
  logPitchBend(norm, meta = {}) {
    const v14 = Math.max(0, Math.min(16383, Math.round((Math.max(-1, Math.min(1, norm)) + 1) * 8191.5)));
    return this.logRaw([0xe0 | this._chByte(meta), v14 & 0x7f, (v14 >> 7) & 0x7f], { dir: 'int', ...meta });
  }
  logAftertouch(norm, meta = {}) {
    const v = norm <= 1 ? Math.round(norm * 127) : Math.round(norm);
    return this.logRaw([0xd0 | this._chByte(meta), Math.max(0, Math.min(127, v))], { dir: 'int', ...meta });
  }

  wrapBridge(bridge, { dir = 'int', source = 'DSP' } = {}) {
    if (!bridge || typeof bridge !== 'object') return () => {};
    const originals = [];
    const patch = (name, fn) => {
      if (typeof bridge[name] !== 'function') return;
      const orig = bridge[name];
      originals.push([name, orig]);
      bridge[name] = (...args) => { try { fn(...args); } catch { /* ignore */ } return orig.apply(bridge, args); };
    };
    patch('noteOn', (n, v) => this.logNoteOn(n, v ?? 0.85, { dir, source }));
    patch('noteOff', (n) => this.logNoteOff(n, { dir, source }));
    patch('allNotesOff', () => this.logCc(123, 0, { dir, source }));
    patch('setSustainPedal', (down) => this.logCc(64, down ? 127 : 0, { dir, source }));
    patch('setPitchBend', (v) => this.logPitchBend(v, { dir, source }));
    patch('setModWheel', (v) => this.logCc(1, v <= 1 ? v * 127 : v, { dir, source }));
    patch('setAftertouch', (v) => this.logAftertouch(v, { dir, source }));
    patch('sendRawMidi', (b) => this.logRaw(b, { dir: 'out', source }));
    patch('sendSysEx', (b) => this.logRaw(b, { dir: 'out', source }));
    const unwrap = () => { for (const [k, orig] of originals) bridge[k] = orig; originals.length = 0; };
    this.unwraps.push(unwrap);
    return unwrap;
  }

  _ensureShell() {
    if (this.shell) return;
    const slots = buildMonitorShellSlots(this.locale, {
      dirFilter: this.dirFilter, cats: this.cats, maxEntries: this.options.maxEntries,
    });
    this.shell = createModalDialog({
      id: this.options.id || 'abd-midi-monitor-dialog',
      className: 'abd-mmon-dialog', badge: 'MIDI MON',
      title: this.options.title || this._t('title'),
      size: 'lg', mode: 'modeless', draggable: true, resizable: true,
      closeLabel: this._t('close'), ...slots,
    });
    this.shell.dialog.addEventListener('click', (e) => this._onClick(e));
  }

  _onClick(e) {
    const t = e.target?.closest?.('button');
    if (!t) return;
    if (t.dataset.mmonDir) {
      this.dirFilter = t.dataset.mmonDir;
      this.shell.dialog.querySelectorAll('[data-mmon-dir]').forEach((b) => b.classList.toggle('is-active', b.dataset.mmonDir === this.dirFilter));
      this._renderNow();
    } else if (t.dataset.mmonCat) {
      const id = t.dataset.mmonCat;
      if (this.cats.has(id)) this.cats.delete(id); else this.cats.add(id);
      t.classList.toggle('is-active', this.cats.has(id));
      this._renderNow();
    } else if ('mmonChDec' in t.dataset || 'mmonChInc' in t.dataset) {
      this.chFilter = (this.chFilter + ('mmonChInc' in t.dataset ? 1 : 16)) % 17;
      this._syncToolbarLabels(); this._renderNow();
    } else if (t.dataset.mmonAct === 'pause') {
      this.paused = !this.paused; this._syncToolbarLabels(); if (!this.paused) this._renderNow();
    } else if (t.dataset.mmonAct === 'clear') {
      this.clear();
    } else if (t.dataset.mmonAct === 'copy') {
      const txt = formatMidiMonitorText(this._filtered(), this.originMs);
      navigator?.clipboard?.writeText?.(txt).catch?.(() => {});
      t.textContent = this._t('copied'); setTimeout(() => { t.textContent = this._t('copy'); }, 1200);
    }
  }

  _syncToolbarLabels() {
    if (!this.shell) return;
    const pBtn = this.shell.dialog.querySelector('[data-mmon-act="pause"]');
    if (pBtn) { pBtn.textContent = this.paused ? this._t('pause') : this._t('live'); pBtn.classList.toggle('is-live', !this.paused); pBtn.classList.toggle('is-paused', this.paused); }
    const chLbl = this.shell.dialog.querySelector('[data-mmon-ch-lbl]');
    if (chLbl) chLbl.textContent = this.chFilter ? `CH ${String(this.chFilter).padStart(2, '0')}` : this._t('chAll');
  }

  _filtered() {
    return this.entries.filter((e) => (this.dirFilter === 'all' || e.dir === this.dirFilter)
      && (this.chFilter === 0 || e.ch === this.chFilter) && this.cats.has(e.category));
  }

  _scheduleRender() {
    if (!this.isOpen() || this._renderPending) return;
    this._renderPending = true;
    queueMicrotask(() => { this._renderPending = false; this._renderNow(); });
  }

  _updateStats() {
    const st = this.shell?.dialog?.querySelector('[data-mmon-stats]');
    if (st) st.textContent = `RX ${this.rxCount} · TX/INT ${this.txCount} · ${this.entries.length}/${this.options.maxEntries}`;
  }

  _renderNow() {
    this._updateStats();
    const list = this.shell?.dialog?.querySelector('[data-mmon-list]');
    if (!list) return;
    list.innerHTML = renderMonitorRowsHtml(this._filtered(), this.originMs, this._t('empty'));
    list.scrollTop = list.scrollHeight;
  }

  async _attachWebMidi() {
    if (this.webMidiAccess || typeof navigator === 'undefined' || !navigator.requestMIDIAccess) return;
    try {
      this.webMidiAccess = await navigator.requestMIDIAccess({ sysex: true }).catch(() => navigator.requestMIDIAccess({ sysex: false }));
      let count = 0;
      for (const input of this.webMidiAccess.inputs.values()) {
        const cb = (ev) => { if (ev?.data) this.logRaw(ev.data, { dir: 'in', source: input.name || 'MIDI IN' }); };
        input.addEventListener('midimessage', cb);
        this.webMidiBindings.push([input, cb]);
        count += 1;
      }
      const pEl = this.shell?.dialog?.querySelector('[data-mmon-ports]');
      if (pEl) pEl.textContent = `WebMIDI IN: ${count}`;
    } catch { /* ignore */ }
  }

  destroy() {
    for (const u of this.unwraps.splice(0)) u();
    for (const [inp, cb] of this.webMidiBindings.splice(0)) inp.removeEventListener?.('midimessage', cb);
    this.shell?.destroy?.(); this.shell = null;
  }
}

export function createMidiMonitorModal(options) { return new MidiMonitorModal(options); }
