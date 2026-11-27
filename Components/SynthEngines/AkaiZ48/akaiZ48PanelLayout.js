/**
 * ABDShared — Components/SynthEngines/AkaiZ48/akaiZ48PanelLayout.js
 * Marcado del panel Z4/Z8: pestañas por dominio, subpestañas y tarjetas.
 * Strictly < 200 lines. 100% CSS tokens.
 */
import { AKAI_Z48_PAGES, AKAI_Z48_TOP_TABS } from './akaiZ48ParamSpecs.js';

export const AKAI_Z48_SECTION_LABELS = Object.freeze({
  program: ['PROGRAM', 'PROGRAMA'], stretch: ['TIME STRETCH', 'TIME STRETCH'],
  master: ['MASTER', 'MAESTRO'], envelopes: ['ENVELOPES 1-3', 'ENVOLVENTES 1-3'],
  filter: ['FILTERS 1-3', 'FILTROS 1-3'], lfos: ['LFO 1 / LFO 2', 'LFO 1 / LFO 2'],
  keygroup: ['KEYGROUP 0', 'KEYGROUP 0'], zone: ['ZONE 0', 'ZONA 0'],
  loop: ['LOOPS 1-8', 'LOOPS 1-8'], modmatrix: ['MOD MATRIX', 'MATRIZ DE MODULACION'],
  sample: ['SAMPLE', 'MUESTRA'],
});

export function z48Fmt(p, raw) {
  if (p.isSwitch) return raw >= 0.5 ? 'ON' : 'OFF';
  const rSym = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));
  const v = p.intStep || Math.abs(raw) >= 1000 ? rSym(raw) : Number(raw).toFixed(1);
  return p.unit ? `${v} ${p.unit}` : String(v);
}

export function z48PagesHtml(tabId, activePage, es) {
  return (AKAI_Z48_PAGES[tabId] || []).map((p, i) => {
    const active = activePage === p.id || (!i && !activePage);
    const cards = p.sections.map((sid) => {
      const txt = AKAI_Z48_SECTION_LABELS[sid] || [sid, sid];
      return `<div class="akaz48-card" data-sec="${sid}"><div class="akaz48-card-title">${es ? txt[1] : txt[0]}</div><div class="akaz48-knobs-row" data-slots="${tabId}:${sid}"></div></div>`;
    }).join('');
    return `<div class="akaz48-page${p.matrix ? ' akaz48-page--matrix' : ''}" data-page="${p.id}" ${active ? '' : 'hidden'}>${cards}</div>`;
  }).join('');
}

export function z48ShellHtml(activeTab, activePage, es) {
  const label = (x) => (es ? x.labelEs : x.label);
  const tabs = AKAI_Z48_TOP_TABS.map((x) => `<button type="button" class="abd-engine-tab" role="tab" data-top-tab="${x.id}" aria-selected="${activeTab === x.id}">${label(x)}</button>`).join('');
  const views = AKAI_Z48_TOP_TABS.filter((x) => x.id !== 'presets').map((x) => {
    const subs = AKAI_Z48_PAGES[x.id].map((p) => `<button type="button" class="akaz48-subtab" data-tab="${x.id}" data-subpage="${p.id}" aria-selected="${activePage[x.id] === p.id}">${label(p)}</button>`).join('');
    return `<div class="akaz48-view" data-view="${x.id}" ${activeTab === x.id ? '' : 'hidden'}><div class="akaz48-subtabs" role="tablist">${subs}</div><div class="abd-engine-pane akaz48-page-host" data-pages="${x.id}">${z48PagesHtml(x.id, activePage[x.id], es)}</div></div>`;
  }).join('');
  return `<div class="abd-engine-shell akaz48-shell">
      <div data-el="header"></div>
      <div class="abd-engine-tabs-bar"><div class="abd-engine-tablist" role="tablist">${tabs}</div>
        <div class="akaz48-brand"><span class="akaz48-logo-text">AKAI</span>
          <span class="akaz48-model-text">Z4 / Z8</span>
          <span class="akaz48-lcd-badge">24-BIT / 96 kHz / 132 PARAM</span></div></div>
      <div class="abd-engine-pane" data-el="pane-presets" ${activeTab === 'presets' ? '' : 'hidden'}></div>
      ${views}
    </div>`;
}
