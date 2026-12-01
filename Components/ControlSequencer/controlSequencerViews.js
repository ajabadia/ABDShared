/**
 * ABDShared — ControlSequencer/controlSequencerViews.js
 * Markup template for ControlSequencerModal (16/32 bipolar steps DOM + Canvas + tracks).
 * Strictly < 130 lines. 100% tokenized. Zero emojis.
 */

import {
  SEQ_CLOCK_DIVIDERS,
  SEQ_FACTORY_PRESETS,
  SEQ_KEY_LOOP_MODES,
} from './controlSequencerContract.js';

export function buildControlSequencerHtml(state, locale = 'es', opts = {}) {
  const isEs = locale === 'es';
  const isCanvas = state.viewMode === 'canvas';
  const maxSteps = opts.maxSteps || 32;
  const range = opts.stepRange || { min: -128, max: 127, step: 1 };
  const steps = Array.from({ length: maxSteps }, (_, i) => Number(state.steps?.[i]) || 0);
  const tracks = Array.isArray(opts.tracks) && opts.tracks.length > 1 ? opts.tracks : null;

  const tracksHtml = tracks ? `
    <div class="abd-seq-tracks">
      ${tracks.map((t, i) => `<button type="button" class="abd-seq-toggle-btn${state.activeTrack === i ? ' is-active' : ''}" data-act="seq-track" data-track="${i}" aria-pressed="${state.activeTrack === i}">${t}</button>`).join('')}
    </div>` : '';

  return `
    <div class="abd-seq-shell">
      <header class="abd-seq-head" data-drag-handle>
        <div class="abd-seq-head-left">
          <h3 class="abd-seq-title">${isEs ? `SECUENCIADOR DE CONTROL (${maxSteps} PASOS)` : `CONTROL SEQUENCER (${maxSteps} STEPS)`}</h3>
          <button type="button" class="abd-seq-power-btn${state.enabled ? ' is-on' : ''}" data-act="toggle-power" aria-pressed="${Boolean(state.enabled)}">
            <span class="abd-seq-led"></span><span>${state.enabled ? 'ON' : 'OFF'}</span>
          </button>
          ${tracksHtml}
        </div>
        <div class="abd-seq-head-right">
          <div class="abd-seq-view-toggle">
            <button type="button" class="abd-seq-toggle-btn${!isCanvas ? ' is-active' : ''}" data-view="dom" aria-pressed="${!isCanvas}">DOM</button>
            <button type="button" class="abd-seq-toggle-btn${isCanvas ? ' is-active' : ''}" data-view="canvas" aria-pressed="${isCanvas}">Canvas</button>
          </div>
          ${opts.embedded ? '' : '<button type="button" class="abd-seq-close-btn" data-act="close" aria-label="Close">X</button>'}
        </div>
      </header>
      <div class="abd-seq-body">
        <div class="abd-seq-stage">
          <div class="abd-seq-steps-grid" data-el="dom-grid" style="grid-template-columns:repeat(${maxSteps},minmax(0,1fr))"${isCanvas ? ' hidden' : ''}>
            ${steps.map((v, i) => `
              <label class="abd-seq-step-col${i >= state.length ? ' is-muted' : ''}${state.activeStep === i ? ' is-playing' : ''}" data-step-col="${i}">
                <input type="range" class="abd-seq-step-range" data-act="seq-step" data-step="${i}" min="${range.min}" max="${range.max}" step="${range.step}" value="${v}" aria-label="Step ${i + 1}" />
                <span class="abd-seq-step-idx">${i + 1}</span>
              </label>
            `).join('')}
          </div>
          <div class="abd-seq-canvas-wrap" data-el="canvas-wrap"${isCanvas ? '' : ' hidden'}></div>
        </div>
        <div class="abd-seq-ctrls-grid">
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label" for="abd-seq-clock">${isEs ? 'RELOJ' : 'CLOCK'}</label>
            <select class="abd-seq-select" id="abd-seq-clock" data-act="clock">
              ${SEQ_CLOCK_DIVIDERS.map((c) => `<option value="${c.id}"${c.id === state.clock ? ' selected' : ''}>${c.label}</option>`).join('')}
            </select>
          </div>
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label" for="abd-seq-length">${isEs ? 'LONGITUD' : 'LENGTH'}</label>
            <select class="abd-seq-select" id="abd-seq-length" data-act="length">
              ${Array.from({ length: maxSteps - 1 }, (_, k) => k + 2).map((n) => `<option value="${n}"${n === state.length ? ' selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label" for="abd-seq-keyloop">KEY / LOOP</label>
            <select class="abd-seq-select" id="abd-seq-keyloop" data-act="keyLoop">
              ${SEQ_KEY_LOOP_MODES.map((m) => `<option value="${m.id}"${m.id === state.keyLoop ? ' selected' : ''}>${m.label}</option>`).join('')}
            </select>
          </div>
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label">SWING <span id="abd-seq-swing-val">${state.swing}%</span></label>
            <input type="range" class="abd-seq-range" min="50" max="75" step="1" value="${state.swing}" data-act="swing" />
          </div>
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label">SLEW <span id="abd-seq-slew-val">${state.slewRate}</span></label>
            <input type="range" class="abd-seq-range" min="0" max="255" step="1" value="${state.slewRate}" data-act="slewRate" />
          </div>
          <div class="abd-seq-ctrl-group">
            <label class="abd-seq-label" for="abd-seq-preset">PRESET</label>
            <div class="abd-seq-preset-row">
              <select class="abd-seq-select" id="abd-seq-preset" data-act="preset-select">
                ${SEQ_FACTORY_PRESETS.map((p) => `<option value="${p.id}"${p.id === state.selectedPreset ? ' selected' : ''}>${p.name}</option>`).join('')}
              </select>
              <button type="button" class="abd-seq-btn" data-act="load-preset">${isEs ? 'Cargar' : 'Load'}</button>
              <button type="button" class="abd-seq-btn" data-act="save-preset">${isEs ? 'Guardar' : 'Save'}</button>
              <button type="button" class="abd-seq-btn abd-seq-btn--danger" data-act="seq-reset">RESET</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}
