/**
 * ABDShared — Components/SynthEngines/StructuredRompler/romplerDrumView.js
 * Drum Kit pad grid sobre UnitKit con MIDI Auto-Select, Pad Audition, WavePicker y 11 knobs por nota.
 * Strictly < 200 lines. 0 overrides (hereda contexto 'ms2000').
 */

import { BANK_ICONS } from '../../bank/bankIcons.js';
import { escHtml } from '../Common/engineUserPresetsStore.js';
import {
  UnitBindingScope,
  createKitCard,
  mountKitKnob,
  mountKitSegmented,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import {
  ROMPLER_DRUM_QUICK_NOTES, ROMPLER_DRUM_TRIGGERS, ROMPLER_I18N, ROMPLER_PARAM_SPECS,
} from './romplerParamSpecs.js';
import { RomplerWavePicker } from './romplerWavePicker.js';

const DRUM_KNOBS = [
  ['level', ROMPLER_PARAM_SPECS.level], ['pan', ROMPLER_PARAM_SPECS.pan],
  ['cutoffHz', ROMPLER_PARAM_SPECS.cutoffHz], ['resonance', ROMPLER_PARAM_SPECS.resonance],
  ['decayMs', ROMPLER_PARAM_SPECS.decayMs], ['muteGroup', ROMPLER_PARAM_SPECS.muteGroup],
  ['coarseKey', ROMPLER_PARAM_SPECS.coarseKey], ['pitchKeyTrack', ROMPLER_PARAM_SPECS.pitchKeyTrack],
  ['reverbSend', ROMPLER_PARAM_SPECS.reverbSend], ['chorusSend', ROMPLER_PARAM_SPECS.chorusSend],
  ['delaySend', ROMPLER_PARAM_SPECS.delaySend],
];
const QUICK_NOTE_MAP = new Map(ROMPLER_DRUM_QUICK_NOTES.map((n) => [n.note, n]));

export class RomplerDrumView {
  constructor(paneEl, bridge, options = {}) {
    this.paneEl = paneEl;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext(options.engineTypeId || bridge.getDescriptor?.()?.typeId || 'structured_rompler', options);
    this.selectedDrumNote = 36;
    this.midiAutoSelect = true;
    this.auditionOnSelect = true;
    this.padFilter = 'kit';
    this.patchMeta = null;
    this.metaSig = '';
    this.wavePicker = null;
    this.onParamInput = options.onParamInput;
    this.scope = new UnitBindingScope();
    this.render();
  }

  isNotePopulated(note, slotMap) {
    const isPcmKit = slotMap.size > 0 || this.patchMeta?.partials?.[0]?.sourceKind === 1;
    return isPcmKit ? slotMap.has(note) : QUICK_NOTE_MAP.has(note);
  }

  buildPadEntries() {
    const slotMap = new Map((this.patchMeta?.populatedDrumNotes || []).map((s) => [s.note, s]));
    const emptyLbl = this.locale === 'es' ? 'Sin sonido' : 'Empty';
    const mkEntry = (note) => {
      const slot = slotMap.get(note), populated = this.isNotePopulated(note, slotMap);
      const label = populated ? (slot?.waveName || slot?.waveId || QUICK_NOTE_MAP.get(note)?.[this.locale] || `Pad ${note}`) : emptyLbl;
      return { note, populated, label };
    };
    if (this.padFilter === 'all') return Array.from({ length: 128 }, (_, note) => mkEntry(note));
    const notes = new Set(slotMap.keys());
    if (this.padFilter === 'gm') { for (let n = 35; n <= 81; n++) notes.add(n); }
    else { QUICK_NOTE_MAP.forEach((_, n) => notes.add(n)); }
    return [...notes].sort((a, b) => a - b).map(mkEntry);
  }

  render() {
    this.destroy();
    const t = ROMPLER_I18N[this.locale] || ROMPLER_I18N.en;
    const dPrefix = `drum.${this.selectedDrumNote}`;
    const opts = { locale: this.locale, context: this.context, onParamInput: this.onParamInput };
    const slotMeta = this.patchMeta?.populatedDrumNotes?.find((s) => s.note === this.selectedDrumNote);
    const emptyLbl = this.locale === 'es' ? 'Sin sonido' : 'Empty';
    const padTitle = slotMeta?.waveName || QUICK_NOTE_MAP.get(this.selectedDrumNote)?.[this.locale] || `${t.drumNote} ${this.selectedDrumNote}`;
    const pads = this.buildPadEntries();

    this.paneEl.innerHTML = `<div class="abd-kit-pane-body" data-el="drum-body"></div>`;
    const body = this.paneEl.querySelector('[data-el="drum-body"]');

    const padCard = createKitCard(body, { id: 'rompler-drum-pads', title: `${t.drumNote} ${this.selectedDrumNote} — ${padTitle}`, hasHeaderActions: true });
    padCard.actionsEl.innerHTML = `
      <div class="abd-epb-seg" role="group" aria-label="Pad view filter">
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="kit" aria-pressed="${this.padFilter === 'kit'}">${t.padFilterKit}</button>
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="gm" aria-pressed="${this.padFilter === 'gm'}">${t.padFilterGm}</button>
        <button type="button" class="abd-epb-seg-btn" data-pad-filter="all" aria-pressed="${this.padFilter === 'all'}">${t.padFilterAll}</button>
      </div>
      <button type="button" class="btn btn-xs btn-outline" data-act="midi-auto" aria-pressed="${this.midiAutoSelect}">${t.midiAuto}</button>
      <button type="button" class="btn btn-xs btn-outline" data-act="audition-pad" aria-pressed="${this.auditionOnSelect}">${BANK_ICONS.audition} <span>${t.auditionPad}</span></button>
      <button type="button" class="btn btn-xs btn-outline" data-act="note-dec" aria-label="Previous note">-</button>
      <input type="number" class="abd-epb-note-jump" data-el="drum-note-jump" min="0" max="127" value="${this.selectedDrumNote}" aria-label="${escHtml(t.drumSelect)}" />
      <button type="button" class="btn btn-xs btn-outline" data-act="note-inc" aria-label="Next note">+</button>`;

    const padGrid = document.createElement('div');
    padGrid.className = 'abd-pad-grid';
    padGrid.dataset.el = 'pad-grid';
    padGrid.innerHTML = pads.map((p) => `
      <button type="button" class="abd-pad-card ${p.populated ? 'is-populated' : 'is-empty'}" data-drum-note="${p.note}" aria-pressed="${p.populated && p.note === this.selectedDrumNote}" aria-disabled="${!p.populated}"${p.populated ? '' : ` disabled title="${escHtml(emptyLbl)}"`}>
        <span class="abd-pad-note">#${p.note}</span>
        <span class="abd-pad-wave">${escHtml(p.label)}</span>
      </button>`).join('');
    padCard.bodyEl.appendChild(padGrid);

    const editCard = createKitCard(body, { id: 'rompler-drum-edit', title: `${padTitle} · ${t.triggerMode}` });
    const topRow = document.createElement('div'); topRow.className = 'abd-kit-row';
    const waveMount = document.createElement('div'); waveMount.className = 'abd-engine-flex-1'; waveMount.dataset.el = 'drum-wave-mount';
    const trigWrap = document.createElement('div'); trigWrap.dataset.el = 'drum-trig';
    const knobsRow = document.createElement('div'); knobsRow.className = 'abd-kit-controls'; knobsRow.dataset.el = 'drum-knobs';
    topRow.append(waveMount, trigWrap);
    editCard.bodyEl.append(topRow, knobsRow);

    this.paneEl.querySelector('[data-act="note-dec"]')?.addEventListener('click', () => this.selectDrumNote(this.selectedDrumNote - 1, false));
    this.paneEl.querySelector('[data-el="drum-note-jump"]')?.addEventListener('change', (e) => {
      const n = Number(e.target.value); if (Number.isFinite(n)) this.selectDrumNote(n, false);
    });
    this.paneEl.querySelector('[data-act="note-inc"]')?.addEventListener('click', () => this.selectDrumNote(this.selectedDrumNote + 1, false));
    this.paneEl.querySelector('[data-act="audition-pad"]')?.addEventListener('click', (e) => {
      this.auditionOnSelect = !this.auditionOnSelect;
      e.currentTarget.setAttribute('aria-pressed', this.auditionOnSelect ? 'true' : 'false');
    });
    this.paneEl.querySelector('[data-act="midi-auto"]')?.addEventListener('click', (e) => {
      this.midiAutoSelect = !this.midiAutoSelect;
      e.currentTarget.setAttribute('aria-pressed', this.midiAutoSelect ? 'true' : 'false');
    });
    this.paneEl.querySelectorAll('[data-pad-filter]').forEach((b) => b.addEventListener('click', () => {
      this.padFilter = b.dataset.padFilter; this.render(); this.scope.sync(this.bridge.getState?.() || {}, this.bridge);
    }));
    this.paneEl.querySelectorAll('[data-drum-note]').forEach((btn) => btn.addEventListener('click', () => {
      if (!btn.disabled) this.selectDrumNote(Number(btn.dataset.drumNote), true);
    }));

    this.wavePicker = new RomplerWavePicker(waveMount, this.bridge, {
      locale: this.locale, targetKind: 'drum_wave', targetIndex: this.selectedDrumNote,
    });
    if (slotMeta) this.wavePicker.setMeta(slotMeta);

    mountKitSegmented(trigWrap, this.scope, this.bridge, {
      key: `${dPrefix}.triggerMode`, label: t.triggerMode, choices: ROMPLER_DRUM_TRIGGERS, default: 0,
    }, opts);
    for (const [sub, s] of DRUM_KNOBS) {
      mountKitKnob(knobsRow, this.scope, this.bridge, { ...s, key: `${dPrefix}.${sub}` }, { ...opts, size: 'sm' });
    }
  }

  selectDrumNote(note, triggerAudition = false) {
    this.selectedDrumNote = Math.max(0, Math.min(127, note));
    this.render();
    this.scope.sync(this.bridge.getState?.() || {}, this.bridge);
    if (triggerAudition && this.auditionOnSelect) this.bridge.auditionNote?.(this.selectedDrumNote, 0.9, 180);
  }

  sync(state = {}) {
    if (this.midiAutoSelect && (state.gate ?? 0) >= 0.5 && Number.isFinite(state.activeNote)) {
      const next = Math.max(0, Math.min(127, Math.round(state.activeNote)));
      if (next !== this.selectedDrumNote) { this.selectedDrumNote = next; this.render(); }
    }
    this.scope.sync(state, this.bridge);
  }

  syncMeta(patchMeta) {
    const notes = patchMeta?.populatedDrumNotes || [];
    const nextSig = `${patchMeta?.partials?.[0]?.sourceKind ?? ''}:${notes.map((s) => `${s.note}=${s.waveId}`).join(',')}`;
    this.patchMeta = patchMeta;
    if (notes.length > 0 && !notes.some((s) => s.note === this.selectedDrumNote)) {
      this.selectedDrumNote = notes.find((s) => s.note === 36)?.note ?? notes[0].note;
    }
    if (this.metaSig !== nextSig) {
      this.metaSig = nextSig; this.render();
      this.scope.sync(this.bridge.getState?.() || {}, this.bridge);
      return;
    }
    const slotMeta = notes.find((s) => s.note === this.selectedDrumNote);
    if (slotMeta) this.wavePicker?.setMeta(slotMeta);
  }

  setParamVisual(key, value) { this.scope.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); }
  destroy() { this.wavePicker?.destroy(); this.wavePicker = null; this.scope.destroy(); }
}
