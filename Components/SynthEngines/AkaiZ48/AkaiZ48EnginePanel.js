/**
 * ABDShared — Components/SynthEngines/AkaiZ48/AkaiZ48EnginePanel.js
 * Panel Z4/Z8 con pestañas por dominio y subpestañas coherentes, al estilo de
 * ABD Linear LA-50 / CM-32L. Los 132 parametros del CDD siguen accesibles.
 * Strictly < 200 lines. 100% CSS tokens.
 */
import './akaiZ48-panel.css';
import { Knob } from '../../knob.js';
import { EngineHeaderBar } from '../Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../Common/enginePresetBrowser.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import {
  AKAI_Z48_PARAM_SPECS, AKAI_Z48_PAGES, AKAI_Z48_SECTION_TAB, AKAI_Z48_TOP_TABS,
  akaiZ48EngineToWire, akaiZ48NormToWire, akaiZ48WireToEngine, akaiZ48WireToNorm,
} from './akaiZ48ParamSpecs.js';
import { z48Fmt, z48ShellHtml } from './akaiZ48PanelLayout.js';

registerEngineMetadata('akai_z48_synth', {
  typeId: 'akai_z48_synth', displayName: 'Akai Z4/Z8 / MPC4000 Sampler', shortBadge: 'Z48',
  category: 'sampler', accentToken: 'var(--color-cat-5)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/></svg>',
  defaultImage: '/assets/models/akai-z48.webp',
  description: 'Sampler Akai Z4/Z8: 128 keygroups, 4 zonas, 3 filtros, 3 envolventes, 2 LFO, 8 slots de modulacion y time stretch.',
});

