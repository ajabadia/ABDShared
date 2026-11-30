/**
 * ABDShared — Components/SynthEngines/TrDrums/TrDrumsEnginePanel.js
 * Universal dedicated panel for TR-808, TR-909 and TR-Digital (707/727/505/626).
 * Features per-sound volume knobs and synthesis controls. Strict line limit: < 200 lines.
 */

import './trDrums-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { getEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { TR808_SPECS, TR909_SPECS, getTrDigitalSpecs } from './trDrumsParamSpecs.js';
import { resolveTrDigitalP4Cover } from './trDrumsP4Covers.js';

// Kit covers for the digital drum voice, indexed like machineModel (707/727/505/626).
export const TR_DIGITAL_KIT_COVERS = Object.freeze([
  '/assets/models/roland-tr707.webp',
  '/assets/models/roland-tr727.webp',
  '/assets/models/roland-tr505.webp',
  '/assets/models/roland-tr626.webp',
]);

export function resolveTrDigitalKitModel(presetName = '', machineModel = 0) {
  const n = presetName || '';
  if (n.includes('727')) return 1;
  if (n.includes('505')) return 2;
  if (n.includes('626')) return 3;
  if (n.includes('SP-12') || n.includes('SP12')) return 4;
  if (n.includes('DMX')) return 5;
  if (n.includes('RZ-1') || n.includes('RZ1')) return 6;
  return Number.isFinite(machineModel) ? machineModel : 0;
}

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

export class TrDrumsEnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.skin = options.skin || 'vector';
    this.activeTab = Number.isInteger(options.initialTab) ? options.initialTab : 1;
    this.controls = []; this.keyMap = new Map();
    this.currentModel = -1;
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--trdrums trdrums-panel';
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

  resolveSpecs() {
    const desc = this.bridge.getDescriptor?.() || {};
    const tid = desc.typeId || 'tr808_synth';
    if (tid === 'tr808_synth') return { tid, specs: TR808_SPECS, badge: 'ANALOG 808' };
    if (tid === 'tr909_synth') return { tid, specs: TR909_SPECS, badge: 'HYBRID 909' };
    const st = this.bridge.getState?.() || {};
    const pName = this.bridge.getPresetName?.() || '';
    const m = resolveTrDigitalKitModel(pName, st.machineModel);
    this.currentModel = m;
    const badges = ['DIGITAL 707', 'LATIN 727', 'COMPACT 505', 'TUNED 626', 'P4 SP-12', 'P4 DMX', 'P4 RZ-1'];
    const badge = badges[m] || badges[0];
    return { tid, specs: getTrDigitalSpecs(m), badge };
  }

  render() {
    this.destroyChildren();
    const { tid, specs, badge } = this.resolveSpecs();
    const es = this.locale === 'es';
    const tabPresets = es ? 'Presets' : 'Presets', tabDrums = es ? 'Pads & Mezcla' : 'Pads & Mix';
    this.el.innerHTML = `
      <div class="abd-engine-shell">
        <div data-el="header"></div>
        <div class="abd-engine-tabs-bar">
          <div class="abd-engine-tablist" role="tablist">
            <button type="button" class="abd-engine-tab ${this.activeTab === 0 ? 'is-active' : ''}" data-tab="0">${tabPresets}</button>
            <button type="button" class="abd-engine-tab ${this.activeTab === 1 ? 'is-active' : ''}" data-tab="1">${tabDrums}</button>
          </div>
          <div class="trdrums-badge-row"><span class="abd-engine-sub-title">${badge}</span></div>
        </div>
        <div class="abd-engine-pane" data-el="pane-0" ${this.activeTab !== 0 ? 'hidden' : ''}></div>
        <div class="abd-engine-pane trdrums-grid" data-el="pane-1" ${this.activeTab !== 1 ? 'hidden' : ''}></div>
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
    for (const p of specs) {
      if (!sections.has(p.section)) {
        const secEl = document.createElement('section');
        secEl.className = 'trdrums-section';
        secEl.dataset.section = p.section;
        secEl.innerHTML = `<h5 class="trdrums-section-title">${p.section.toUpperCase()}</h5><div class="trdrums-knobs" data-sec="${p.section}"></div>`;
        grid.appendChild(secEl);
        sections.set(p.section, secEl.querySelector('[data-sec]'));
      }
      const host = sections.get(p.section);
      const cell = document.createElement('div');
      cell.className = 'trdrums-knob-cell';
      host.appendChild(cell);
      const knob = new Knob(cell, {
        size: 38, skin: this.skin, bipolar: Boolean(p.bipolar),
        label: es ? p.labelEs : p.label, value: toNorm(p, p.defaultValue),
        unit: p.unit,
        onChange: (n) => this.bridge.setParam(p.key, toRaw(p, n)),
      });
      this.controls.push(knob);
      this.keyMap.set(p.key, { knob, p, setter: (v) => knob.setValue(toNorm(p, v)) });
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
    const desc = this.bridge.getDescriptor?.() || {};
    const state = this.bridge.getState?.() || {};
    const curName = this.bridge.getPresetName?.() || 'Init Kit';
    const isDigital = desc.typeId === 'tr_digital_synth';
    const model = resolveTrDigitalKitModel(curName, state.machineModel);
    if (isDigital && model !== this.currentModel && this.currentModel !== -1) this.render();
    this.headerBar?.sync({
      presetName: curName, sourceLabel: 'Factory', categoryId: 0,
      playMode: 'drum_map', coverUrl: isDigital ? this.resolveDigitalCover(model) : this.bridge.getCoverUrl?.(),
      browserOpen: this.activeTab === 0,
    });
    for (const [k, entry] of this.keyMap.entries()) {
      const raw = Object.prototype.hasOwnProperty.call(state, k) ? state[k] : this.bridge.getParam(k);
      if (Number.isFinite(raw)) entry.setter(raw);
    }
  }

  resolveDigitalCover(model) {
    const bridgeUrl = this.bridge.getCoverUrl?.() || '';
    const engineDefault = getEngineMetadata('tr_digital_synth')?.defaultImage || '';
    if (bridgeUrl && bridgeUrl !== engineDefault && !TR_DIGITAL_KIT_COVERS.includes(bridgeUrl)) return bridgeUrl;
    return resolveTrDigitalP4Cover('', model) || TR_DIGITAL_KIT_COVERS[model] || TR_DIGITAL_KIT_COVERS[0];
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

export function createTrDrumsEnginePanel(container, bridge, options = {}) {
  return new TrDrumsEnginePanel(container, bridge, options);
}

registerEnginePanel('tr808_synth', createTrDrumsEnginePanel);
registerEnginePanel('tr909_synth', createTrDrumsEnginePanel);
registerEnginePanel('tr_digital_synth', createTrDrumsEnginePanel);
