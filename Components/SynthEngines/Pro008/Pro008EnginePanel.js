/**
 * ABDShared — Components/SynthEngines/Pro008/Pro008EnginePanel.js
 * Canonical UnitKit v2 panel for Behringer Pro-800 / Prophet-600 (pro800_synth):
 * 2x4 hardware faceplate + Compare A/B + Randomize + 8-Voice LEDs + Preset/SysEx browser.
 * Strictly < 180 lines. 0 #hex/rgb literals.
 */

import { UnitEngineShell, mountKitBlockGroup, mountKitVoiceLeds, registerUnitOverride } from '../../UnitKit/index.js';
import { registerEngineDefinition } from '../enginePanelRegistry.js';
import { PRO008_BLOCK_ROWS } from './pro008Blocks.js';
import { PRO008_FACTORY_PRESETS, PRO008_MANIFEST, PRO008_PARAM_SPECS } from './pro008ParamSpecs.js';
import { createPro008BrowserBridge } from './pro008SysexBankStore.js';

export { PRO008_MANIFEST };

registerUnitOverride('pro800_synth', { knobTicks: 11 });

export class Pro008EnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.bridge = options.useRawBridge ? bridge : createPro008BrowserBridge(bridge);
    this.engineTypeId = 'pro800_synth';
    this.locale = options.locale === 'en' ? 'en' : 'es';
    this.blockGroups = [];
    this.compareSnapshot = null;

    this.auxRoot = document.createElement('div');
    this.auxRoot.className = 'pro008-aux-actions';

    this.rndBtn = document.createElement('button');
    this.rndBtn.type = 'button';
    this.rndBtn.className = 'abd-engine-btn';
    this.rndBtn.dataset.el = 'rnd-patch-btn';

    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button';
    this.compareBtn.className = 'abd-engine-btn';
    this.compareBtn.dataset.el = 'compare-btn';

    const voiceLedsHost = document.createElement('div');
    voiceLedsHost.className = 'pro008-voice-leds';
    this.voiceLedsApi = mountKitVoiceLeds(voiceLedsHost, {
      count: 8, label: 'V',
      onToggleVoice: (idx) => {
        const mask = this.bridge.getParam?.('voiceMask') ?? 255;
        this.bridge.setParam('voiceMask', mask ^ (1 << idx));
      },
    });
    this._syncLabels();

    this.rndBtn.addEventListener('click', () => {
      for (const sp of PRO008_PARAM_SPECS) {
        if (sp.key === 'mainVolume' || sp.key === 'masterTune' || sp.key === 'arpMode') continue;
        if (sp.role === 'boolean') this.bridge.setParam(sp.key, Math.random() > 0.5 ? 1 : 0);
        else if (sp.role === 'choice' || sp.role === 'select') this.bridge.setParam(sp.key, Math.floor(Math.random() * (sp.max + 1)));
        else this.bridge.setParam(sp.key, Math.round(sp.min + Math.random() * (sp.max - sp.min)));
      }
      this.shell.syncFromBridge();
    });

    this.compareBtn.addEventListener('click', () => {
      const current = this.bridge.getState();
      if (!this.compareSnapshot) {
        this.compareSnapshot = current;
        this.bridge.loadFactoryPreset(0);
      } else {
        const restore = this.compareSnapshot;
        this.compareSnapshot = null;
        for (const [k, v] of Object.entries(restore)) this.bridge.setParam(k, v);
      }
      this._syncLabels();
      this.shell.syncFromBridge();
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      unitId: options.unitId || 'pro800_synth',
      engineTypeId: 'pro800_synth',
      rawBridge: this.rawBridge,
      locale: this.locale,
      showHeaderBar: options.showHeaderBar,
      showTabBar: options.showTabBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'pro008-panel',
      browseTabLabel: options.browseTabLabel || 'Presets / Banks',
      browseTabLabelEs: options.browseTabLabelEs || 'Presets / Bancos',
      brand: options.brand,
      defaultPresetName: PRO008_MANIFEST.defaultPresetName,
      defaultCategoryId: PRO008_MANIFEST.defaultCategoryId,
      onBrowserChange: options.onBrowserChange,
      onBuild: (s) => this._buildFaceplate(s, options),
      onSync: (st) => this.blockGroups.forEach((g) => g.evaluateConditions(st)),
      onDestroyChildren: () => this._destroyChildren(),
    });

    if (this.shell.auxEl) {
      if (!options.externalTelemetry) this.auxRoot.appendChild(voiceLedsHost);
      this.auxRoot.append(this.rndBtn, this.compareBtn);
      this.shell.auxEl.appendChild(this.auxRoot);
    }

    this.el = this.shell.el;
    this.unsub = this.bridge.onStateChange?.((st) => this.blockGroups.forEach((g) => g.evaluateConditions(st)));
    this.shell.syncFromBridge();
  }

  _syncLabels() {
    this.rndBtn.textContent = this.locale === 'es' ? 'Aleatorio' : 'Randomize';
    this.compareBtn.textContent = this.compareSnapshot
      ? (this.locale === 'es' ? 'Comparar (B)' : 'Compare (B)')
      : (this.locale === 'es' ? 'Comparar A/B' : 'Compare A/B');
  }

  _buildFaceplate(shell, options) {
    const pane = shell.getPane('synth');
    if (!pane) return;
    const faceplate = document.createElement('section');
    faceplate.className = 'pro008-faceplate';
    faceplate.innerHTML = `
      <header class="pro008-faceplate-header">
        <div class="pro008-faceplate-title-group">
          <span class="pro008-faceplate-badge">PRO-800</span>
          <span class="pro008-faceplate-sub">8-VOICE POLYPHONIC ANALOG SYNTHESIZER // CEM3320 VCF</span>
        </div>
        <span class="pro008-faceplate-flow">POLY-MOD &rarr; VCO A / B &rarr; 4-POLE VCF &rarr; VCA</span>
      </header>`;
    pane.appendChild(faceplate);

    this.blockGroups = [];
    for (const row of PRO008_BLOCK_ROWS) {
      const grid = document.createElement('div');
      grid.className = 'abd-kit-grid abd-kit-grid--blocks pro008-blocks-grid';
      grid.dataset.row = row.row;
      faceplate.appendChild(grid);
      const grp = mountKitBlockGroup(grid, shell.scope, this.bridge, row.sections, {
        unitId: options.unitId || 'pro800_synth',
        locale: this.locale,
        context: shell.context,
        onOpenDrawer: options.onOpenDrawer,
      });
      grp.evaluateConditions(this.bridge.getState());
      this.blockGroups.push(grp);
    }
  }

  _destroyChildren() {
    this.blockGroups.forEach((g) => g.destroy?.());
    this.blockGroups = [];
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(nextLoc) {
    this.locale = nextLoc === 'en' ? 'en' : 'es';
    this._syncLabels();
    this.shell.setLocale?.(this.locale);
  }
  refreshBrowser() { this.shell.refreshBrowser?.(); }
  destroy() {
    this.unsub?.();
    this._destroyChildren();
    this.voiceLedsApi?.destroy?.();
    this.shell.destroy();
  }
}

export function createPro008EnginePanel(container, bridge, options = {}) {
  return new Pro008EnginePanel(container, bridge, options);
}

registerEngineDefinition({
  typeId: 'pro800_synth',
  createPanel: createPro008EnginePanel,
  factoryPresets: PRO008_FACTORY_PRESETS,
  isAlgorithmic: true,
});
