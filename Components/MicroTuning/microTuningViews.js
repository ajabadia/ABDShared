/**
 * ABDShared — MicroTuning/microTuningViews.js
 * Markup template for MicroTuningModal (< 90 lines, 100% tokenized).
 */

import { MICRO_TUNING_PRESETS, NOTE_NAMES, formatCents, getTuningPreset } from './microTuningContract.js';

export const MICRO_TUNING_I18N = {
  es: { badge: 'TUNE', title: 'MICRO-AFINACIÓN', close: 'Cerrar', presets: 'TEMPERAMENTOS', notes: '12 NOTAS (CENTS)', reset: 'RESET (12-TET)', custom: 'Personalizado', noteAria: (n) => `Desviación de ${n} en cents` },
  en: { badge: 'TUNE', title: 'MICRO-TUNING', close: 'Close', presets: 'TEMPERAMENTS', notes: '12 NOTES (CENTS)', reset: 'RESET (12-TET)', custom: 'Custom', noteAria: (n) => `${n} deviation in cents` },
};

export function buildMicroTuningHtml(state, locale = 'es') {
  const i18n = MICRO_TUNING_I18N[locale] || MICRO_TUNING_I18N.es;
  const cents = state.cents || new Array(12).fill(0);
  return `
    <div class="abd-tuning-shell" data-tuning-shell>
      <div class="abd-tuning-top">
        <div class="abd-tuning-sec-label">${i18n.presets}</div>
        <button type="button" class="abd-tuning-reset" data-act="reset-tuning">${i18n.reset}</button>
      </div>
      <div class="abd-tuning-presets" role="group" aria-label="${i18n.presets}">
        ${MICRO_TUNING_PRESETS.map((p) => `<button type="button" class="abd-tuning-chip${state.presetId === p.id ? ' is-active' : ''}" data-tuning-preset="${p.id}" aria-pressed="${state.presetId === p.id}">${p.label}</button>`).join('')}
      </div>
      <div class="abd-tuning-custom-row">${state.presetId === 'custom' ? i18n.custom : `${i18n.notes} — ${getTuningPreset(state.presetId).label}`}</div>
      <div class="abd-tuning-rows">
        ${NOTE_NAMES.map((name, i) => `<div class="abd-tuning-row" data-tuning-row="${i}">
          <span class="abd-tuning-note">${name}</span>
          <input type="range" class="abd-tuning-slider" min="-100" max="100" step="0.1" value="${Number(cents[i]) || 0}" data-tuning-slider="${i}" aria-label="${i18n.noteAria(name)}">
          <span class="abd-tuning-value" data-tuning-value="${i}">${formatCents(cents[i])}</span>
        </div>`).join('')}
      </div>
    </div>`;
}
