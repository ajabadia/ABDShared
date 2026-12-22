/**
 * ABDShared — Components/SynthEngines/StructuredRompler/structuredRomplerPanel.js
 * Panel UnitKit unificado para StructuredRomplerEngine y Super JV-880 (structured_rompler, jv880_synth).
 * Strictly < 200 lines. 0 overrides (skin 'ms2000' estándar).
 */

import { UnitEngineShell, attachShellUniversalLcd, createDisplayStateBus, createKitStatusPill } from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEngineDefinition } from '../enginePanelRegistry.js';
import { ROMPLER_MANIFESTS } from './structuredRomplerBlocks.js';
import { triggerD50SyxDownload } from '../LinearArithmetic/la50SysexBankStore.js';
import { createJv880BrowserBridge } from './jv880SysexBankStore.js';
import { ROMPLER_I18N } from './romplerParamSpecs.js';
import { RomplerPartialsView } from './romplerPartialsView.js';
import { RomplerModView } from './romplerModView.js';
import { RomplerDrumView } from './romplerDrumView.js';

export class StructuredRomplerPanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.engineTypeId = options.engineTypeId || bridge?.getDescriptor?.()?.typeId || 'structured_rompler';
    this.bridge = this.engineTypeId === 'jv880_synth' ? createJv880BrowserBridge(bridge) : bridge;
    this.options = options;
    this.isDrumMode = false;
    this.partialsView = null;
    this.modView = null;
    this.drumView = null;
    this.lcdApi = null;
    const isJv = this.engineTypeId === 'jv880_synth', isU220 = this.engineTypeId === 'u220_synth', isD70 = this.engineTypeId === 'd70_synth';
    this.ownsDisplayBus = !options.displayBus;
    this.displayBus = options.displayBus || createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || (isD70 ? 'TVF Piano' : isU220 ? 'A.PIANO 1' : isJv ? 'A.Piano 1' : 'Init'),
    });

    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: this.engineTypeId,
      rawBridge: this.rawBridge,
      locale: options.locale,
      initialTab: 'partials',
      showHeaderBar: options.showHeaderBar,
      showTabBar: options.showTabBar,
      showPresetsTab: options.showPresetsTab,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--rompler',
      browseTabLabel: ROMPLER_I18N.en.tabBrowse,
      browseTabLabelEs: ROMPLER_I18N.es.tabBrowse,
      tabs: [
        { id: 'partials', label: ROMPLER_I18N.en.tabPartials, labelEs: ROMPLER_I18N.es.tabPartials },
        { id: 'mod', label: ROMPLER_I18N.en.tabMod, labelEs: ROMPLER_I18N.es.tabMod },
      ],
      onLoadedInit: (mode) => { this.shell.activeCategoryId = mode === 'drum_map' ? 8 : 0; },
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => this._syncContent(state),
      onParamVisual: (key, value) => this._onParamVisual(key, value),
      onModulation: (key, normDelta) => this._onModulation(key, normDelta),
      onDestroyChildren: () => this._destroyChildren(),
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const isJv = this.engineTypeId === 'jv880_synth', isU220 = this.engineTypeId === 'u220_synth', isD70 = this.engineTypeId === 'd70_synth';
    this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: isD70 ? 'D-70' : isU220 ? 'U-220' : isJv ? 'JV-880' : 'ROMPLER' });
    const opts = { locale: shell.locale, context: shell.context, engineTypeId: this.engineTypeId, onParamInput: this.lcdApi.onParamInput };

    if (shell.auxEl) {
      createKitStatusPill(shell.auxEl, {
        label: isD70 ? 'ROLAND D-70 // SUPER LA + DLM' : isU220 ? 'ROLAND U-220 // RS-PCM' : isJv ? 'SUPER JV-880 // 4-TONE' : 'ROMPLER // 4-PARTIAL',
        lit: true,
      });
    }

    if (isJv) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-xs btn-outline';
      btn.dataset.act = 'export-syx';
      btn.title = 'Export JV-880 .syx';
      btn.textContent = 'Export .syx';
      btn.addEventListener('click', () => {
        const bytes = this.bridge.exportCurrentSyxBytes?.();
        if (bytes?.length) {
          triggerD50SyxDownload(`${(this.bridge.getPresetName?.() || 'jv880_patch').replace(/[^a-z0-9_-]+/gi, '_')}.syx`, bytes);
        }
      });
      shell.auxEl.appendChild(btn);
    }

    const partialsPane = shell.getPane('partials');
    partialsPane.innerHTML = '<div data-subpane="chrom"></div><div data-subpane="drum" hidden></div>';
    this.partialsView = new RomplerPartialsView(partialsPane.querySelector('[data-subpane="chrom"]'), this.bridge, opts);
    if (!isJv) {
      this.drumView = new RomplerDrumView(partialsPane.querySelector('[data-subpane="drum"]'), this.bridge, opts);
    }
    this.modView = new RomplerModView(shell.getPane('mod'), this.bridge, opts);
  }

  applyContextualMode(isDrum) {
    this.isDrumMode = Boolean(isDrum);
    const t = ROMPLER_I18N[this.shell.locale] || ROMPLER_I18N.en;
    const labels = this.el.querySelectorAll('.abd-engine-tab-label');
    const offset = this.options.showPresetsTab === false ? 0 : 1;
    if (labels[offset]) labels[offset].textContent = this.isDrumMode ? t.tabDrumPads : t.tabPartials;
    if (labels[offset + 1]) labels[offset + 1].textContent = this.isDrumMode ? t.tabDrumMaster : t.tabMod;
    const chromEl = this.el.querySelector('[data-subpane="chrom"]');
    const drumEl = this.el.querySelector('[data-subpane="drum"]');
    if (chromEl) chromEl.hidden = this.isDrumMode;
    if (drumEl) drumEl.hidden = !this.isDrumMode;
    this.modView?.setDrumMode(this.isDrumMode);
  }

  _syncContent(state) {
    this.lcdApi?.syncFromState(state);
    const isDrum = this.engineTypeId !== 'jv880_synth'
      && ((Object.prototype.hasOwnProperty.call(state, 'mode.drum') ? state['mode.drum'] : this.bridge.getParam?.('mode.drum')) >= 0.5);
    this.applyContextualMode(isDrum);
    const meta = this.bridge.getPatchMeta?.();
    this.partialsView?.sync(state);
    this.modView?.sync(state);
    this.drumView?.sync(state);
    if (meta) {
      this.partialsView?.syncMeta(meta);
      this.drumView?.syncMeta(meta);
    }
  }

  _onParamVisual(key, value) {
    if (key === 'mode.drum') {
      this.applyContextualMode(this.engineTypeId !== 'jv880_synth' && value >= 0.5);
      this.shell.syncFromBridge();
      return;
    }
    this.partialsView?.setParamVisual(key, value);
    this.modView?.setParamVisual(key, value);
    this.drumView?.setParamVisual(key, value);
  }

  _onModulation(key, normDelta) {
    this.partialsView?.setModulation(key, normDelta);
    this.modView?.setModulation(key, normDelta);
    this.drumView?.setModulation(key, normDelta);
  }

  _destroyChildren() {
    this.partialsView?.destroy(); this.partialsView = null;
    this.modView?.destroy(); this.modView = null;
    this.drumView?.destroy(); this.drumView = null;
    this.lcdApi?.destroy(); this.lcdApi = null;
  }

  selectTab(indexOrId, moveFocus = false) { this.shell.selectTab(indexOrId, moveFocus); }
  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    if (this.ownsDisplayBus) this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createStructuredRomplerPanel(container, bridge, options = {}) {
  return new StructuredRomplerPanel(container, bridge, options);
}

