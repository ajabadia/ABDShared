/**
 * ABDShared — Components/SynthEngines/AkaiZ48/AkaiZ48EnginePanel.js
 * Dedicated authentic hardware-modeled panel for Akai Z4/Z8 / MPC4000.
 * Mismo patron que AkaiS56EnginePanel, con los 132 parametros del CDD Z48.
 * Strictly < 200 lines. 100% CSS tokens.
 */
import './akaiZ48-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_Z48_PARAM_SPECS, akaiZ48WireToEngine, akaiZ48WireToNorm, akaiZ48EngineToWire, akaiZ48NormToWire } from './akaiZ48ParamSpecs.js';

registerEngineMetadata('akai_z48_synth', {
  typeId: 'akai_z48_synth', displayName: 'Akai Z4/Z8 / MPC4000 Sampler', shortBadge: 'Z48',
  category: 'sampler', accentToken: 'var(--color-cat-5)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/></svg>',
  defaultImage: '/assets/models/akai-z48.webp',
  description: 'Sampler Akai Z4/Z8: 128 keygroups, 4 zonas, 3 filtros, 3 envolventes, 2 LFO, 8 slots de modulacion y time stretch.',
});

const SECTIONS = Object.freeze([
  ['program', 'PROGRAM', 'PROGRAM'], ['stretch', 'TIME STRETCH', 'TIME STRETCH'], ['master', 'MASTER', 'MAESTRO'],
  ['envelopes', 'ENVELOPES 1-3', 'ENVOLVENTES 1-3'], ['filter', 'FILTERS 1-3', 'FILTROS 1-3'], ['lfos', 'LFO 1 / LFO 2', 'LFO 1 / LFO 2'],
  ['keygroup', 'KEYGROUP 0', 'KEYGROUP 0'], ['zone', 'ZONE 0', 'ZONA 0'], ['loop', 'LOOPS 1-8', 'LOOPS 1-8'],
  ['modmatrix', 'MOD MATRIX', 'MATRIZ DE MODULACION'], ['sample', 'SAMPLE', 'MUESTRA'],
]);

function fmt(p, raw) {
  if (p.isSwitch) return raw >= 0.5 ? 'ON' : 'OFF';
  const rSym = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));
  const v = p.intStep ? rSym(raw) : Math.abs(raw) >= 1000 ? rSym(raw) : Number(raw).toFixed(1);
  return p.unit ? `${v} ${p.unit}` : String(v);
}

