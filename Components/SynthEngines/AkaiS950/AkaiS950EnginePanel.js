/**
 * ABDShared — Components/SynthEngines/AkaiS950/AkaiS950EnginePanel.js
 * Dedicated authentic hardware-modeled front panel for Akai S900 / S950 12-Bit Sampler.
 * Strictly < 200 lines. 100% CSS tokens.
 */

import './akaiS950-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_S950_PARAM_LOOKUP, AKAI_S950_PARAM_SPECS } from './akaiS950ParamSpecs.js';

registerEngineMetadata('akai_s950_synth', {
  typeId: 'akai_s950_synth', displayName: 'Akai S900/S950 Sampler',
  shortBadge: 'S950', category: 'sampler', accentToken: 'var(--color-accent)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="12" cy="12" r="3"/></svg>',
  defaultImage: '/assets/models/akai-s5000.webp',
  description: 'Sampler icónico Akai S950: 12-bit, filtro analógico Butterworth MF6CN-50 de 6 polos, timestretch y envolventes VCF/VCA.',
});

function toNorm(p, raw) {
  const v = Number.isFinite(raw) ? Math.max(p.min, Math.min(p.max, raw)) : p.defaultValue;
  return Math.max(0, Math.min(1, (v - p.min) / Math.max(1e-6, p.max - p.min)));
}
function toRaw(p, norm) {
  const n = Math.max(0, Math.min(1, norm)), raw = p.min + n * (p.max - p.min);
  return p.step >= 1 ? Math.round(raw) : Math.round(raw * 10) / 10;
}

const MODES = ['Play', 'Rec', 'Edit Sample', 'Edit Prgrm', 'MIDI', 'Utility', 'Disk', 'Master Tune'];