export function createJv880EnginePanel(container, bridge, options = {}) {
  return new StructuredRomplerPanel(container, bridge, { ...options, engineTypeId: 'jv880_synth' });
}

export function createU220EnginePanel(container, bridge, options = {}) {
  return new StructuredRomplerPanel(container, bridge, { ...options, engineTypeId: 'u220_synth' });
}

export function createD70EnginePanel(container, bridge, options = {}) {
  return new StructuredRomplerPanel(container, bridge, { ...options, engineTypeId: 'd70_synth' });
}

registerEngineMetadata('u220_synth', {
  typeId: 'u220_synth', displayName: 'ABDRU220 (Roland U-220 / U-110 / CM-32P)', shortBadge: 'U220', defaultThemeFamily: 'u220',
  category: 'rompler', accentToken: 'var(--color-accent)', defaultImage: '/assets/models/roland-u220.webp',
  description: 'Módulo RS-PCM Roland U-220 / U-110 / CM-32P: 506 tonos, 410 ondas PCM reales + tarjetas SN-U110 y kit de batería.',
});
registerEngineDefinition({ typeId: 'structured_rompler', createPanel: createStructuredRomplerPanel, factoryPresets: ROMPLER_MANIFESTS.structured_rompler.factoryPresets });
registerEngineDefinition({ typeId: 'jv880_synth', createPanel: createJv880EnginePanel, factoryPresets: ROMPLER_MANIFESTS.jv880_synth.factoryPresets });
registerEngineDefinition({ typeId: 'u220_synth', createPanel: createU220EnginePanel, factoryPresets: ROMPLER_MANIFESTS.u220_synth.factoryPresets });
registerEngineDefinition({ typeId: 'd70_synth', createPanel: createD70EnginePanel, factoryPresets: ROMPLER_MANIFESTS.d70_synth.factoryPresets });