export class AkaiZ48EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.activeTab = Number.isInteger(options.initialTab) ? options.initialTab : 1;
    this.controls = []; this.keyMap = new Map();
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--akaz48 akaz48-panel';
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
      <div class="abd-engine-shell akaz48-shell">
        <div data-el="header"></div>
        <div class="abd-engine-tabs-bar">
          <div class="abd-engine-tablist" role="tablist">
            <button type="button" class="abd-engine-tab ${this.activeTab === 0 ? 'is-active' : ''}" data-tab="0">Presets</button>
            <button type="button" class="abd-engine-tab ${this.activeTab === 1 ? 'is-active' : ''}" data-tab="1">${es ? 'Panel Z4/Z8' : 'Z4/Z8 Panel'}</button>
          </div>
          <div class="akaz48-brand">
            <span class="akaz48-logo-text">AKAI</span>
            <span class="akaz48-model-text">Z4 / Z8</span>
            <span class="akaz48-lcd-badge">24-BIT / 96 kHz / 132 PARAM</span>
          </div>
        </div>
        <div class="abd-engine-pane" data-el="pane-0" ${this.activeTab !== 0 ? 'hidden' : ''}></div>
        <div class="abd-engine-pane akaz48-grid" data-el="pane-1" ${this.activeTab !== 1 ? 'hidden' : ''}></div>
      </div>`;

    this.headerBar = new EngineHeaderBar(this.el.querySelector('[data-el="header"]'), this.bridge, {
      locale: this.locale, onToggleBrowser: () => this.switchTab(this.activeTab === 0 ? 1 : 0),
      onStepPreset: (d) => void this.browserView?.stepPreset(d),
      onSaved: () => void this.browserView?.refresh(),
      onLoadedInit: () => this.syncFromBridge(),
    });
    this.browserView = new EnginePresetBrowser(this.el.querySelector('[data-el="pane-0"]'), this.bridge, {
      locale: this.locale, onSelect: (_it, _src, openEditor) => { if (openEditor) this.switchTab(1); else this.syncFromBridge(); },
    });

    const grid = this.el.querySelector('[data-el="pane-1"]');
    grid.innerHTML = SECTIONS.map(([id, en, localeEs]) =>
      `<div class="akaz48-card" data-sec="${id}"><div class="akaz48-card-title">${es ? localeEs : en}</div><div class="akaz48-knobs-row" data-slots="${id}"></div></div>`
    ).join('');

    this.el.querySelectorAll('.abd-engine-tab').forEach((b) => b.addEventListener('click', () => this.switchTab(Number(b.dataset.tab))));
    this.mountControls();
  }

  mountControls() {
    this.controls = [];
    this.keyMap.clear();
    const es = this.locale === 'es';
    for (const p of AKAI_Z48_PARAM_SPECS) {
      const slot = this.el.querySelector(`[data-slots="${p.section}"]`);
      if (!slot) continue;
      const cell = document.createElement('div');
      cell.className = 'akaz48-cell';
      cell.dataset.paramId = p.key;
      cell.dataset.cddId = p.id;
      const lbl = document.createElement('span');
      lbl.className = 'akaz48-label';
      lbl.textContent = es ? p.labelEs : p.label;
      cell.appendChild(lbl);
      let item;
      if (p.isSwitch) {
        const sw = document.createElement('button');
        sw.type = 'button'; sw.className = 'akaz48-switch-btn'; sw.textContent = 'OFF';
        sw.addEventListener('click', () => {
          const next = sw.classList.contains('is-active') ? 0 : 1;
          this.bridge.setParam?.(p.key, akaiZ48WireToEngine(p, next));
        });
        cell.appendChild(sw);
        item = { spec: p, switchEl: sw };
      } else {
        const mount = document.createElement('div');
        const num = document.createElement('span');
        num.className = 'akaz48-val';
        num.textContent = fmt(p, p.defaultValue);
        const knob = new Knob(mount, {
          size: 34, skin: this.options.skin || 'vector', value: akaiZ48WireToNorm(p, p.defaultValue),
          bipolar: p.bipolar,
          onChange: (norm) => {
            const wire = akaiZ48NormToWire(p, norm);
            num.textContent = fmt(p, wire);
            this.bridge.setParam?.(p.key, akaiZ48WireToEngine(p, wire));
          },
        });
        cell.appendChild(mount); cell.appendChild(num);
        item = { spec: p, knob, numEl: num };
      }
      slot.appendChild(cell);
      this.controls.push(item);
      if (!this.keyMap.has(p.key)) this.keyMap.set(p.key, []);
      this.keyMap.get(p.key).push(item);
    }
  }

  syncFromBridge() {
    this.headerBar?.sync();
    const state = this.bridge.getState?.() || {};
    for (const item of this.controls) {
      const p = item.spec;
      const engineValue = Object.prototype.hasOwnProperty.call(state, p.key) ? state[p.key] : akaiZ48WireToEngine(p, p.defaultValue);
      this.applyValue(item, akaiZ48EngineToWire(p, engineValue));
    }
  }

  setParamVisual(key, value) {
    const items = this.keyMap.get(key);
    if (!items) return;
    const p = items[0].spec;
    const wire = akaiZ48EngineToWire(p, value);
    items.forEach((item) => this.applyValue(item, wire));
  }

  applyValue(item, wire) {
    const p = item.spec;
    if (item.knob) {
      item.knob.setValue(akaiZ48WireToNorm(p, wire));
      item.numEl.textContent = fmt(p, wire);
    } else if (item.switchEl) {
      const on = wire >= 0.5;
      item.switchEl.classList.toggle('is-active', on);
      item.switchEl.textContent = on ? 'ON' : 'OFF';
    }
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
    this.headerBar?.destroy?.();
    this.browserView?.destroy?.();
    this.controls.forEach((c) => c.knob?.destroy?.());
    this.controls = [];
    this.keyMap.clear();
  }

  destroy() { this.unsub?.(); this.destroyChildren(); this.el.remove(); }
}

export function createAkaiZ48EnginePanel(container, bridge, options = {}) {
  return new AkaiZ48EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_z48_synth', createAkaiZ48EnginePanel);
