/**
 * ABDShared — Components/SynthEngines/MikroVius/MikroViusEnginePanel.js
 * Unified UnitKit v2 panel for ABDMikroVius VA (mikrovius_synth):
 * 2-row multi-instance Synthesis + shared ModMatrix (9 Virus routes) + FX + Voice LEDs / Compare / RND PTCH.
 * Strictly < 180 lines. 0 #hex/rgb literals.
 */

import {
  UnitEngineShell, createDisplayStateBus, createKitStatusPill,
  mountKitBlockGroup, mountKitVoiceLeds, mountUniversalLcd, safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { registerEngineDefinition } from '../enginePanelRegistry.js';
import {
  MIKROVIUS_ARCHETYPES, MIKROVIUS_BLOCK_ROWS, MIKROVIUS_MANIFEST,
  MIKROVIUS_PARAM_SPECS, randomizeMikroViusPatch,
} from './mikroViusBlocks.js';
import { MikroViusModMatrixView } from './mikroViusModMatrixView.js';
import { mountMikroViusMasterBlock } from './mikroViusMasterBlock.js';
import { createMikroViusBrowserBridge } from './mikroViusSysexBankStore.js';

export { MIKROVIUS_MANIFEST };

export class MikroViusEnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.bridge = createMikroViusBrowserBridge(bridge);
    this.engineTypeId = 'mikrovius_synth';
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.showMasterBlock = Boolean(options.showMasterBlock);
    this.blockGroups = [];
    this.masterBlock = null;
    this.modView = null;
    this.lcdMount = null;
    this.voiceLedsApi = null;
    this.compareBtn = null;
    this.compareSavedPatch = null;
    this.gatePill = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: this.bridge?.getPresetName?.() || MIKROVIUS_MANIFEST.defaultPresetName,
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: 'mikrovius_synth',
      ...(options.unitId ? { unitId: options.unitId } : {}),
      rawBridge: this.rawBridge,
      locale: options.locale,
      initialTab: options.initialTab || 'synth',
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'mikrovius-panel',
      defaultPresetName: MIKROVIUS_MANIFEST.defaultPresetName,
      defaultCategoryId: MIKROVIUS_MANIFEST.defaultCategoryId,
      browseTabLabel: 'Presets / SysEx',
      browseTabLabelEs: 'Presets / SysEx',
      tabs: [
        { id: 'synth', label: 'Synthesis', labelEs: 'Síntesis' },
        { id: 'modmatrix', label: 'Mod Matrix', labelEs: 'Mod Matrix' },
        { id: 'fx', label: 'FX & Vocoder', labelEs: 'FX y Vocoder' },
      ],
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => this._syncState(state),
      onDestroyChildren: () => this._destroyChildren(),
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    this._buildTelemetryStrip(shell.auxEl, shell.locale === 'es');
    const opts = {
      locale: shell.locale,
      context: shell.context,
      cardIdPrefix: 'mikrovius-',
      ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}),
      onParamInput: (k, v) => this.displayBus?.showParam('MVIU', k, String(v)),
    };
    this.blockGroups = [];
    const synthPane = shell.getPane('synth');
    let synthRowsHost = synthPane;
    let synthLayout = null;
    if (this.showMasterBlock && synthPane) {
      synthLayout = document.createElement('div');
      synthLayout.className = 'mviu-synth-layout';
      synthRowsHost = document.createElement('div');
      synthRowsHost.className = 'mviu-synth-rows';
      synthLayout.appendChild(synthRowsHost);
      synthPane.appendChild(synthLayout);
    }
    for (const row of MIKROVIUS_BLOCK_ROWS) {
      const pane = row.tab === 'synth' ? synthRowsHost : shell.getPane(row.tab);
      if (!pane) continue;
      const grid = document.createElement('div');
      grid.className = 'abd-kit-grid abd-kit-grid--blocks';
      grid.dataset.row = row.row || row.tab;
      pane.appendChild(grid);
      this.blockGroups.push(mountKitBlockGroup(grid, shell.scope, this.bridge, row.sections, opts));
    }
    if (this.showMasterBlock && synthLayout) {
      this.masterBlock = mountMikroViusMasterBlock(synthLayout, shell.scope, this.bridge, opts);
    }
    this.modView = new MikroViusModMatrixView(shell.getPane('modmatrix'), this.bridge, { locale: shell.locale });
  }

  _buildTelemetryStrip(hostEl, es) {
    const row = document.createElement('div'); row.className = 'abd-kit-row';
    const lcdEl = document.createElement('div'); lcdEl.className = 'abd-kit-shell-lcd'; lcdEl.dataset.el = 'engine-lcd';
    this.lcdMount = mountUniversalLcd(lcdEl, { variant: 'strip', inPlace: true, lines: 1, bus: this.displayBus });
    this.gatePill = createKitStatusPill(row, { label: es ? 'VOZ' : 'VOICE', lit: false });
    this.voiceLedsApi = mountKitVoiceLeds(null, { count: 16 });
    const archSel = document.createElement('select');
    archSel.className = 'abd-engine-select'; archSel.dataset.el = 'archetype-select'; archSel.setAttribute('aria-label', 'Sound Archetype');
    archSel.innerHTML = MIKROVIUS_ARCHETYPES.map((a) => `<option value="${a}">${a.toUpperCase()}</option>`).join('');
    const rndBtn = document.createElement('button');
    rndBtn.type = 'button'; rndBtn.className = 'abd-engine-btn'; rndBtn.dataset.el = 'rnd-patch-btn'; rndBtn.textContent = 'RND PTCH';
    rndBtn.addEventListener('click', () => {
      this.compareSavedPatch = null; this.compareBtn?.setAttribute('aria-pressed', 'false');
      this._applyPatch(randomizeMikroViusPatch(archSel.value)); this.displayBus?.showClipboard('RND', archSel.value.toUpperCase());
    });
    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button'; this.compareBtn.className = 'abd-engine-btn'; this.compareBtn.dataset.el = 'compare-btn';
    this.compareBtn.setAttribute('aria-pressed', 'false'); this.compareBtn.textContent = 'Compare';
    this.compareBtn.addEventListener('click', () => this._toggleCompare());
    row.append(lcdEl, this.voiceLedsApi.el, archSel, rndBtn, this.compareBtn); hostEl.appendChild(row);
  }

  _getSnapshot() {
    const st = this.bridge?.getState?.() || {}, out = {};
    for (const sp of MIKROVIUS_PARAM_SPECS) {
      const v = st[sp.key] ?? this.bridge?.getParam?.(sp.key) ?? sp.defaultValue ?? 0;
      out[sp.key] = Number.isFinite(Number(v)) ? Number(v) : (sp.defaultValue ?? 0);
    }
    return out;
  }

  _applyPatch(patch = {}) {
    for (const [k, v] of Object.entries(patch)) {
      if (!Number.isFinite(Number(v))) continue;
      safeSetBridgeParam(this.bridge, k, Number(v));
      this.shell.setParamVisual(k, Number(v));
    }
    this.shell.syncFromBridge();
  }

  _toggleCompare() {
    if (!this.compareBtn) return;
    const cur = this._getSnapshot();
    if (!this.compareSavedPatch) {
      this.compareSavedPatch = cur;
      this.compareBtn.setAttribute('aria-pressed', 'true');
      this.displayBus?.showClipboard('COMPARE', 'A');
      return;
    }
    const prev = this.compareSavedPatch;
    this.compareSavedPatch = cur;
    this._applyPatch(prev);
    const active = this.compareBtn.getAttribute('aria-pressed') === 'true';
    this.compareBtn.setAttribute('aria-pressed', String(!active));
    this.displayBus?.showClipboard('COMPARE', active ? 'B' : 'A');
  }

  _syncState(state = {}) {
    const lit = (state.gate ?? 0) >= 0.5 || (state.sounding ?? 0) >= 0.5;
    this.gatePill?.setLit(lit);
    if (Array.isArray(state?.voices)) this.voiceLedsApi?.setStates?.(state.voices);
    const presetName = this.bridge?.getPresetName?.() || state?.presetName;
    if (presetName) this.displayBus?.setIdle(presetName);
    this.modView?.sync(state);
    for (const g of this.blockGroups) g.evaluateConditions(state);
  }

  _destroyChildren() {
    for (const g of this.blockGroups) g.destroy();
    this.blockGroups = [];
    this.masterBlock?.destroy?.(); this.masterBlock = null;
    this.modView?.destroy(); this.modView = null;
    this.lcdMount?.destroy(); this.lcdMount = null;
    this.voiceLedsApi?.destroy(); this.voiceLedsApi = null;
    this.gatePill = null; this.compareBtn = null;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createMikroViusEnginePanel(container, bridge, options = {}) {
  return new MikroViusEnginePanel(container, bridge, options);
}

registerEngineDefinition({
  typeId: 'mikrovius_synth',
  createPanel: createMikroViusEnginePanel,
  factoryPresets: MIKROVIUS_MANIFEST.factoryPresets,
  isAlgorithmic: true,
});
