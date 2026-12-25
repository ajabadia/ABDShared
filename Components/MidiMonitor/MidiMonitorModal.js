/**
 * ABDShared -- Components/MidiMonitor/MidiMonitorModal.js
 * Universal modeless MIDI Monitor (IN / OUT / INT, NRPN/RPN, semantic spec, rate, export).
 * Strictly < 185 lines. 100% tokenized CSS. ES/EN bilingual.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import {
  decodeMidiMessage, formatMidiMonitorJson, formatMidiMonitorText, triggerMonitorDownload,
} from './midiMonitorDecoder.js';
import { createMidiSemanticResolver, createNrpnRpnTracker } from './midiMonitorSemantics.js';
import { attachWebMidiToMonitor, wrapBridgeToMonitor } from './midiMonitorTap.js';
import { buildMonitorShellSlots, mmonText, renderMonitorRowsHtml } from './midiMonitorView.js';

const DIR_MAP = ['in', 'out', 'int'];

export class MidiMonitorModal {
  constructor(options = {}) {
    this.options = { maxEntries: 250, locale: 'es', title: '', autoWebMidi: true, ...options };
    this.locale = this.options.locale === 'en' ? 'en' : 'es';
    this.entries = []; this.originMs = Date.now(); this.paused = false;
    this.dirFilter = 'all'; this.chFilter = 0;
    this.cats = new Set(['note', 'cc', 'expr', 'sysex', 'sys']);
    this.rxCount = 0; this.txCount = 0; this.shell = null;
    this.unwraps = []; this.webMidiBindings = []; this.webMidiAccess = null;
    this._renderPending = false; this._rateStamps = [];
    this.nrpnTracker = createNrpnRpnTracker();
    this.resolver = createMidiSemanticResolver(this.options.parameterSpec || this.options.parameters || null);
  }

  _t(k) { return mmonText(this.locale, k); }
  isOpen() { return Boolean(this.shell?.isOpen?.()); }
  setParameterSpec(specOrParams) { this.resolver = createMidiSemanticResolver(specOrParams); }

  open() {
    this._ensureShell();
    this.shell.open();
    if (this.options.autoWebMidi) void attachWebMidiToMonitor(this);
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
    this.entries = []; this.rxCount = 0; this.txCount = 0;
    this.originMs = Date.now(); this._rateStamps = [];
    this.nrpnTracker.reset();
    this._renderNow();
  }

  getEventRate(nowMs = Date.now()) {
    const cutoff = nowMs - 1000;
    while (this._rateStamps.length && this._rateStamps[0] < cutoff) this._rateStamps.shift();
    return this._rateStamps.length;
  }

  logRaw(bytes, meta = {}) {
    const entry = decodeMidiMessage(bytes, meta, { nrpnTracker: this.nrpnTracker, resolver: this.resolver });
    if (entry.dir === 'in') this.rxCount += 1; else this.txCount += 1;
    this._rateStamps.push(entry.tsMs);
    if (this._rateStamps.length > 512) this._rateStamps.shift();
    if (this.paused) { this._updateStats(); return entry; }
    this.entries.push(entry);
    if (this.entries.length > this.options.maxEntries) this.entries.shift();
    this._scheduleRender();
    return entry;
  }

  ingestNativeEvents(events = []) {
    if (!Array.isArray(events)) return;
    for (const ev of events) {
      if (!ev?.bytes?.length) continue;
      const dir = typeof ev.direction === 'number' ? (DIR_MAP[ev.direction] || 'in') : (ev.dir || 'in');
      this.logRaw(ev.bytes, { dir, source: ev.source || 'Native', tsMs: ev.tsMs, fullLength: ev.fullLength });
    }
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

  wrapBridge(bridge, opts) {
    const unwrap = wrapBridgeToMonitor(this, bridge, opts);
    this.unwraps.push(unwrap);
    return unwrap;
  }

  _ensureShell() {
    if (this.shell) return;
    const slots = buildMonitorShellSlots(this.locale, { dirFilter: this.dirFilter, cats: this.cats, maxEntries: this.options.maxEntries });
    this.shell = createModalDialog({
      id: this.options.id || 'abd-midi-monitor-dialog', className: 'abd-mmon-dialog', badge: 'MIDI MON',
      title: this.options.title || this._t('title'), size: 'lg', mode: 'modeless', draggable: true, resizable: true,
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
      navigator?.clipboard?.writeText?.(formatMidiMonitorText(this._filtered(), this.originMs)).catch?.(() => {});
      t.textContent = this._t('copied'); setTimeout(() => { t.textContent = this._t('copy'); }, 1200);
    } else if (t.dataset.mmonAct === 'export-txt') {
      triggerMonitorDownload('midi-monitor.txt', formatMidiMonitorText(this._filtered(), this.originMs), 'text/plain;charset=utf-8');
    } else if (t.dataset.mmonAct === 'export-json') {
      triggerMonitorDownload('midi-monitor.json', formatMidiMonitorJson(this._filtered(), { originMs: this.originMs }), 'application/json;charset=utf-8');
    }
  }

  _syncToolbarLabels() {
    if (!this.shell) return;
    const pBtn = this.shell.dialog.querySelector('[data-mmon-act="pause"]');
    if (pBtn) { pBtn.textContent = this.paused ? this._t('pause') : this._t('live'); pBtn.classList.toggle('is-live', !this.paused); pBtn.classList.toggle('is-paused', this.paused); }
    for (const [act, key] of [['clear', 'clear'], ['copy', 'copy']]) {
      const btn = this.shell.dialog.querySelector(`[data-mmon-act="${act}"]`);
      if (btn) btn.textContent = this._t(key);
    }
    this.shell.dialog.querySelectorAll('[data-mmon-col]').forEach((el) => { el.textContent = this._t(el.dataset.mmonCol); });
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
    if (st) st.textContent = `RX ${this.rxCount} · TX/INT ${this.txCount} · ${this.entries.length}/${this.options.maxEntries} · ${this.getEventRate()} ev/s`;
  }

  _renderNow() {
    this._updateStats();
    const list = this.shell?.dialog?.querySelector('[data-mmon-list]');
    if (!list) return;
    list.innerHTML = renderMonitorRowsHtml(this._filtered(), this.originMs, this._t('empty'));
    list.scrollTop = list.scrollHeight;
  }

  destroy() {
    for (const u of this.unwraps.splice(0)) u();
    for (const [inp, cb] of this.webMidiBindings.splice(0)) inp.removeEventListener?.('midimessage', cb);
    this.shell?.destroy?.(); this.shell = null;
  }
}

export function createMidiMonitorModal(options) { return new MidiMonitorModal(options); }
