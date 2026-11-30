/**
 * ABDShared — Components/SynthEngines/AkaiZ48/akaiZ48PanelLayout.js
 * Declarative UnitKit builder for Akai Z4/Z8 tabs, subpages and cards.
 * Strictly < 200 lines. 0 #hex colors.
 */
import { createKitCard, createKitSubTabs } from '../../UnitKit/index.js';
import { AKAI_Z48_PAGES } from './akaiZ48ParamSpecs.js';

export const AKAI_Z48_SECTION_LABELS = Object.freeze({
  program: ['PROGRAM', 'PROGRAMA'],
  stretch: ['TIME STRETCH', 'TIME STRETCH'],
  master: ['MASTER', 'MAESTRO'],
  envelopes: ['ENVELOPES 1-3', 'ENVOLVENTES 1-3'],
  filter: ['FILTERS 1-3', 'FILTROS 1-3'],
  lfos: ['LFO 1 / LFO 2', 'LFO 1 / LFO 2'],
  keygroup: ['KEYGROUP 0', 'KEYGROUP 0'],
  zone: ['ZONE 0', 'ZONA 0'],
  loop: ['LOOPS 1-8', 'LOOPS 1-8'],
  modmatrix: ['MOD MATRIX', 'MATRIZ DE MODULACION'],
  sample: ['SAMPLE', 'MUESTRA'],
});

export function z48Fmt(p, raw) {
  if (p.isSwitch) return raw >= 0.5 ? 'ON' : 'OFF';
  const rSym = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));
  const v = p.intStep || Math.abs(raw) >= 1000 ? rSym(raw) : Number(raw).toFixed(1);
  return p.unit ? `${v} ${p.unit}` : String(v);
}

export function buildZ48TabPages(paneEl, tabId, activePageId, es, onSelectPage) {
  const pages = AKAI_Z48_PAGES[tabId] || [];
  const subTabs = createKitSubTabs(paneEl, {
    ariaLabel: tabId,
    tabs: pages.map((p) => ({ id: p.id, label: es ? p.labelEs : p.label })),
    activeId: activePageId,
    onChange: (pageId) => onSelectPage?.(pageId),
  });

  const pageHost = document.createElement('div');
  pageHost.dataset.pages = tabId;

  for (const [idx, page] of pages.entries()) {
    const active = activePageId ? page.id === activePageId : idx === 0;
    const pageEl = document.createElement('div');
    pageEl.className = `abd-kit-grid${page.matrix ? ' akaz48-page--matrix' : ''}`;
    pageEl.dataset.page = page.id;
    pageEl.hidden = !active;

    for (const sid of page.sections) {
      const txt = AKAI_Z48_SECTION_LABELS[sid] || [sid, sid];
      createKitCard(pageEl, {
        id: sid,
        title: es ? txt[1] : txt[0],
        bodyClassName: page.matrix ? 'abd-kit-mod-list' : 'abd-kit-controls',
        slotsId: `${tabId}:${sid}`,
      });
    }
    pageHost.appendChild(pageEl);
  }

  paneEl.appendChild(pageHost);
  return { subTabs, pageHost };
}
