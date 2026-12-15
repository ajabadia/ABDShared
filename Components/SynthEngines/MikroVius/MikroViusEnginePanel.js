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
    this.externalTelemetry = Boolean(options.externalTelemetry);
    this.blockGroups = [];
    this.masterBlock = null;
    this.modView = null;
    this.lcdMount = null;
    this.voiceLedsApi = null;
    this.rndBtn = null;
    this.compareBtn = null;
    this.compareBase = null;      // patch as loaded: the A side
    this.compareOther = null;     // edits made since the load: the B side
    this.comparePresetName = null;
    this.gatePill = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: this.bridge?.getPresetName?.() || MIKROVIUS_MANIFEST.defaultPresetName,
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: 'mikrovius_synth',
      ...(options.unitId ? { unitId: options.unitId } : {}),
      rawBridge: this.rawBridge,
      locale: options.locale,
      ...(options.brand ? { brand: options.brand } : {}),
      ...(options.onBrowserChange ? { onBrowserChange: options.onBrowserChange } : {}),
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
    this.gatePill = createKitStatusPill(null, { label: es ? 'VOZ' : 'VOICE', lit: false });
    this.voiceLedsApi = mountKitVoiceLeds(null, { count: 16 });
    const rndBtn = document.createElement('button');
    rndBtn.type = 'button'; rndBtn.className = 'abd-engine-btn'; rndBtn.dataset.el = 'rnd-patch-btn'; rndBtn.textContent = 'RND PTCH';
    rndBtn.addEventListener('click', () => {
      this.compareSavedPatch = null; this.compareBtn?.setAttribute('aria-pressed', 'false');
      this._applyPatch(randomizeMikroViusPatch('any')); this.displayBus?.showClipboard('RND', 'ANY');
    });
    this.rndBtn = rndBtn;
    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button'; this.compareBtn.className = 'abd-engine-btn'; this.compareBtn.dataset.el = 'compare-btn';
    this.compareBtn.setAttribute('aria-pressed', 'false'); this.compareBtn.textContent = 'Compare';
    this.compareBtn.addEventListener('click', () => this._toggleCompare());
    if (this.externalTelemetry) return;
    const row = document.createElement('div'); row.className = 'abd-kit-row';
    const lcdEl = document.createElement('div'); lcdEl.className = 'abd-kit-shell-lcd'; lcdEl.dataset.el = 'engine-lcd';
    this.lcdMount = mountUniversalLcd(lcdEl, { variant: 'strip', inPlace: true, lines: 1, bus: this.displayBus });
    row.append(this.gatePill.el, lcdEl, this.voiceLedsApi.el, rndBtn, this.compareBtn);
    hostEl.appendChild(row);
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

  // A/B: A is the patch as it was loaded, B is what the controls hold now.
  // The key (Ctrl+B) and the Compare button call this.
  _toggleCompare() {
    if (!this.compareBtn) return;
    if (!this.compareBase) this.compareBase = this._getSnapshot();
    const active = this.compareBtn.getAttribute('aria-pressed') === 'true';
    if (!active) {
      this.compareOther = this._getSnapshot();
      this._applyPatch(this.compareBase);
      this.compareBtn.setAttribute('aria-pressed', 'true');
      this.displayBus?.showClipboard('COMPARE', 'A');
      return;
    }
    this._applyPatch(this.compareOther || this.compareBase);
    this.compareBtn.setAttribute('aria-pressed', 'false');
    this.displayBus?.showClipboard('COMPARE', 'B');
  }

  _syncState(state = {}) {
    const lit = (state.gate ?? 0) >= 0.5 || (state.sounding ?? 0) >= 0.5;
    this.gatePill?.setLit(lit);
    if (Array.isArray(state?.voices)) this.voiceLedsApi?.setStates?.(state.voices);
    const presetName = this.bridge?.getPresetName?.() || state?.presetName;
    if (presetName) this.displayBus?.setIdle(presetName);
    // A new patch resets the A side of the compare.
    if (presetName && presetName !== this.comparePresetName) {
      this.comparePresetName = presetName;
      this.compareBase = this._getSnapshot();
      this.compareOther = null;
      this.compareBtn?.setAttribute('aria-pressed', 'false');
    }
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
    this.gatePill = null; this.rndBtn = null; this.compareBtn = null;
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