export class AkaiZ48EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge; this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    const t = options.initialTab;
    this.activeTab = AKAI_Z48_TOP_TABS.some((x) => x.id === t) ? t
      : Number.isInteger(t) ? (AKAI_Z48_TOP_TABS[t]?.id || 'program') : 'program';
    const editable = AKAI_Z48_TOP_TABS.filter((x) => x.id !== 'presets');
    this.activePage = Object.fromEntries(editable.map((x) => [x.id, AKAI_Z48_PAGES[x.id][0].id]));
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
    this.el.innerHTML = z48ShellHtml(this.activeTab, this.activePage, this.locale === 'es');
    this.headerBar = new EngineHeaderBar(this.el.querySelector('[data-el="header"]'), this.bridge, {
      locale: this.locale, onToggleBrowser: () => this.switchTab(this.activeTab === 'presets' ? 'program' : 'presets'),
      onStepPreset: (d) => void this.browserView?.stepPreset(d),
      onSaved: () => void this.browserView?.refresh(),
      onLoadedInit: () => this.syncFromBridge(),
    });
    this.browserView = new EnginePresetBrowser(this.el.querySelector('[data-el="pane-presets"]'), this.bridge, {
      locale: this.locale, onSelect: (_it, _src, openEditor) => { if (openEditor) this.switchTab('program'); else this.syncFromBridge(); },
    });
    this.mountControls();
    this.el.querySelectorAll('[data-top-tab]').forEach((b) => b.addEventListener('click', () => this.switchTab(b.dataset.topTab)));
    this.el.querySelectorAll('[data-subpage]').forEach((b) => b.addEventListener('click', () => this.switchPage(b.dataset.tab, b.dataset.subpage)));
  }

  mountControls() {
    this.controls = []; this.keyMap.clear();
    const es = this.locale === 'es';
    for (const p of AKAI_Z48_PARAM_SPECS) {
      const tab = AKAI_Z48_SECTION_TAB[p.section] || 'program';
      const slot = this.el.querySelector(`[data-slots="${tab}:${p.section}"]`);
      if (!slot) continue;
      let host = slot;
      if (p.section === 'modmatrix') {
        const n = /modSlot(\d)/.exec(p.id)?.[1] || '1';
        host = slot.querySelector(`[data-modrow="${n}"]`);
        if (!host) {
          host = document.createElement('div');
          host.className = 'akaz48-mod-row'; host.dataset.modrow = n;
          const tag = document.createElement('span');
          tag.className = 'akaz48-mod-tag'; tag.textContent = `SLOT ${n}`;
          host.appendChild(tag); slot.appendChild(host);
        }
      }
      this.mountCell(p, host, es);
    }
  }

  mountCell(p, host, es) {
    const cell = document.createElement('div');
    cell.className = 'akaz48-cell'; cell.dataset.paramId = p.key; cell.dataset.cddId = p.id;
    const lbl = document.createElement('span'); lbl.className = 'akaz48-label'; lbl.textContent = es ? p.labelEs : p.label;
    let item;
    if (p.section === 'modmatrix' && !p.isSwitch) {
      const short = /modSlot\d+(Source|Dest|Amount)$/.exec(p.id)?.[1];
      const shortLabel = { Source: es ? 'ORIGEN' : 'SRC', Dest: 'DEST', Amount: es ? 'CANT' : 'AMT' }[short] || (es ? p.labelEs : p.label);
      const row = document.createElement('div'); row.className = 'akaz48-range-row';
      const name = document.createElement('span'); name.className = 'akaz48-range-label'; name.textContent = shortLabel;
      const range = document.createElement('input'); range.type = 'range'; range.className = 'abd-slider akaz48-range';
      range.min = String(p.min); range.max = String(p.max); range.step = p.intStep ? '1' : '0.1';
      range.value = String(p.defaultValue); range.setAttribute('aria-label', es ? p.labelEs : p.label);
      const num = document.createElement('span'); num.className = 'akaz48-val'; num.textContent = z48Fmt(p, p.defaultValue);
      range.addEventListener('input', () => { const wire = Number(range.value); num.textContent = z48Fmt(p, wire); this.bridge.setParam?.(p.key, akaiZ48WireToEngine(p, wire)); });
      row.append(name, range, num); cell.appendChild(row); item = { spec: p, range, numEl: num };
    } else {
      cell.appendChild(lbl);
      if (p.isSwitch) {
        const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'akaz48-switch-btn'; sw.textContent = 'OFF';
        sw.addEventListener('click', () => this.bridge.setParam?.(p.key, akaiZ48WireToEngine(p, sw.classList.contains('is-active') ? 0 : 1)));
        cell.appendChild(sw); item = { spec: p, switchEl: sw };
      } else {
        const mount = document.createElement('div');
        const num = document.createElement('span'); num.className = 'akaz48-val'; num.textContent = z48Fmt(p, p.defaultValue);
        const knob = new Knob(mount, {
          size: 34, skin: this.options.skin || 'vector', value: akaiZ48WireToNorm(p, p.defaultValue),
          bipolar: p.bipolar,
          onChange: (n) => { const wire = akaiZ48NormToWire(p, n); num.textContent = z48Fmt(p, wire); this.bridge.setParam?.(p.key, akaiZ48WireToEngine(p, wire)); },
        });
        cell.appendChild(mount); cell.appendChild(num); item = { spec: p, knob, numEl: num };
      }
    }
    host.appendChild(cell);
    this.controls.push(item);
    if (!this.keyMap.has(p.key)) this.keyMap.set(p.key, []);
    this.keyMap.get(p.key).push(item);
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
    const wire = akaiZ48EngineToWire(items[0].spec, value);
    items.forEach((item) => this.applyValue(item, wire));
  }

  applyValue(item, wire) {
    const p = item.spec;
    if (item.range) {
      item.range.value = String(wire); item.numEl.textContent = z48Fmt(p, wire);
    } else if (item.knob) {
      item.knob.setValue(akaiZ48WireToNorm(p, wire)); item.numEl.textContent = z48Fmt(p, wire);
    } else if (item.switchEl) {
      const on = wire >= 0.5;
      item.switchEl.classList.toggle('is-active', on); item.switchEl.textContent = on ? 'ON' : 'OFF';
    }
  }

  switchTab(id) {
    if (!AKAI_Z48_TOP_TABS.some((x) => x.id === id)) return;
    this.activeTab = id;
    this.el.querySelectorAll('[data-top-tab]').forEach((b) => {
      const act = b.dataset.topTab === id;
      b.classList.toggle('is-active', act); b.setAttribute('aria-selected', String(act));
    });
    const pre = this.el.querySelector('[data-el="pane-presets"]');
    if (pre) pre.hidden = id !== 'presets';
    AKAI_Z48_TOP_TABS.forEach((x) => {
      if (x.id !== 'presets') this.el.querySelector(`[data-view="${x.id}"]`).hidden = id !== x.id;
    });
    this.headerBar?.sync?.();
    if (id === 'presets') void this.browserView?.refresh();
  }

  switchPage(tab, pageId) {
    const pages = AKAI_Z48_PAGES[tab] || [];
    if (!pages.some((p) => p.id === pageId)) return;
    this.activePage[tab] = pageId;
    this.el.querySelectorAll(`[data-subpage][data-tab="${tab}"]`).forEach((b) => {
      const act = b.dataset.subpage === pageId;
      b.classList.toggle('is-active', act); b.setAttribute('aria-selected', String(act));
    });
    this.el.querySelectorAll(`[data-pages="${tab}"] [data-page]`).forEach((pg) => { pg.hidden = pg.dataset.page !== pageId; });
  }

  destroyChildren() {
    this.headerBar?.destroy?.(); this.browserView?.destroy?.();
    this.controls.forEach((c) => (c.knob || c.slider)?.destroy?.());
    this.controls = []; this.keyMap.clear();
  }

  destroy() { this.unsub?.(); this.destroyChildren(); this.el.remove(); }
}

export function createAkaiZ48EnginePanel(container, bridge, options = {}) {
  return new AkaiZ48EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_z48_synth', createAkaiZ48EnginePanel);
