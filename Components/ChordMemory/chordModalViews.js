/**
 * ABDShared — ChordMemory/chordModalViews.js
 * Markup template for ChordModal (Chord Memory & Poly Chord tabs).
 * Strictly < 115 lines. 100% tokenized. Zero emojis.
 */

import { CHORD_ROOT_KEYS, CHORD_TYPES } from './chordModalContract.js';

export function buildChordModalHtml(state, locale = 'es', opts = {}) {
  const isEs = locale === 'es';
  const isPoly = opts.showPolyTab !== false && state.mode === 'poly';
  const showRoot = opts.showRootKey !== false;
  const showHw = opts.showHwButtons !== false;
  const selKey = Math.min(11, Math.max(0, Number(state.selectedPolyKey) || 0));
  const polyEntry = state.polyMap?.[selKey] || { root: selKey, type: 1 };

  const chordTypes = opts.showMemoryType === false ? CHORD_TYPES.filter((t) => t.id !== 0) : CHORD_TYPES;

  const chordPane = `
    <div class="abd-chord-pane" data-pane="chord"${isPoly ? ' hidden' : ''}>
      <div class="abd-chord-row-between">
        <button type="button" class="abd-chord-toggle${state.chordEnabled ? ' is-on' : ''}" data-act="toggle-chord" aria-pressed="${Boolean(state.chordEnabled)}">
          ${isEs ? 'CHORD MEMORY' : 'CHORD MEMORY'}: ${state.chordEnabled ? 'ON' : 'OFF'}
        </button>
        ${showHw ? `<div class="abd-chord-hw-btns">
          <button type="button" class="abd-chord-btn" data-act="hw-load">${isEs ? 'Leer HW' : 'Load HW'}</button>
          <button type="button" class="abd-chord-btn" data-act="hw-send">${isEs ? 'Enviar HW' : 'Send HW'}</button>
        </div>` : ''}
      </div>
      ${showRoot ? `<div class="abd-chord-sec-label">${isEs ? 'NOTA RAÍZ' : 'ROOT KEY'}</div>
      <div class="abd-chord-grid-4">
        ${CHORD_ROOT_KEYS.map((k, i) => `<button type="button" class="abd-chord-cell${state.chordRoot === i ? ' is-active' : ''}" data-chord-root="${i}">${k}</button>`).join('')}
      </div>` : ''}
      <div class="abd-chord-sec-label">${isEs ? 'TIPO DE ACORDE' : 'CHORD TYPE'}</div>
      <div class="abd-chord-grid-3">
        ${chordTypes.map((t) => `<button type="button" class="abd-chord-cell${state.chordType === t.id ? ' is-active' : ''}" data-chord-type="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div class="abd-chord-row-between">
        <div class="abd-chord-sec-label">${isEs ? 'INTERVALOS (8)' : 'INTERVALS (8)'}</div>
        <div class="abd-chord-hw-btns">
          <button type="button" class="abd-chord-btn${state.learnMode ? ' is-on' : ''}" data-act="learn-chord" aria-pressed="${Boolean(state.learnMode)}">${state.learnMode ? (isEs ? 'GRABANDO...' : 'RECORDING...') : (isEs ? 'APRENDER / GRABAR' : 'LEARN / RECORD')}</button>
          <button type="button" class="abd-chord-btn" data-act="clear-chord">${isEs ? 'LIMPIAR' : 'CLEAR'}</button>
        </div>
      </div>
      <div class="abd-chord-grid-4">
        ${(state.intervals || []).slice(0, 8).map((iv, i) => (Number(iv) < 128
          ? `<button type="button" class="abd-chord-cell is-active" data-chord-slot="${i}">${Number(iv) === 0 ? '0' : `+${Number(iv)}`}</button>`
          : '<span class="abd-chord-cell">--</span>')).join('')}
      </div>
      ${state.learnMode ? `<div class="abd-chord-sec-label">${isEs ? 'Toca notas en el teclado para grabar el acorde' : 'Play notes on the keyboard to record the chord'}</div>` : ''}
    </div>`;

  const polyPane = opts.showPolyTab === false ? '' : `
    <div class="abd-chord-pane" data-pane="poly"${!isPoly ? ' hidden' : ''}>
      <button type="button" class="abd-chord-toggle${state.polyEnabled ? ' is-on' : ''}" data-act="toggle-poly" aria-pressed="${Boolean(state.polyEnabled)}">
        POLY CHORD: ${state.polyEnabled ? 'ON' : 'OFF'}
      </button>
      <div class="abd-chord-sec-label">${isEs ? 'TECLA A ASIGNAR' : 'SELECT KEY TO ASSIGN'}</div>
      <div class="abd-chord-grid-6">
        ${CHORD_ROOT_KEYS.map((k, i) => `<button type="button" class="abd-chord-cell${selKey === i ? ' is-active' : ''}" data-poly-key="${i}">${k}</button>`).join('')}
      </div>
      <div class="abd-chord-assign-box">
        <div class="abd-chord-sec-label">${isEs ? 'ACORDE PARA TECLA' : 'ASSIGNED FOR KEY'}: ${CHORD_ROOT_KEYS[selKey]}</div>
        <div class="abd-chord-grid-6">
          ${CHORD_ROOT_KEYS.map((k, i) => `<button type="button" class="abd-chord-cell${polyEntry.root === i ? ' is-active' : ''}" data-poly-root="${i}">${k}</button>`).join('')}
        </div>
        <div class="abd-chord-grid-4">
          ${CHORD_TYPES.map((t) => `<button type="button" class="abd-chord-cell${polyEntry.type === t.id ? ' is-active' : ''}" data-poly-type="${t.id}">${t.short}</button>`).join('')}
        </div>
      </div>
      <div class="abd-chord-poly-summary">
        ${(state.polyMap || []).map((m, i) => {
          const tName = CHORD_TYPES.find((t) => t.id === m.type)?.short || 'Maj';
          return `<span class="abd-chord-summary-item">${CHORD_ROOT_KEYS[i]}: ${CHORD_ROOT_KEYS[m.root]} ${tName}</span>`;
        }).join('')}
      </div>
    </div>`;

  return `
    <div class="abd-chord-shell">
      <header class="abd-chord-head" data-drag-handle>
        <div class="abd-chord-tabs" role="tablist">
          <button type="button" class="abd-chord-tab${!isPoly ? ' is-active' : ''}" data-chord-tab="chord" role="tab" aria-selected="${!isPoly}">Chord Memory</button>
          ${opts.showPolyTab === false ? '' : `<button type="button" class="abd-chord-tab${isPoly ? ' is-active' : ''}" data-chord-tab="poly" role="tab" aria-selected="${isPoly}">Poly Chord</button>`}
        </div>
        ${opts.embedded ? '' : '<button type="button" class="abd-chord-close" data-act="close" aria-label="Close">X</button>'}
      </header>
      <div class="abd-chord-body">${chordPane}${polyPane}</div>
    </div>`;
}