export class AkaiS950EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.skin = options.skin || 'vector';
    this.activeMode = 0; this.selectedParamKey = 'softFilter';
    this.controls = []; this.keyMap = new Map();
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--akais950 akais950-panel';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    const u1 = bridge.subscribe?.((ev) => {
      if (ev?.type === 'stateChanged' || ev?.type === 'presetLoaded') this.syncFromBridge();
      else if (ev?.type === 'paramChanged') this.setParamVisual(ev.key, ev.value);
    });
    const u2 = bridge.onStateChange?.(() => this.syncFromBridge());
    this.unsub = () => { u1?.(); u2?.(); };
    this.syncFromBridge();
  }

  render() {
    this.destroyChildren();
    const es = this.locale === 'es';
    this.el.innerHTML = `
      <div class="abd-engine-shell akais950-shell">
        <div data-el="header"></div>
        <div class="s950-face">
          <div class="s950-top-bar">
            <div class="s950-brand"><span class="s950-brand-title">AKAI S950</span><span class="s950-brand-sub">12-BIT DIGITAL SAMPLER // MF6 FILTER</span></div>
            <div class="s950-brand-sub" id="s950-active-param">SELECT: CUTOFF VCF</div>
          </div>
          <div class="s950-lcd-bezel">
            <div class="s950-lcd" id="s950-lcd">
              <div class="s950-lcd-row s950-lcd-l1"><span id="s950-l1-left">MODE: PLAY // PROGRAM 01</span><span id="s950-l1-right">8 VOICES // 12-BIT</span></div>
              <div class="s950-lcd-row s950-lcd-l2"><span id="s950-l2-param">FILTER CUTOFF (0..99)</span><span id="s950-l2-val">VAL: 70</span></div>
            </div>
          </div>
          <div class="s950-modes-bar">${MODES.map((m, i) => `<div class="s950-mode-col${i === this.activeMode ? ' is-active' : ''}" data-mode="${i}"><span class="s950-mode-lbl">${m}</span><i class="s950-mode-led"></i><button type="button" class="s950-mode-btn" data-act="set-mode" data-idx="${i}">${m.slice(0, 4).toUpperCase()}</button></div>`).join('')}</div>
          <div class="s950-body-deck">
            <div class="s950-keypad-card">
              <span class="s950-keypad-head">${es ? 'TECLADO PARÁMETRO' : 'PARAMETER KEY'}</span>
              <div class="s950-keypad-grid">
                <button type="button" class="s950-key s950-key-blue" data-num="7">7</button><button type="button" class="s950-key s950-key-blue" data-num="8">8</button><button type="button" class="s950-key s950-key-blue" data-num="9">9</button><button type="button" class="s950-key s950-key-grey" data-act="left">&lt;</button><button type="button" class="s950-key s950-key-grey" data-act="right">&gt;</button>
                <button type="button" class="s950-key s950-key-blue" data-num="4">4</button><button type="button" class="s950-key s950-key-blue" data-num="5">5</button><button type="button" class="s950-key s950-key-blue" data-num="6">6</button><button type="button" class="s950-key s950-key-grey" data-act="page-up">&and;</button><button type="button" class="s950-key s950-key-grey" data-act="page-down">&or;</button>
                <button type="button" class="s950-key s950-key-blue" data-num="1">1</button><button type="button" class="s950-key s950-key-blue" data-num="2">2</button><button type="button" class="s950-key s950-key-blue" data-num="3">3</button><button type="button" class="s950-key s950-key-blue" data-act="inc">+</button><button type="button" class="s950-key s950-key-blue" data-act="dec">-</button>
                <button type="button" class="s950-key s950-key-blue" data-num="0">0</button><button type="button" class="s950-key s950-key-ent" data-act="ent">ENT</button><button type="button" class="s950-key s950-key-grey" data-act="pb">P.B</button><button type="button" class="s950-key s950-key-grey" data-act="page">PAGE</button><button type="button" class="s950-key s950-key-grey" data-act="space">_</button>
              </div>
            </div>
            <div class="s950-sections-grid" data-el="knob-sections"></div>
            <div class="s950-control-col">
              <span class="s950-dial-lbl">CONTROL</span>
              <div class="s950-control-dial" id="s950-control-dial"><i class="s950-dial-indicator"></i></div>
              <div class="s950-step-btns"><button type="button" class="s950-step-btn" data-act="dec">-1</button><button type="button" class="s950-step-btn" data-act="inc">+1</button></div>
            </div>
          </div>
        </div>
      </div>`;

    this.headerBar = new EngineHeaderBar(this.el.querySelector('[data-el="header"]'), this.bridge, {
      locale: this.locale, onToggleBrowser: () => void 0, onStepPreset: (d) => void this.bridge.stepPreset?.(d),
      onSaved: () => void 0, onLoadedInit: () => this.syncFromBridge(),
    });

    const host = this.el.querySelector('[data-el="knob-sections"]');
    const sections = [
      { id: 'filter', label: es ? 'Filtro VCF MF6' : 'VCF MF6 Filter' },
      { id: 'vcaEnv', label: es ? 'Envolvente VCA' : 'VCA Envelope' },
      { id: 'vcfEnv', label: es ? 'Envolvente VCF' : 'VCF Envelope' },
      { id: 'tuning', label: es ? 'Afinación & Warp' : 'Tuning & Warp' },
      { id: 'lfo', label: 'LFO' },
      { id: 'master', label: es ? 'Salida' : 'Output' },
    ];
    for (const sec of sections) {
      const card = document.createElement('div'); card.className = 's950-sub-card';
      card.innerHTML = `<h5 class="s950-sub-title">${sec.label}</h5><div class="s950-knob-row"></div>`;
      host.appendChild(card);
      const row = card.querySelector('.s950-knob-row');
      for (const spec of AKAI_S950_PARAM_SPECS.filter((p) => p.section === sec.id)) {
        const cell = document.createElement('div'); cell.className = 'abd-engine-knob-cell';
        row.appendChild(cell);
        const knob = new Knob(cell, {
          size: 36, skin: this.skin, bipolar: Boolean(spec.bipolar),
          label: es ? spec.labelEs : spec.label, value: toNorm(spec, spec.defaultValue),
          format: (n) => `${Math.round(toRaw(spec, n))}${spec.unit ? ` ${spec.unit}` : ''}`,
          onDragStart: () => { this.selectedParamKey = spec.key; this.bridge.beginGesture?.(spec.key); this.updateLcd(); },
          onDragEnd: () => this.bridge.endGesture?.(spec.key),
          onChange: (n) => { this.bridge.setParam?.(spec.key, toRaw(spec, n)); this.updateLcd(); },
        });
        this.controls.push({ spec, knob }); this.keyMap.set(spec.key, { spec, knob });
      }
    }
    this.wireEvents();
  }

  wireEvents() {
    this.el.addEventListener('click', (ev) => {
      const btn = (ev.target).closest('button'); if (!btn) return;
      const act = btn.dataset.act, idx = btn.dataset.idx;
      if (act === 'set-mode' && idx !== undefined) {
        this.activeMode = Number(idx);
        this.el.querySelectorAll('.s950-mode-col').forEach((c, i) => c.classList.toggle('is-active', i === this.activeMode));
        this.updateLcd();
      } else if (act === 'inc') this.stepParam(1);
      else if (act === 'dec') this.stepParam(-1);
    });
  }

  stepParam(delta) {
    const entry = this.keyMap.get(this.selectedParamKey); if (!entry) return;
    const curRaw = this.bridge.getParam?.(entry.spec.key) ?? entry.spec.defaultValue;
    const nextRaw = Math.max(entry.spec.min, Math.min(entry.spec.max, curRaw + delta * (entry.spec.step || 1)));
    this.bridge.setParam?.(entry.spec.key, nextRaw); entry.knob.setValue(toNorm(entry.spec, nextRaw));
    this.updateLcd();
  }

  updateLcd() {
    const l1Left = this.el.querySelector('#s950-l1-left'), l2Param = this.el.querySelector('#s950-l2-param'), l2Val = this.el.querySelector('#s950-l2-val'), topParam = this.el.querySelector('#s950-active-param');
    const entry = this.keyMap.get(this.selectedParamKey);
    if (l1Left) l1Left.textContent = `MODE: ${MODES[this.activeMode].toUpperCase()} // ${this.bridge.getPresetName?.() || 'INIT'}`;
    if (entry) {
      const val = Math.round(this.bridge.getParam?.(entry.spec.key) ?? entry.spec.defaultValue);
      if (l2Param) l2Param.textContent = `${entry.spec.label.toUpperCase()} (${entry.spec.min}..${entry.spec.max})`;
      if (l2Val) l2Val.textContent = `VAL: ${val}`;
      if (topParam) topParam.textContent = `SELECT: ${entry.spec.label.toUpperCase()}`;
    }
  }

  syncFromBridge() {
    const st = this.bridge.getState?.() || {};
    this.headerBar?.sync({ presetName: this.bridge.getPresetName?.() || 'Akai S950 Preset', sourceLabel: 'Factory' });
    for (const [key, entry] of this.keyMap.entries()) {
      const val = Object.prototype.hasOwnProperty.call(st, key) ? st[key] : this.bridge.getParam?.(key);
      if (Number.isFinite(val)) entry.knob.setValue(toNorm(entry.spec, val));
    }
    this.updateLcd();
  }

  setParamVisual(key, val) { const e = this.keyMap.get(key); if (e && Number.isFinite(val)) e.knob.setValue(toNorm(e.spec, val)); this.updateLcd(); }
  destroyChildren() { this.controls = []; this.keyMap.clear(); this.headerBar?.destroy?.(); this.headerBar = null; }
  destroy() { this.unsub?.(); this.destroyChildren(); this.el.remove(); }
}

registerEnginePanel('akai_s950_synth', (c, b, opts) => new AkaiS950EnginePanel(c, b, opts));
