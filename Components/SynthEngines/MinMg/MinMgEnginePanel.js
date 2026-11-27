/**
 * ABDShared — Components/SynthEngines/MinMg/MinMgEnginePanel.js
 * Dedicated authentic 5-section panel for ABD MinMg Model D Analog Mono.
 * Strictly < 200 lines.
 */

import './minMg-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { MINMG_PARAM_SPECS } from './minMgParamSpecs.js';

function toNorm(p, raw) {
  const v = Number.isFinite(raw) ? Math.max(p.min, Math.min(p.max, raw)) : p.defaultValue;
  if (p.log && p.min > 0) return Math.log(v / p.min) / Math.log(p.max / p.min);
  return Math.max(0, Math.min(1, (v - p.min) / Math.max(1e-6, p.max - p.min)));
}

function toRaw(p, norm) {
  const n = Math.max(0, Math.min(1, norm));
  const raw = (p.log && p.min > 0) ? p.min * Math.pow(p.max / p.min, n) : p.min + n * (p.max - p.min);
  return p.step >= 1 ? Math.round(raw) : raw;
}

export class MinMgEnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.skin = options.skin || 'vector';
    this.activeTab = Number.isInteger(options.initialTab) ? options.initialTab : 1;
    this.controls = []; this.keyMap = new Map();
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--minmg minmg-panel';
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
    const tabPresets = es ? 'Presets' : 'Presets', tabControls = es ? 'Panel Model D' : 'Model D Panel';
    this.el.innerHTML = `
      <div class="abd-engine-shell">
        <div data-el="header"></div>
        <div class="abd-engine-tabs-bar">
          <div class="abd-engine-tablist" role="tablist">
            <button type="button" class="abd-engine-tab ${this.activeTab === 0 ? 'is-active' : ''}" data-tab="0">${tabPresets}</button>
            <button type="button" class="abd-engine-tab ${this.activeTab === 1 ? 'is-active' : ''}" data-tab="1">${tabControls}</button>
          </div>
          <div class="trdrums-badge-row"><span class="abd-engine-sub-title">ANALOG 3-VCO LADDER</span></div>
        </div>
        <div class="abd-engine-pane" data-el="pane-0" ${this.activeTab !== 0 ? 'hidden' : ''}></div>
        <div class="abd-engine-pane minmg-grid" data-el="pane-1" ${this.activeTab !== 1 ? 'hidden' : ''}></div>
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
    const sections = new Map();
    const secTitles = {
      controllers: es ? 'Controllers' : 'Controllers',
      oscillators: es ? 'Oscillator Bank' : 'Oscillator Bank',
      mixer: es ? 'Mixer' : 'Mixer',
      modifiers: es ? 'Modifiers' : 'Modifiers',
      output: es ? 'Output' : 'Output',
    };
    for (const p of MINMG_PARAM_SPECS) {
      if (!sections.has(p.section)) {
        const secEl = document.createElement('section');
        secEl.className = 'minmg-section';
        secEl.dataset.section = p.section;
        secEl.innerHTML = `<h5 class="minmg-section-title">${secTitles[p.section] || p.section.toUpperCase()}</h5><div class="minmg-knobs" data-sec="${p.section}"></div>`;
        grid.appendChild(secEl);
        sections.set(p.section, secEl.querySelector('[data-sec]'));
      }
      const host = sections.get(p.section);
      const cell = document.createElement('div');
      cell.className = 'minmg-knob-cell';
      host.appendChild(cell);
      if (p.isSwitch) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'minmg-switch-btn';
        btn.setAttribute('role', 'switch');
        btn.setAttribute('aria-checked', 'false');
        btn.textContent = 'OFF';
        const label = document.createElement('span');
        label.className = 'abd-knob-label';
        label.textContent = es ? p.labelEs : p.label;
        cell.appendChild(btn);
        cell.appendChild(label);
        const setVal = (v) => {
          const on = Boolean(v > 0.5);
          btn.setAttribute('aria-checked', String(on));
          btn.textContent = on ? 'ON' : 'OFF';
        };
        btn.addEventListener('click', () => {
          const cur = btn.getAttribute('aria-checked') === 'true';
          const next = cur ? 0 : 1;
          setVal(next);
          this.bridge.setParam(p.key, next);
        });
        this.keyMap.set(p.key, { setter: setVal });
      } else {
        const knob = new Knob(cell, {
          size: 38, skin: this.skin, bipolar: Boolean(p.bipolar),
          label: es ? p.labelEs : p.label, value: toNorm(p, p.defaultValue),
          unit: p.unit,
          onChange: (n) => this.bridge.setParam(p.key, toRaw(p, n)),
        });
        this.controls.push(knob);
        this.keyMap.set(p.key, { knob, p, setter: (v) => knob.setValue(toNorm(p, v)) });
      }
    }
    this.el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.switchTab(Number(b.dataset.tab))));
  }

  switchTab(tab) {
    this.activeTab = tab === 0 ? 0 : 1;
    this.el.querySelectorAll('[data-tab]').forEach((b) => {
      const act = Number(b.dataset.tab) === this.activeTab;
      b.setAttribute('aria-selected', String(act)); b.classList.toggle('is-active', act);
    });
    this.el.querySelector('[data-el="pane-0"]').hidden = this.activeTab !== 0;
    this.el.querySelector('[data-el="pane-1"]').hidden = this.activeTab !== 1;
    if (this.activeTab === 0) void this.browserView?.refresh();
    this.syncFromBridge();
  }

  syncFromBridge() {
    const state = this.bridge.getState?.() || {};
    const curName = this.bridge.getPresetName?.() || 'MinMg Init';
    this.headerBar?.sync({
      presetName: curName, sourceLabel: 'Factory', categoryId: 0,
      playMode: 'chromatic', coverUrl: this.bridge.getCoverUrl?.(), browserOpen: this.activeTab === 0,
    });
    for (const [k, entry] of this.keyMap.entries()) {
      const raw = Object.prototype.hasOwnProperty.call(state, k) ? state[k] : this.bridge.getParam(k);
      if (Number.isFinite(raw)) entry.setter(raw);
    }
  }

  setParamVisual(key, value) { if (Number.isFinite(value)) this.keyMap.get(key)?.setter(value); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); this.syncFromBridge(); }
  refreshBrowser() { void this.browserView?.refresh(); }

  destroyChildren() {
    this.controls.forEach((c) => c?.destroy?.()); this.controls = []; this.keyMap.clear();
    this.headerBar?.destroy?.(); this.headerBar = null;
    this.browserView?.destroy?.(); this.browserView = null;
  }

  destroy() { this.unsub?.(); this.unsub = null; this.destroyChildren(); this.el.remove(); }
}

export function createMinMgEnginePanel(container, bridge, options = {}) {
  return new MinMgEnginePanel(container, bridge, options);
}

registerEnginePanel('minimoog_synth', createMinMgEnginePanel);
