/**
 * ABDShared — Components/SynthEngines/AkaiS56/AkaiS56EnginePanel.js
 * Dedicated authentic hardware-modeled panel for Akai S5000/S6000 Digital Sampler.
 * Strictly < 200 lines. 100% CSS tokens.
 */

import './akaiS56-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_S56_PARAM_LOOKUP, AKAI_S56_PARAM_SPECS } from './akaiS56ParamSpecs.js';

registerEngineMetadata('akai_s56_synth', {
  typeId: 'akai_s56_synth', displayName: 'Akai S5000/S6000 Sampler',
  shortBadge: 'S56K', category: 'sampler', accentToken: 'var(--color-accent)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h12M6 12h5M6 16h8"/></svg>',
  defaultImage: '/assets/models/akai-s5000.webp',
  description: 'Sampler clásico Akai S5000 / S6000: 99 zonas, filtro multimodo TPT, 3 envolventes, 2 LFO y procesador FX.',
});

function toNorm(p, raw) {
  const v = Number.isFinite(raw) ? Math.max(p.min, Math.min(p.max, raw)) : p.defaultValue;
  return Math.max(0, Math.min(1, (v - p.min) / Math.max(1e-6, p.max - p.min)));
}
function toRaw(p, norm) {
  const n = Math.max(0, Math.min(1, norm)), raw = p.min + n * (p.max - p.min);
  return p.step >= 1 ? Math.round(raw) : Math.round(raw * 10) / 10;
}

