/**
 * ABDShared — Components/SynthEngines/AkaiZ48/AkaiZ48EnginePanel.js
 * Unified UnitKit panel for Akai Z4/Z8 / MPC4000 (132 CDD params across coherent tabs/subpages).
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + visible numeric values).
 */

import {
  UnitEngineShell, attachShellUniversalLcd, createDisplayStateBus, createKitStatusPill,
  mountKitSpecCell, safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import {
  AKAI_Z48_PAGES, AKAI_Z48_PARAM_SPECS, AKAI_Z48_SECTION_TAB, AKAI_Z48_TOP_TABS,
  akaiZ48EngineToWire, akaiZ48NormToWire, akaiZ48WireToEngine, akaiZ48WireToNorm,
} from './akaiZ48ParamSpecs.js';
import { buildZ48TabPages, z48Fmt } from './akaiZ48PanelLayout.js';

registerEngineMetadata('akai_z48_synth', {
  typeId: 'akai_z48_synth',
  displayName: 'Akai Z4/Z8 / MPC4000 Sampler',
  shortBadge: 'Z48',
  category: 'sampler',
  accentToken: 'var(--color-cat-5)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/></svg>',
  defaultImage: '/assets/models/akai-z48.webp',
  description: 'Sampler Akai Z4/Z8: 128 keygroups, 4 zonas, 3 filtros, 3 envolventes, 2 LFO, 8 slots de modulacion y time stretch.',
});

const EDITABLE_TABS = AKAI_Z48_TOP_TABS.filter((x) => x.id !== 'presets');

function mountZ48ModMatrixCell(slot, scope, bridge, p, es, onParamInput) {
  const n = /modSlot(\d)/.exec(p.id)?.[1] || '1';
  let rowEl = slot.querySelector(`[data-modrow="${n}"]`);
  if (!rowEl) {
    rowEl = document.createElement('div');
    rowEl.className = 'abd-kit-mod-row';
    rowEl.dataset.modrow = n;
    const tag = document.createElement('span');
    tag.className = 'abd-kit-mod-tag';
    tag.textContent = `SLOT ${n}`;
    rowEl.appendChild(tag);
    slot.appendChild(rowEl);
  }
  const short = /modSlot\d+(Source|Dest|Amount)$/.exec(p.id)?.[1];
  const shortLabel = { Source: es ? 'ORIGEN' : 'SRC', Dest: 'DEST', Amount: es ? 'CANT' : 'AMT' }[short] || (es ? p.labelEs : p.label);
  const cell = document.createElement('div');
  cell.className = 'abd-kit-cell';
  cell.dataset.paramId = p.key;
  cell.dataset.cddId = p.id;
  const row = document.createElement('div');
  row.className = 'abd-kit-range-row';
  const lbl = document.createElement('span');
  lbl.className = 'abd-kit-label';
  lbl.textContent = shortLabel;
  lbl.title = es ? p.labelEs : p.label;
  const range = document.createElement('input');
  range.type = 'range';
  range.className = 'abd-slider akaz48-range';
  range.min = String(p.min);
  range.max = String(p.max);
  range.step = p.intStep ? '1' : '0.1';
  range.value = String(p.defaultValue);
  range.setAttribute('aria-label', es ? p.labelEs : p.label);
  const num = document.createElement('span');
  num.className = 'abd-kit-val';
  num.textContent = z48Fmt(p, p.defaultValue);
  range.addEventListener('input', () => {
    const wire = Number(range.value);
    num.textContent = z48Fmt(p, wire);
    safeSetBridgeParam(bridge, p.key, akaiZ48WireToEngine(p, wire));
    onParamInput?.(p.key, wire, { ...p, format: (w) => z48Fmt(p, w) });
  });
  row.append(lbl, range, num);
  cell.appendChild(row);
  rowEl.appendChild(cell);
  scope.register(p.key, null, (engVal) => {
    const wire = akaiZ48EngineToWire(p, engVal);
    range.value = String(wire);
    num.textContent = z48Fmt(p, wire);
  });
}

export class AkaiZ48EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    const t = options.initialTab;
    const initTab = AKAI_Z48_TOP_TABS.some((x) => x.id === t) ? t
      : Number.isInteger(t) ? (AKAI_Z48_TOP_TABS[t]?.id || 'program') : 'program';
    this.activePage = Object.fromEntries(EDITABLE_TABS.map((x) => [x.id, AKAI_Z48_PAGES[x.id][0].id]));
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Z48 Init',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'akai_z48_synth',
      locale: options.locale,
      initialTab: initTab,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--akaz48 akaz48-panel',
      tabs: EDITABLE_TABS,
      onBuild: (shell) => {
        const es = shell.locale === 'es';
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'Z4/Z8' });
        createKitStatusPill(shell.auxEl, { label: 'AKAI Z4 / Z8', value: '24-BIT / 96 kHz / 132 PARAM', lit: true });
        for (const tab of EDITABLE_TABS) {
          buildZ48TabPages(shell.getPane(tab.id), tab.id, this.activePage[tab.id], es, (pid) => this.switchPage(tab.id, pid));
        }
        for (const p of AKAI_Z48_PARAM_SPECS) {
          const tab = AKAI_Z48_SECTION_TAB[p.section] || 'program';
          const slot = shell.el.querySelector(`[data-slots="${tab}:${p.section}"]`);
          if (!slot) continue;
          if (p.section === 'modmatrix' && !p.isSwitch) {
            mountZ48ModMatrixCell(slot, shell.scope, this.bridge, p, es, this.lcdApi.onParamInput);
          } else {
            mountKitSpecCell(slot, shell.scope, this.bridge, {
              ...p,
              wireToEngine: (w) => akaiZ48WireToEngine(p, w),
              engineToWire: (e) => akaiZ48EngineToWire(p, e),
              toNorm: (w) => akaiZ48WireToNorm(p, w),
              toRaw: (n) => akaiZ48NormToWire(p, n),
              format: (w) => z48Fmt(p, w),
            }, { locale: shell.locale, context: shell.context, size: 'sm', onParamInput: this.lcdApi.onParamInput });
          }
        }
      },
      onSync: (state) => this.lcdApi?.syncFromState(state),
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  switchTab(id) {
    if (!AKAI_Z48_TOP_TABS.some((x) => x.id === id)) return;
    this.shell.selectTab(id, false);
  }

  switchPage(tab, pageId) {
    const pages = AKAI_Z48_PAGES[tab] || [];
    if (!pages.some((p) => p.id === pageId)) return;
    this.activePage[tab] = pageId;
    const pane = this.shell.getPane(tab);
    pane?.querySelectorAll('[data-subtab]').forEach((b) => {
      const act = b.dataset.subtab === pageId;
      b.setAttribute('aria-selected', String(act));
      b.tabIndex = act ? 0 : -1;
    });
    pane?.querySelectorAll(`[data-pages="${tab}"] [data-page]`).forEach((pg) => {
      pg.hidden = pg.dataset.page !== pageId;
    });
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createAkaiZ48EnginePanel(container, bridge, options = {}) {
  return new AkaiZ48EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_z48_synth', createAkaiZ48EnginePanel);
