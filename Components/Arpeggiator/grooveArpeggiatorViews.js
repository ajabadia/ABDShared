/**
 * ABDShared — Arpeggiator/grooveArpeggiatorViews.js
 * HTML markup template for GrooveArpeggiatorModal (12 motifs, 32-step gate, 64 patterns).
 * Strictly < 155 lines. 100% tokenized. Zero emojis.
 */

import {
  ARP_LATCH_MODES,
  ARP_MOTIFS,
  ARP_PATTERNS,
  ARP_RATES,
  ARP_VEL_GATE_MODES,
} from './grooveArpeggiatorContract.js';

export function buildArpeggiatorHtml(state, locale = 'es', opts = {}) {
  const isEs = locale === 'es';
  const motifs = Array.isArray(opts.motifs) && opts.motifs.length ? opts.motifs : ARP_MOTIFS;
  const rates = Array.isArray(opts.rates) && opts.rates.length ? opts.rates : ARP_RATES;
  const latchModes = Array.isArray(opts.latchModes) && opts.latchModes.length ? opts.latchModes : ARP_LATCH_MODES;
  const maxOctaves = Math.max(1, Number(opts.maxOctaves) || 4);
  const tag = `P${String((state.partIndex ?? 0) + 1).padStart(2, '0')}`;
  const curMotif = motifs.find((m) => m.id === state.motif) || motifs[0];
  const hint = isEs ? curMotif.desc : (curMotif.descEn || curMotif.desc);
  const stepCount = [8, 16, 32].includes(opts.stepCount) ? opts.stepCount : 32;
  const steps = Array.from({ length: stepCount }, (_, i) => (state.steps?.[i] !== undefined ? Number(state.steps[i]) : 1));
  const showPatternSelects = opts.showPatternSelects ?? (opts.showPatternEditor !== false);
  const showStepGrid = opts.showStepGrid ?? (opts.showPatternEditor !== false);

  const actionBtnsHtml = `
    <div class="abd-arp-btn-group">
      <button type="button" class="abd-arp-mini-btn${state.keySync ? ' is-active' : ''}" data-act="keySync" aria-pressed="${Boolean(state.keySync)}">KEY SYNC</button>
      ${typeof opts.onLoadPreset === 'function' ? `<button type="button" class="abd-arp-mini-btn" data-act="load-preset">${isEs ? 'Cargar' : 'Load'}</button>` : ''}
      ${typeof opts.onSavePreset === 'function' ? `<button type="button" class="abd-arp-mini-btn" data-act="save-preset">${isEs ? 'Guardar' : 'Save'}</button>` : ''}
      <button type="button" class="abd-arp-mini-btn abd-arp-mini-btn--danger" data-act="arp-reset">RESET</button>
    </div>`;

  const stepsHtml = showStepGrid ? `
    <div class="abd-arp-section">
      <div class="abd-arp-pattern-head">
        <span class="abd-arp-section-label">${isEs ? `PATRÓN DE PASOS (${stepCount} PASOS)` : `PATTERN STEP GATE (${stepCount} STEPS)`}</span>
        ${actionBtnsHtml}
      </div>
      <div class="abd-arp-steps-grid" role="group" style="grid-template-columns:repeat(${Math.min(16, stepCount)},minmax(0,1fr))" aria-label="Arpeggiator ${stepCount}-step pattern">
        ${steps.map((on, i) => `
          <button type="button" class="abd-arp-step-btn${on ? ' is-on' : ''}${state.activeStep === i ? ' is-playing' : ''}" data-act="arp-step" data-step="${i}" aria-pressed="${Boolean(on)}" title="Step ${i + 1}">${i + 1}</button>
        `).join('')}
      </div>
    </div>` : (showPatternSelects ? `
    <div class="abd-arp-section">
      <div class="abd-arp-pattern-head">
        <span class="abd-arp-section-label">${isEs ? 'OPCIONES DE HARDWARE' : 'HARDWARE SYNC & RESET'}</span>
        ${actionBtnsHtml}
      </div>
    </div>` : '');

  const patternSelectsHtml = showPatternSelects ? `
    <div class="abd-arp-ctrl-group">
      <label class="abd-arp-ctrl-label" for="abd-arp-pattern-sel">${isEs ? 'PATRÓN (64)' : 'PATTERN (64)'}</label>
      <select class="abd-arp-select" id="abd-arp-pattern-sel" data-act="pattern">
        ${ARP_PATTERNS.map((p) => `<option value="${p.id}"${p.id === state.pattern ? ' selected' : ''}>${p.label}</option>`).join('')}
      </select>
    </div>
    <div class="abd-arp-ctrl-group">
      <label class="abd-arp-ctrl-label" for="abd-arp-velgate-sel">VEL GATE</label>
      <select class="abd-arp-select" id="abd-arp-velgate-sel" data-act="velGate">
        ${ARP_VEL_GATE_MODES.map((v) => `<option value="${v.id}"${v.id === state.velGate ? ' selected' : ''}>${v.label}</option>`).join('')}
      </select>
    </div>` : '';

  return `
    <div class="abd-arp-shell">
      <header class="abd-arp-head" data-drag-handle>
        <div class="abd-arp-head-left">
          <span class="abd-arp-badge" id="abd-arp-part-badge">${tag}</span>
          <h3 class="abd-arp-title">${isEs ? 'ARPEGIADOR GROOVE' : 'GROOVE ARPEGGIATOR'}</h3>
          <button type="button" class="abd-arp-power-btn${state.enabled ? ' is-on' : ''}" data-act="toggle-power" aria-pressed="${state.enabled}">
            <span class="abd-arp-power-led"></span>
            <span>${state.enabled ? (isEs ? 'ACTIVO' : 'ACTIVE') : (isEs ? 'APAGADO' : 'BYPASS')}</span>
          </button>
        </div>
        <div class="abd-arp-head-right">
          ${typeof opts.onPrintToSeq === 'function' ? '<button type="button" class="abd-arp-print-btn" data-act="print-seq" title="Print to SEQ">Print -&gt; SEQ</button>' : ''}
          <button type="button" class="abd-arp-close-btn" data-act="close" aria-label="Cerrar">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </header>
      <div class="abd-arp-body">
        <div class="abd-arp-lcd">
          <div class="abd-arp-lcd-row1">
            <span class="abd-arp-lcd-tag">${state.enabled ? 'RUNNING' : 'STOPPED'}</span>
            <span class="abd-arp-lcd-main" id="abd-arp-lcd-motif">${curMotif.name.toUpperCase()} · ${state.rate}</span>
            <span class="abd-arp-lcd-val">${state.octaves} OCT · ${state.gate}% GATE</span>
          </div>
          <div class="abd-arp-lcd-row2">
            <span class="abd-arp-lcd-hint" id="abd-arp-lcd-hint">${hint}</span>
            <span class="abd-arp-lcd-swing">SWING: ${state.swing}%</span>
          </div>
        </div>
        ${stepsHtml}
        <div class="abd-arp-section">
          <span class="abd-arp-section-label">${isEs ? 'PATRÓN DE DIRECCIÓN (MOTIF)' : 'DIRECTION MOTIF'}</span>
          <div class="abd-arp-motif-grid">
            ${motifs.map((m) => `
              <button type="button" class="abd-arp-motif-btn${m.id === state.motif ? ' is-active' : ''}" data-act="motif" data-motif-id="${m.id}" title="${isEs ? m.desc : (m.descEn || m.desc)}">${m.name}</button>
            `).join('')}
          </div>
        </div>
        <div class="abd-arp-ctrls-grid">
          <div class="abd-arp-ctrl-group">
            <label class="abd-arp-ctrl-label" for="abd-arp-rate-sel">${isEs ? 'VELOCIDAD / SYNC' : 'RATE / SYNC'}</label>
            <select class="abd-arp-select" id="abd-arp-rate-sel" data-act="rate">
              ${rates.map((r) => `<option value="${r.id}"${r.id === state.rate ? ' selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </div>
          <div class="abd-arp-ctrl-group">
            <label class="abd-arp-ctrl-label" for="abd-arp-oct-sel">${isEs ? 'RANGO OCTAVAS' : 'OCTAVE RANGE'}</label>
            <select class="abd-arp-select" id="abd-arp-oct-sel" data-act="octaves">
              ${Array.from({ length: maxOctaves }, (_, idx) => idx + 1).map((o) => `<option value="${o}"${o === state.octaves ? ' selected' : ''}>${o} Oct</option>`).join('')}
            </select>
          </div>
          <div class="abd-arp-ctrl-group">
            <label class="abd-arp-ctrl-label">${isEs ? 'COMPUERTA (GATE)' : 'GATE LENGTH'}</label>
            <div class="abd-arp-slider-wrap">
              <input type="range" class="abd-arp-range" min="10" max="100" step="1" value="${state.gate}" data-act="gate" />
              <span class="abd-arp-range-val" id="abd-arp-gate-val">${state.gate}%</span>
            </div>
          </div>
          <div class="abd-arp-ctrl-group">
            <label class="abd-arp-ctrl-label">SHUFFLE / SWING</label>
            <div class="abd-arp-slider-wrap">
              <input type="range" class="abd-arp-range" min="50" max="75" step="1" value="${state.swing}" data-act="swing" />
              <span class="abd-arp-range-val" id="abd-arp-swing-val">${state.swing}%</span>
            </div>
          </div>
          ${patternSelectsHtml}
        </div>
        <div class="abd-arp-foot-row">
          <div class="abd-arp-latch-group">
            <span class="abd-arp-ctrl-label">LATCH / HOLD:</span>
            <div class="abd-arp-btn-group">
              ${latchModes.map((lm) => `
                <button type="button" class="abd-arp-latch-btn${lm.id === state.latch ? ' is-active' : ''}" data-act="latch" data-latch-id="${lm.id}">${lm.label}</button>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    </div>`;
}
