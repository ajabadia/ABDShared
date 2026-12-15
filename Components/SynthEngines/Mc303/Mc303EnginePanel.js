/**
 * ABDShared — Components/SynthEngines/Mc303/Mc303EnginePanel.js
 * Unified UnitKit v2 panel for ABDRMC-303 (mc303_synth).
 * Strictly < 190 lines. 0 #hex/rgb literals.
 */

import {
  UnitEngineShell, createDisplayStateBus, createKitStatusPill,
  mountKitBlockGroup, mountKitVoiceLeds, mountUniversalLcd, safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { registerEngineDefinition } from '../enginePanelRegistry.js';
import { MC303_ALL_PARAM_SPECS, MC303_MANIFEST, MC303_TONE_BLOCK_ROWS } from './mc303Blocks.js';
import { Mc303DrumKitOverview } from './mc303DrumKitOverview.js';
import { Mc303DrumMapView } from './mc303DrumMapView.js';

export { MC303_MANIFEST };

export class Mc303EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.engineTypeId = 'mc303_synth';
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.onPlayableNotesChange = typeof options.onPlayableNotesChange === 'function' ? options.onPlayableNotesChange : null;
    this.externalTelemetry = Boolean(options.externalTelemetry);
    this.blockGroups = [];
    this.drumView = null; this.overviewView = null; this.lcdMount = null;
    this.voiceLedsApi = null; this.gatePill = null; this.compareBtn = null;
    this.compareBase = null; this.compareOther = null; this.comparePresetName = null;
    this.lastDrumMode = null;

    this.displayBus = options.displayBus || createDisplayStateBus({
      idleTitle: this.bridge?.getPresetName?.() || MC303_MANIFEST.defaultPresetName,
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: 'mc303_synth',
      ...(options.unitId ? { unitId: options.unitId } : {}),
      locale: options.locale,
      ...(options.brand ? { brand: options.brand } : {}),
      ...(options.onBrowserChange ? { onBrowserChange: options.onBrowserChange } : {}),
      initialTab: options.initialTab || 'tone',
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'mc303-panel',
      defaultPresetName: MC303_MANIFEST.defaultPresetName,
      defaultCategoryId: MC303_MANIFEST.defaultCategoryId,
      browseTabLabel: 'Presets / SysEx',
      browseTabLabelEs: 'Presets / SysEx',
      tabs: [
        { id: 'tone', label: 'Tone', labelEs: 'Tone' },
        { id: 'drum', label: 'Drum Kit', labelEs: 'Drum Kit' },
        { id: 'overview', label: 'Kit Overview', labelEs: 'Kit Overview' },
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
      locale: shell.locale, context: shell.context, cardIdPrefix: 'mc303-',
      ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}),
      onParamInput: (k, v) => this.displayBus?.showParam('MC303', k, String(v)),
    };
    this.blockGroups = [];
    const tonePane = shell.getPane('tone');
    for (const row of MC303_TONE_BLOCK_ROWS) {
      if (!tonePane) continue;
      const grid = document.createElement('div');
      grid.className = 'abd-kit-grid abd-kit-grid--blocks';
      grid.dataset.row = row.row;
      tonePane.appendChild(grid);
      this.blockGroups.push(mountKitBlockGroup(grid, shell.scope, this.bridge, row.sections, opts));
    }
    this.drumView = new Mc303DrumMapView(shell.getPane('drum'), this.bridge, {
      locale: shell.locale, context: shell.context,
      ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}),
      onParamInput: opts.onParamInput, onPadEdited: () => this.overviewView?.sync(),
    });
    this.overviewView = new Mc303DrumKitOverview(shell.getPane('overview'), this.bridge, {
      locale: shell.locale,
      onSelectNote: (n) => { this.drumView?.selectNote(n, true); this.shell.selectTab('drum'); },
      onResetPad: (n) => this.drumView?.resetPad(n),
      onResetKit: () => this.drumView?.resetKit(),
    });
  }

  _buildTelemetryStrip(hostEl, es) {
    this.gatePill = createKitStatusPill(null, { label: es ? 'VOZ' : 'VOICE', lit: false });
    this.voiceLedsApi = mountKitVoiceLeds(null, { count: 28 });
    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button'; this.compareBtn.className = 'abd-engine-btn';
    this.compareBtn.dataset.el = 'compare-btn'; this.compareBtn.setAttribute('aria-pressed', 'false');
    this.compareBtn.textContent = 'Compare';
    this.compareBtn.addEventListener('click', () => this._toggleCompare());
    if (this.externalTelemetry || !hostEl) return;

    const row = document.createElement('div'); row.className = 'abd-kit-row';
    const lcdEl = document.createElement('div'); lcdEl.className = 'abd-kit-shell-lcd'; lcdEl.dataset.el = 'engine-lcd';
    this.lcdMount = mountUniversalLcd(lcdEl, { variant: 'strip', inPlace: true, lines: 1, bus: this.displayBus });
    row.append(this.gatePill.pillEl, lcdEl, this.voiceLedsApi.el, this.compareBtn);
    hostEl.appendChild(row);
  }

  _getSnapshot() {
    const st = this.bridge?.getState?.() || {}, out = {};
    for (const sp of MC303_ALL_PARAM_SPECS) {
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
    if (presetName && presetName !== this.comparePresetName) {
      this.comparePresetName = presetName;
      this.compareBase = this._getSnapshot();
      this.compareOther = null;
      this.compareBtn?.setAttribute('aria-pressed', 'false');
    }
    const isDrum = (state['mode.drum'] ?? this.bridge?.getParam?.('mode.drum') ?? 0) >= 0.5;
    if (isDrum !== this.lastDrumMode) {
      this.lastDrumMode = isDrum;
      if (this.shell.getActiveTab?.() !== 'presets') this.shell.selectTab(isDrum ? 'drum' : 'tone');
      this.onPlayableNotesChange?.(isDrum ? (this.drumView?.getPopulatedNotes() ?? null) : null);
    }
    this.drumView?.sync(state);
    this.overviewView?.sync(state);
    for (const g of this.blockGroups) g.evaluateConditions(state);
  }

  _destroyChildren() {
    for (const g of this.blockGroups) g.destroy();
    this.blockGroups = [];
    this.drumView?.destroy(); this.drumView = null;
    this.overviewView?.destroy(); this.overviewView = null;
    this.lcdMount?.destroy(); this.lcdMount = null;
    this.voiceLedsApi?.destroy(); this.voiceLedsApi = null;
    this.gatePill = null; this.compareBtn = null;
  }

  handleMidiNote(note) { this.drumView?.handleMidiNote(note); }
  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createMc303EnginePanel(container, bridge, options = {}) {
  return new Mc303EnginePanel(container, bridge, options);
}

registerEngineDefinition({
  typeId: 'mc303_synth',
  createPanel: createMc303EnginePanel,
  factoryPresets: MC303_MANIFEST.factoryPresets,
  isAlgorithmic: true,
});
