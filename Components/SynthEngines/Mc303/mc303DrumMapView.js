/**
 * ABDShared — Components/SynthEngines/Mc303/mc303DrumMapView.js
 * Pad Matrix (Kit / GM / All) + MIDI Auto + Audition + 2-phase single-pad Inspector + Reset Pad.
 * Strictly < 195 lines. 0 #hex/rgb literals.
 */

import { BANK_ICONS } from '../../bank/bankIcons.js';
import {
  UnitBindingScope, createKitCard, mountKitBlock, resolveUnitContext, safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { escHtml } from '../Common/engineUserPresetsStore.js';
import { buildMc303DrumPadBlock } from './mc303Blocks.js';
import { MC303_DRUM_PAD_DEFAULTS, MC303_DRUM_QUICK_NOTES } from './mc303ParamSpecs.js';

const QUICK_MAP = new Map(MC303_DRUM_QUICK_NOTES.map((n) => [n.note, n]));
const PAD_FIELDS = Object.keys(MC303_DRUM_PAD_DEFAULTS);

export class Mc303DrumMapView {
  constructor(paneEl, bridge, options = {}) {
    this.paneEl = paneEl;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.unitId || 'mc303_synth', options);
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.onParamInput = options.onParamInput;
    this.onPadEdited = options.onPadEdited;
    this.selectedNote = 36;
    this.midiAuto = true;
    this.auditionOnSelect = true;
    this.padFilter = 'kit';
    this.scope = new UnitBindingScope();
    this.inspectorApi = null;
    this.render();
  }

  getPopulatedNotes() {
    return MC303_DRUM_QUICK_NOTES.map((n) => n.note);
  }

  isPadEdited(note) {
    const st = this.bridge?.getState?.() || {};
    return PAD_FIELDS.some((f) => {
      const k = `drum.${note}.${f}`;
      const raw = st[k] ?? this.bridge?.getParam?.(k);
      if (raw === undefined || !Number.isFinite(Number(raw))) return false;
      return Math.abs(Number(raw) - MC303_DRUM_PAD_DEFAULTS[f]) > 0.01;
    });
  }

  _buildEntries() {
    const es = this.locale === 'es';
    const empty = es ? 'Sin asignar' : 'Empty';
    const mk = (note) => {
      const q = QUICK_MAP.get(note);
      return { note, populated: Boolean(q), label: q ? q[this.locale] : empty, edited: this.isPadEdited(note) };
    };
    if (this.padFilter === 'all') return Array.from({ length: 128 }, (_, n) => mk(n));
    if (this.padFilter === 'gm') return Array.from({ length: 47 }, (_, i) => mk(35 + i));
    return MC303_DRUM_QUICK_NOTES.map((n) => mk(n.note));
  }

  selectNote(note, audition = false) {
    const clamped = Math.max(0, Math.min(127, Math.round(Number(note) || 0)));
    this.selectedNote = clamped;
    safeSetBridgeParam(this.bridge, 'drum.selectedNote', clamped);
    if (audition && this.auditionOnSelect) this.bridge?.auditionNote?.(clamped, 0.9, 180);
    this.render();
  }

  handleMidiNote(note) {
    if (this.midiAuto) this.selectNote(note, false);
  }

  resetPad(note = this.selectedNote) {
    for (const [field, defVal] of Object.entries(MC303_DRUM_PAD_DEFAULTS)) {
      safeSetBridgeParam(this.bridge, `drum.${note}.${field}`, defVal);
    }
    this.onPadEdited?.(note);
    this.render();
  }

  resetKit() {
    for (const n of this.getPopulatedNotes()) {
      for (const [field, defVal] of Object.entries(MC303_DRUM_PAD_DEFAULTS)) {
        safeSetBridgeParam(this.bridge, `drum.${n}.${field}`, defVal);
      }
    }
    this.onPadEdited?.(this.selectedNote);
    this.render();
  }

  render() {
    this.destroy();
    if (!this.paneEl) return;
    const es = this.locale === 'es';
    const pads = this._buildEntries();
    const padName = QUICK_MAP.get(this.selectedNote)?.[this.locale] || `Pad #${this.selectedNote}`;

    this.paneEl.innerHTML = `<div class="abd-kit-pane-body" data-el="mc303-drum-body"></div>`;
    const body = this.paneEl.querySelector('[data-el="mc303-drum-body"]');

    const padCard = createKitCard(body, {
      id: 'mc303-drum-pads',
      title: `${es ? 'Matriz Drum Kit' : 'Drum Kit Matrix'} · #${this.selectedNote} ${padName}`,
      hasHeaderActions: true,
    });
    padCard.actionsEl.innerHTML = `
      <div class="abd-epb-seg" role="group" aria-label="Pad view filter">
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="kit" aria-pressed="${this.padFilter === 'kit'}">Kit</button>
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="gm" aria-pressed="${this.padFilter === 'gm'}">GM (35..81)</button>
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="all" aria-pressed="${this.padFilter === 'all'}">All (0..127)</button>
      </div>
      <button type="button" class="btn btn-xs btn-outline" data-act="midi-auto" aria-pressed="${this.midiAuto}">MIDI Auto</button>
      <button type="button" class="btn btn-xs btn-outline" data-act="audition-pad" aria-pressed="${this.auditionOnSelect}">${BANK_ICONS.audition} <span>Audition</span></button>
      <button type="button" class="btn btn-xs btn-outline" data-act="note-dec" aria-label="Previous note">-</button>
      <input type="number" class="abd-epb-note-jump" data-el="drum-note-jump" min="0" max="127" value="${this.selectedNote}" aria-label="Drum note" />
      <button type="button" class="btn btn-xs btn-outline" data-act="note-inc" aria-label="Next note">+</button>`;

    const grid = document.createElement('div');
    grid.className = 'abd-pad-grid';
    grid.dataset.el = 'pad-grid';
    grid.innerHTML = pads.map((p) => `
      <button type="button" class="abd-pad-card ${p.populated ? 'is-populated' : 'is-empty'}" data-drum-note="${p.note}"
        data-edited="${p.edited ? 'true' : 'false'}" aria-pressed="${p.note === this.selectedNote}">
        <span class="abd-pad-note">#${p.note}</span>
        <span class="abd-pad-wave">${escHtml(p.label)}</span>
      </button>`).join('');
    padCard.bodyEl.appendChild(grid);

    const inspHost = document.createElement('div');
    inspHost.dataset.el = 'mc303-pad-inspector';
    body.appendChild(inspHost);
    const block = buildMc303DrumPadBlock(this.selectedNote, `${padName} (#${this.selectedNote})`);
    this.inspectorApi = mountKitBlock(inspHost, this.scope, this.bridge, block, {
      locale: this.locale,
      context: this.context,
      onOpenDrawer: this.onOpenDrawer,
      onParamInput: (k, v) => { this.onParamInput?.(k, v); this._refreshEditedBadge(); this.onPadEdited?.(this.selectedNote); },
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-xs btn-outline';
    resetBtn.dataset.act = 'reset-pad';
    resetBtn.textContent = 'Reset Pad';
    resetBtn.addEventListener('click', () => this.resetPad(this.selectedNote));
    this.inspectorApi.card.actionsEl?.prepend(resetBtn);

    this._bindEvents(padCard.actionsEl, grid);
    this.scope.syncAll();
  }

  _bindEvents(actionsEl, grid) {
    actionsEl.querySelectorAll('[data-pad-filter]').forEach((b) => b.addEventListener('click', () => {
      this.padFilter = b.dataset.padFilter; this.render();
    }));
    actionsEl.querySelector('[data-act="midi-auto"]')?.addEventListener('click', (e) => {
      this.midiAuto = !this.midiAuto; e.currentTarget.setAttribute('aria-pressed', String(this.midiAuto));
    });
    actionsEl.querySelector('[data-act="audition-pad"]')?.addEventListener('click', (e) => {
      this.auditionOnSelect = !this.auditionOnSelect; e.currentTarget.setAttribute('aria-pressed', String(this.auditionOnSelect));
    });
    actionsEl.querySelector('[data-act="note-dec"]')?.addEventListener('click', () => this.selectNote(this.selectedNote - 1, false));
    actionsEl.querySelector('[data-act="note-inc"]')?.addEventListener('click', () => this.selectNote(this.selectedNote + 1, false));
    actionsEl.querySelector('[data-el="drum-note-jump"]')?.addEventListener('change', (e) => {
      const n = Number(e.target.value); if (Number.isFinite(n)) this.selectNote(n, false);
    });
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-drum-note]');
      if (btn) this.selectNote(Number(btn.dataset.drumNote), true);
    });
  }

  _refreshEditedBadge() {
    const btn = this.paneEl?.querySelector(`[data-drum-note="${this.selectedNote}"]`);
    if (btn) btn.dataset.edited = this.isPadEdited(this.selectedNote) ? 'true' : 'false';
  }

  sync() {
    this.scope.syncAll();
    this._refreshEditedBadge();
  }

  destroy() {
    this.inspectorApi?.destroy?.();
    this.inspectorApi = null;
    this.scope.destroy();
  }
}
