/**
 * ABDShared — Components/SynthEngines/Sys1m/Sys1mEnginePanel.js
 * Canonical UnitKit v2/v3 Dual-Host panel for Roland SYSTEM-1m (sys1m_synth).
 * Strictly < 175 lines. 0 #hex/rgb literals.
 */

import { UnitEngineShell, mountKitBlockGroup, mountKitVoiceLeds } from '../../UnitKit/index.js';
import { registerEngineDefinition } from '../enginePanelRegistry.js';
import { SYS1M_BLOCK_ROWS } from './sys1mBlocks.js';
import { SYS1M_FACTORY_PRESETS, SYS1M_MANIFEST, SYS1M_PARAM_SPECS } from './sys1mParamSpecs.js';
import { createSys1mBrowserBridge } from './sys1mPrmBankStore.js';

export { SYS1M_MANIFEST };

export class Sys1mEnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.bridge = options.useRawBridge ? bridge : createSys1mBrowserBridge(bridge);
    this.engineTypeId = 'sys1m_synth';
    this.locale = options.locale === 'en' ? 'en' : 'es';
    this.blockGroups = [];
    this.compareSnapshot = null;

    this.auxRoot = document.createElement('div');
    this.auxRoot.className = 'sys1m-aux-actions';

    this.rndBtn = document.createElement('button');
    this.rndBtn.type = 'button';
    this.rndBtn.className = 'abd-engine-btn';
    this.rndBtn.dataset.el = 'rnd-patch-btn';

    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button';
    this.compareBtn.className = 'abd-engine-btn';
    this.compareBtn.dataset.el = 'compare-btn';

    const voiceLedsHost = document.createElement('div');
    voiceLedsHost.className = 'sys1m-voice-leds';
    this.voiceLedsApi = mountKitVoiceLeds(voiceLedsHost, { count: 4, label: 'V' });
    this._syncLabels();

    this.rndBtn.addEventListener('click', () => {
      for (const sp of SYS1M_PARAM_SPECS) {
        if (sp.id === 'master_volume' || sp.id === 'master_pan' || sp.id === 'transpose_st') continue;
        if (sp.type === 'boolean') this.bridge.setParam(sp.id, Math.random() > 0.5 ? 1 : 0);
        else if (sp.type === 'choice' || sp.type === 'integer') {
          this.bridge.setParam(sp.id, Math.round(sp.min + Math.random() * (sp.max - sp.min)));
        } else {
          this.bridge.setParam(sp.id, Number((sp.min + Math.random() * (sp.max - sp.min)).toFixed(3)));
        }
      }
      this.shell.syncFromBridge();
    });

    this.compareBtn.addEventListener('click', () => {
      const current = this.bridge.getState();
      if (!this.compareSnapshot) {
        this.compareSnapshot = current;
        this.bridge.loadFactoryPreset?.(0);
      } else {
        const restore = this.compareSnapshot;
        this.compareSnapshot = null;
        for (const [k, v] of Object.entries(restore)) this.bridge.setParam(k, v);
      }
      this._syncLabels();
      this.shell.syncFromBridge();
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      unitId: options.unitId || 'sys1m_synth',
      engineTypeId: 'sys1m_synth',
      rawBridge: this.rawBridge,
      locale: this.locale,
      showHeaderBar: options.showHeaderBar,
      showTabBar: options.showTabBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'sys1m-panel',
      browseTabLabel: options.browseTabLabel || 'Presets / Banks',
      browseTabLabelEs: options.browseTabLabelEs || 'Presets / Bancos',
      brand: options.brand,
      defaultPresetName: SYS1M_MANIFEST.defaultPresetName,
      defaultCategoryId: SYS1M_MANIFEST.defaultCategoryId,
      onBrowserChange: options.onBrowserChange,
      onBuild: (s) => this._buildFaceplate(s, options),
      onSync: (st) => {
        for (const g of this.blockGroups) g.evaluateConditions(st);
        const mask = st?.gate ? 15 : 0;
        this.voiceLedsApi?.setMask?.(mask);
      },
      onLocaleChange: (loc) => {
        this.locale = loc === 'en' ? 'en' : 'es';
        this._syncLabels();
        for (const g of this.blockGroups) g.setLocale?.(this.locale);
      },
    });
    if (this.shell.auxEl) {
      this.auxRoot.append(this.rndBtn, this.compareBtn, voiceLedsHost);
      this.shell.auxEl.appendChild(this.auxRoot);
    }
    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _syncLabels() {
    const en = this.locale === 'en';
    this.rndBtn.textContent = en ? 'Random' : 'Aleatorio';
    this.compareBtn.textContent = this.compareSnapshot ? (en ? 'Orig A/B' : 'Orig A/B') : 'A/B';
  }

  _buildFaceplate(shell, options) {
    const pane = shell.getPane('synth');
    if (!pane) return;
    const faceplate = document.createElement('section');
    faceplate.className = 'sys1m-faceplate';
    for (const row of SYS1M_BLOCK_ROWS) {
      const grid = document.createElement('div');
      grid.className = 'abd-kit-grid abd-kit-grid--blocks sys1m-blocks-grid';
      grid.dataset.row = row.row;
      faceplate.appendChild(grid);
      const grp = mountKitBlockGroup(grid, shell.scope, this.bridge, row.sections, {
        unitId: options.unitId || 'sys1m_synth',
        locale: this.locale,
        onOpenDrawer: options.onOpenDrawer,
      });
      grp.evaluateConditions(this.bridge.getState?.() || {});
      this.blockGroups.push(grp);
    }
    pane.appendChild(faceplate);
  }

  setLocale(loc) { this.shell.setLocale(loc); }
  syncFromBridge() { this.shell.syncFromBridge(); }
  destroy() { this.shell.destroy(); this.blockGroups = []; }
}

export function createSys1mEnginePanel(container, bridge, options = {}) {
  return new Sys1mEnginePanel(container, bridge, options);
}

registerEngineDefinition({
  typeId: 'sys1m_synth',
  createPanel: createSys1mEnginePanel,
  factoryPresets: SYS1M_FACTORY_PRESETS,
  isAlgorithmic: true,
});
