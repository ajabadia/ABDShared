/**
 * ABDShared — Components/SynthEngines/Emax/EmaxEnginePanel.js
 * Unified UnitKit panel for E-mu Emax II Player (emax_synth).
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + theme-safe .abd-kit-lcd).
 */

import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitLcdStrip,
  createKitStatusPill,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { EmaxMenuView } from './emaxMenuView.js';
import { EmaxSynthStageView } from './emaxSynthStageView.js';
import { EMAX_PARAM_LOOKUP, EMAX_TELEMETRY_KEYS } from './emaxParamSpecs.js';

registerEngineMetadata('emax_synth', {
  typeId: 'emax_synth',
  displayName: 'E-mu Emax II Player',
  shortBadge: 'EMAX',
  category: 'sampler',
  accentToken: 'var(--color-cat-4)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h12M6 13h8M6 16h5"/><circle cx="18" cy="15" r="1.5"/></svg>',
  defaultImage: '/assets/models/emu-emax2.webp',
  description: 'Reproductor E-mu Emax II: filtro H-Chip Q2.14, AHDSR dual, LFO, velocity y chorus sobre bancos .abdbank.',
});

export class EmaxEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.options = options;
    this.engineTypeId = 'emax_synth';
    this.stageView = null;
    this.menuView = null;
    this.lcd = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init Piano',
    });
    this.telemetryPills = new Map();
    this._lastPageId = undefined;

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'emax_synth',
      locale: options.locale,
      initialTab: options.initialTab === 0 ? 0 : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'emax-panel',
      defaultPresetName: 'Init Piano',
      defaultCategoryId: 0,
      browseTabLabel: 'Browse',
      browseTabLabelEs: 'Explorar',
      tabs: [{ id: 'emax', label: 'Emax II Synth', labelEs: 'Panel Emax II' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'EMAX' });
        this.telemetryPills.clear();
        for (const entry of EMAX_TELEMETRY_KEYS) {
          const pill = createKitStatusPill(shell.auxEl, {
            label: shell.locale === 'es' ? entry.labelEs : entry.label,
            value: '--',
            hasLed: false,
          });
          const valSpan = pill.pillEl.querySelector('.abd-kit-pill-val');
          if (valSpan) valSpan.dataset.el = `telemetry-${entry.key}`;
          this.telemetryPills.set(entry.key, pill);
        }
        createKitStatusPill(shell.auxEl, { label: 'H-CHIP Q2.14', hasLed: false, lit: true });

        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['EMAX II // INIT PIANO', 'OS PAGE: 00 CHANGE VOICE'],
        });

        const pane = shell.getPane('emax');
        const stageHost = document.createElement('div');
        const menuHost = document.createElement('div');
        pane.append(stageHost, menuHost);

        this.stageView = new EmaxSynthStageView(stageHost, this.bridge, {
          locale: shell.locale,
          context: shell.context,
        });
        this.menuView = new EmaxMenuView(menuHost, this.bridge, {
          locale: shell.locale,
          context: shell.context,
          onPageChange: (lbl) => this.lcd?.setLine(1, `OS PAGE: ${lbl.toUpperCase()}`),
        });
        if (Number.isFinite(this._lastPageId)) this.menuView.showPageById(this._lastPageId);
      },
      onSync: (state) => {
        const pName = this.bridge.getPresetName?.() || 'Init Piano';
        this.lcd?.setLine(0, `EMAX II // ${pName.toUpperCase()}`);
        this.lcdApi?.syncFromState(state);
        for (const entry of EMAX_TELEMETRY_KEYS) {
          const raw = Object.prototype.hasOwnProperty.call(state, entry.key) ? state[entry.key] : this.bridge.getParam?.(entry.key);
          const txt = Number.isFinite(raw) ? (EMAX_PARAM_LOOKUP.get(entry.key)?.format?.(raw) ?? String(raw)) : '--';
          this.telemetryPills.get(entry.key)?.setValue(txt);
        }
        this.stageView?.sync(state);
        this.menuView?.sync();
      },
      onDestroyChildren: () => {
        this._lastPageId = this.menuView?.activePageId;
        this.stageView?.destroy?.(); this.stageView = null;
        this.menuView?.destroy?.(); this.menuView = null;
        this.lcdApi?.destroy(); this.lcdApi = null;
        this.telemetryPills.clear();
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.stageView?.setParamVisual(key, value); this.menuView?.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.stageView?.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createEmaxEnginePanel(container, bridge, options = {}) {
  return new EmaxEnginePanel(container, bridge, options);
}

registerEnginePanel('emax_synth', createEmaxEnginePanel);
