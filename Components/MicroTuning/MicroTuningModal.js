/**
 * ABDShared — MicroTuning/MicroTuningModal.js
 * Universal modeless 12-note micro-tuning modal (cents -100..+100, historical temperaments).
 * Strictly < 200 lines.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { NOTE_NAMES, normalizeCents12, matchTuningPreset, getTuningPreset, formatCents } from './microTuningContract.js';
import { buildMicroTuningHtml, MICRO_TUNING_I18N } from './microTuningViews.js';

export class MicroTuningModal {
  constructor(options = {}) {
    this.opts = options;
    this.locale = options.locale === 'en' ? 'en' : 'es';
    this.state = {
      cents: normalizeCents12(options.initialCents ?? options.cents ?? []),
      presetId: '12tet',
    };
    this.state.presetId = matchTuningPreset(this.state.cents) || 'custom';
    const i18n = MICRO_TUNING_I18N[this.locale];
    this.shell = createModalDialog({
      className: 'abd-tuning-dialog',
      badge: i18n.badge,
      title: i18n.title,
      size: 'md',
      mode: 'modeless',
      closeLabel: i18n.close,
      onClose: () => this.opts.onClose?.(),
    });
    this.el = this.shell.dialog;
    this.bindEvents();
    this.render();
  }

  render() {
    const i18n = MICRO_TUNING_I18N[this.locale] || MICRO_TUNING_I18N.es;
    this.shell.setBadge(i18n.badge);
    this.shell.setTitle(i18n.title);
    this.shell.closeBtn.title = i18n.close;
    this.shell.closeBtn.setAttribute('aria-label', i18n.close);
    this.shell.setContent(buildMicroTuningHtml(this.state, this.locale));
  }

  bindEvents() {
    const onSlider = (ev) => {
      const input = ev.target?.closest?.('[data-tuning-slider]');
      if (!input) return;
      const idx = Number(input.dataset.tuningSlider);
      if (!Number.isInteger(idx) || idx < 0 || idx >= 12) return;
      const val = Math.round(Math.max(-100, Math.min(100, Number(input.value) || 0)) * 10) / 10;
      if (this.state.cents[idx] === val) return;
      this.state.cents[idx] = val;
      const out = this.el.querySelector(`[data-tuning-value="${idx}"]`);
      if (out) out.textContent = formatCents(val);
      this.state.presetId = matchTuningPreset(this.state.cents) || 'custom';
      this.updatePresetHighlight();
      this.emitChange();
    };
    this.el.addEventListener('input', onSlider);
    this.el.addEventListener('change', onSlider);
    this.el.addEventListener('click', (ev) => {
      const reset = ev.target?.closest?.('[data-act="reset-tuning"]');
      if (reset) { this.applyPreset('12tet'); return; }
      const chip = ev.target?.closest?.('[data-tuning-preset]');
      if (chip) this.applyPreset(chip.dataset.tuningPreset);
    });
  }

  updatePresetHighlight() {
    this.el.querySelectorAll('[data-tuning-preset]').forEach((b) => {
      const on = b.dataset.tuningPreset === this.state.presetId;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const custom = this.el.querySelector('.abd-tuning-custom-row');
    if (custom) {
      const i18n = MICRO_TUNING_I18N[this.locale];
      custom.textContent = this.state.presetId === 'custom' ? i18n.custom : `${i18n.notes} — ${getTuningPreset(this.state.presetId).label}`;
    }
  }

  emitChange() { this.opts.onChange?.(this.getCents()); }

  syncControls() {
    this.el.querySelectorAll('[data-tuning-slider]').forEach((input) => {
      const idx = Number(input.dataset.tuningSlider);
      const val = this.state.cents[idx];
      if (Number(input.value) !== val) input.value = String(val);
      const out = this.el.querySelector(`[data-tuning-value="${idx}"]`);
      if (out) out.textContent = formatCents(val);
    });
    this.updatePresetHighlight();
  }

  applyPreset(id, emit = true) {
    const preset = getTuningPreset(id);
    this.state.cents = normalizeCents12(preset.cents);
    this.state.presetId = preset.id;
    this.syncControls();
    if (emit) this.emitChange();
  }

  setTuning(cents) {
    this.state.cents = normalizeCents12(cents);
    this.state.presetId = matchTuningPreset(this.state.cents) || 'custom';
    this.syncControls();
  }

  getCents() { return this.state.cents.slice(); }
  getNoteName(index) { return NOTE_NAMES[index] || ''; }

  setLocale(locale) {
    const next = locale === 'en' ? 'en' : 'es';
    if (next === this.locale) return;
    this.locale = next;
    this.render();
  }

  open() { this.render(); this.shell.open(); this.opts.onOpen?.(); }
  close() { this.shell.close(); }
  toggle() { if (this.isOpen()) this.close(); else this.open(); }
  isOpen() { return this.shell.isOpen(); }
  destroy() { this.shell.destroy(); }
}