export class AkaiS56EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.skin = options.skin || 'vector';
    this.activeTab = Number.isInteger(options.initialTab) ? options.initialTab : 1;
    this.controls = []; this.keyMap = new Map();
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--akais56 akais56-panel';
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
    const tabPresets = es ? 'Presets' : 'Presets', tabControls = es ? 'Panel S5000/S6000' : 'S5000/S6000 Panel';
    this.el.innerHTML = `
      <div class="abd-engine-shell akais56-shell">
        <div data-el="header"></div>
        <div class="abd-engine-tabs-bar">
          <div class="abd-engine-tablist" role="tablist">
            <button type="button" class="abd-engine-tab ${this.activeTab === 0 ? 'is-active' : ''}" data-tab="0">${tabPresets}</button>
            <button type="button" class="abd-engine-tab ${this.activeTab === 1 ? 'is-active' : ''}" data-tab="1">${tabControls}</button>
          </div>
          <div class="akais56-brand">
            <span class="akais56-logo-text">AKAI</span>
            <span class="akais56-model-text">S5000 / S6000</span>
            <span class="akais56-lcd-badge">24-BIT / 99 ZONES</span>
          </div>
        </div>
        <div class="abd-engine-pane" data-el="pane-0" ${this.activeTab !== 0 ? 'hidden' : ''}></div>
        <div class="abd-engine-pane akais56-grid" data-el="pane-1" ${this.activeTab !== 1 ? 'hidden' : ''}></div>
      </div>`;

    this.headerBar = new EngineHeaderBar(this.el.querySelector('[data-el="header"]'), this.bridge, {
      locale: this.locale, onToggleBrowser: () => this.switchTab(this.activeTab === 0 ? 1 : 0),
      onStepPreset: (d) => { void this.browserView?.stepPreset(d); },
      onSaved: () => void this.browserView?.refresh(),
      onLoadedInit: () => this.syncFromBridge(),
    });
    this.browserView = new EnginePresetBrowser(this.el.querySelector('[data-el="pane-0"]'), this.bridge, {
      locale: this.locale, onSelect: (_it, _src, openEd) => { if (openEd) this.switchTab(1); else this.syncFromBridge(); },
    });

    const grid = this.el.querySelector('[data-el="pane-1"]');
    grid.innerHTML = `
      <div class="akais56-row">
        <div class="akais56-card" data-sec="zone"><div class="akais56-card-title">${es ? 'MUESTRA Y ZONA' : 'SAMPLE & ZONE'}</div><div class="akais56-knobs-row" data-slots="zone"></div></div>
        <div class="akais56-card" data-sec="filter"><div class="akais56-card-title">${es ? 'FILTRO MULTIMODO TPT' : 'TPT MULTI-MODE FILTER'}</div><div class="akais56-knobs-row" data-slots="filter"></div></div>
      </div>
      <div class="akais56-row">
        <div class="akais56-card" data-sec="envelopes">
          <div class="akais56-card-title">${es ? 'ENVOLVENTES (AMP / FILT / AUX)' : 'ENVELOPES (AMP / FILT / AUX)'}</div>
          <div class="akais56-row">
            <div class="akais56-subcard"><span class="akais56-subtitle">AMP ENV</span><div class="akais56-knobs-row" data-slots="ampEnv"></div></div>
            <div class="akais56-subcard"><span class="akais56-subtitle">FILT ENV</span><div class="akais56-knobs-row" data-slots="filtEnv"></div></div>
            <div class="akais56-subcard"><span class="akais56-subtitle">AUX ENV</span><div class="akais56-knobs-row" data-slots="auxEnv"></div></div>
          </div>
        </div>
      </div>
      <div class="akais56-row">
        <div class="akais56-card" data-sec="lfos">
          <div class="akais56-card-title">${es ? 'MODULACIÓN LFO' : 'MODULATION LFOS'}</div>
          <div class="akais56-row">
            <div class="akais56-subcard"><span class="akais56-subtitle">LFO 1</span><div class="akais56-knobs-row" data-slots="lfo1"></div></div>
            <div class="akais56-subcard"><span class="akais56-subtitle">LFO 2</span><div class="akais56-knobs-row" data-slots="lfo2"></div></div>
          </div>
        </div>
        <div class="akais56-card" data-sec="fx"><div class="akais56-card-title">${es ? 'ENVÍOS FX Y SALIDA' : 'FX SENDS & OUTPUT'}</div><div class="akais56-knobs-row" data-slots="fx"></div></div>
      </div>`;

    this.el.querySelectorAll('.abd-engine-tab').forEach((b) => b.addEventListener('click', () => this.switchTab(Number(b.dataset.tab))));
    this.mountControls();
  }

  mountControls() {
    this.controls = []; this.keyMap.clear();
    const es = this.locale === 'es';
    for (const p of AKAI_S56_PARAM_SPECS) {
      const slot = this.el.querySelector(`[data-slots="${p.section}"]`);
      if (!slot) continue;
      const cell = document.createElement('div');
      cell.className = 'akais56-cell';
      const lbl = document.createElement('span');
      lbl.className = 'akais56-label'; lbl.textContent = es ? p.labelEs : p.label;
      cell.appendChild(lbl);

      if (p.choices) {
        const sel = document.createElement('select'); sel.className = 'akais56-select';
        p.choices.forEach((c, idx) => { const opt = document.createElement('option'); opt.value = String(idx); opt.textContent = c; sel.appendChild(opt); });
        sel.addEventListener('change', () => this.bridge.setParam?.(p.key, Number(sel.value)));
        cell.appendChild(sel);
        const item = { spec: p, select: sel }; this.controls.push(item); this.keyMap.set(p.key, item);
      } else if (p.isSwitch) {
        const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'akais56-switch-btn'; sw.textContent = 'OFF';
        sw.addEventListener('click', () => { const cur = sw.classList.contains('is-active') ? 0 : 1; this.bridge.setParam?.(p.key, cur); });
        cell.appendChild(sw);
        const item = { spec: p, switchEl: sw }; this.controls.push(item); this.keyMap.set(p.key, item);
      } else {
        const kMount = document.createElement('div');
        const num = document.createElement('span'); num.className = 'akais56-val'; num.textContent = String(p.defaultValue);
        const knob = new Knob(kMount, {
          size: 34, value: toNorm(p, p.defaultValue), bipolar: p.bipolar, skin: 'vector',
          onChange: (norm) => {
            const raw = toRaw(p, norm); num.textContent = `${raw}${p.unit ? ` ${p.unit}` : ''}`;
            this.bridge.setParam?.(p.key, raw);
          },
        });
        cell.appendChild(kMount); cell.appendChild(num);
        const item = { spec: p, knob, numEl: num }; this.controls.push(item); this.keyMap.set(p.key, item);
      }
      slot.appendChild(cell);
    }
  }

  syncFromBridge() {
    this.headerBar?.sync();
    for (const item of this.controls) {
      const p = item.spec, raw = this.bridge.getParam?.(p.key) ?? p.defaultValue;
      if (item.knob) { item.knob.setValue(toNorm(p, raw)); if (item.numEl) item.numEl.textContent = `${raw}${p.unit ? ` ${p.unit}` : ''}`; }
      else if (item.select) { item.select.value = String(Math.round(raw)); }
      else if (item.switchEl) { const on = raw > 0.5; item.switchEl.classList.toggle('is-active', on); item.switchEl.textContent = on ? 'ON' : 'OFF'; }
    }
  }

  setParamVisual(key, value) {
    const item = this.keyMap.get(key);
    if (!item) return;
    const p = item.spec;
    if (item.knob) { item.knob.setValue(toNorm(p, value)); if (item.numEl) item.numEl.textContent = `${value}${p.unit ? ` ${p.unit}` : ''}`; }
    else if (item.select) { item.select.value = String(Math.round(value)); }
    else if (item.switchEl) { const on = value > 0.5; item.switchEl.classList.toggle('is-active', on); item.switchEl.textContent = on ? 'ON' : 'OFF'; }
  }

  switchTab(idx) {
    this.activeTab = idx;
    this.el.querySelectorAll('.abd-engine-tab').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.tab) === idx));
    const p0 = this.el.querySelector('[data-el="pane-0"]'), p1 = this.el.querySelector('[data-el="pane-1"]');
    if (p0) p0.hidden = idx !== 0;
    if (p1) p1.hidden = idx !== 1;
    if (idx === 0) void this.browserView?.refresh();
  }

  destroyChildren() {
    this.headerBar?.destroy?.(); this.browserView?.destroy?.();
    this.controls.forEach((c) => c.knob?.destroy?.());
    this.controls = []; this.keyMap.clear();
  }

  destroy() { this.unsub?.(); this.destroyChildren(); this.el.remove(); }
}

export function createAkaiS56EnginePanel(container, bridge, options = {}) {
  return new AkaiS56EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s56_synth', createAkaiS56EnginePanel);
