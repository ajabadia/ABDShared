/**
 * ABDShared — Components/SynthEngines/Juno601/Juno601EnginePanel.js
 * Unified UnitKit v2 + UnitEngineShell panel for JUNiO-601 (juno601_synth).
 * Reuses shared Re201Faceplate for Tape Echo & Spring Reverb.
 * Strictly < 150 lines. 0 #hex/rgb literals. Zero emojis.
 */

import './juno601-panel.css';
import {
  UnitBindingScope,
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitStatusPill,
  mountKitHardwareSwitch,
  safeSetBridgeParam,
} from '../../UnitKit/index.js';
import { createRe201Faceplate } from '../../FxFaceplates/faceplates/Re201Faceplate.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { JUNO601_MANIFEST } from './juno601Blocks.js';
import { Juno601SynthView } from './juno601SynthView.js';
import { createJuno601Re201Bridge, toRe201Key } from './juno601Re201Bridge.js';

export { JUNO601_MANIFEST };

export class Juno601EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.options = options;
    this.synthView = null;
    this.re201Faceplate = null;
    this.fxScope = new UnitBindingScope();
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || JUNO601_MANIFEST.defaultPresetName,
    });

    const showHeader = options.showHeaderBar !== false && !options.hideHeader;
    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: JUNO601_MANIFEST.engineTypeId,
      locale: options.locale,
      initialTab: options.initialTab || 'synth',
      showHeaderBar: showHeader,
      ...(options.unitId ? { unitId: options.unitId } : {}),
      ...(options.context ? { context: options.context } : {}),
      ...(options.skin ? { skin: options.skin } : {}),
      ...(options.expandMode ? { expandMode: options.expandMode } : {}),
      panelClass: 'abd-engine-panel--juno601 juno601-panel',
      defaultPresetName: JUNO601_MANIFEST.defaultPresetName,
      defaultCategoryId: JUNO601_MANIFEST.defaultCategoryId,
      tabs: [
        { id: 'synth', label: 'Juno Panel', labelEs: 'Panel Juno' },
        { id: 'fx', label: 'RE-201 Echo', labelEs: 'Eco RE-201' },
      ],
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => {
        this.synthView?.sync(state);
        this.re201Faceplate?.syncFromBridge?.();
        if (state?.delayEnabled !== undefined) this.fxScope.setParamVisual('delayEnabled', state.delayEnabled);
        if (state?.delayEchoCancel !== undefined) this.fxScope.setParamVisual('delayEchoCancel', state.delayEchoCancel);
        this.lcdApi?.syncFromState?.(state);
      },
      onParamVisual: (key, value) => {
        this.synthView?.setParamVisual(key, value);
        const reKey = toRe201Key(key);
        if (reKey) this.re201Faceplate?.setParamVisual?.(reKey, value);
        if (key === 'delayEnabled' || key === 'delayEchoCancel') this.fxScope.setParamVisual(key, value);
      },
      onModulation: (key, normDelta) => this.synthView?.setModulation(key, normDelta),
      onDestroyChildren: () => {
        this.synthView?.destroy();
        this.synthView = null;
        this.re201Faceplate?.destroy?.();
        this.re201Faceplate = null;
        this.fxScope.destroy();
        this.lcdApi?.destroy();
        this.lcdApi = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const opts = {
      locale: shell.locale,
      context: shell.context,
      displayBus: this.displayBus,
      onOpenDrawer: this.options.onOpenDrawer,
    };
    this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'JUNO' });
    createKitStatusPill(shell.auxEl, { label: 'DCO · BBD CHORUS · RE-201', lit: true });

    this.synthView = new Juno601SynthView(shell.getPane('synth'), this.bridge, opts);
    this._buildFxPane(shell.getPane('fx'), opts);
  }

  _buildFxPane(pane, opts) {
    const bar = document.createElement('div');
    bar.className = 'juno601-fx-powerbar';
    const powerWrap = document.createElement('div');
    const cancelWrap = document.createElement('div');
    const fxHost = document.createElement('div');
    fxHost.className = 'juno601-re201-host';
    bar.append(powerWrap, cancelWrap);
    pane.append(bar, fxHost);

    const onPowerInput = (k, v) => safeSetBridgeParam(this.bridge, k, v, { origin: 'ui_click' });
    mountKitHardwareSwitch(powerWrap, this.fxScope, this.bridge, {
      key: 'delayEnabled', label: 'ECHO POWER', labelEs: 'ECO ON', defaultValue: 0, kind: 'led-button',
    }, { ...opts, onParamInput: onPowerInput });
    mountKitHardwareSwitch(cancelWrap, this.fxScope, this.bridge, {
      key: 'delayEchoCancel', label: 'ECHO CANCEL', labelEs: 'SIN ECO', defaultValue: 0, kind: 'led-button',
    }, { ...opts, onParamInput: onPowerInput });

    this.re201Faceplate = createRe201Faceplate(fxHost, createJuno601Re201Bridge(this.bridge), {
      locale: opts.locale,
      context: opts.context,
      showHeader: false,
    });
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) {
    this.synthView?.setParamVisual(key, value);
    const reKey = toRe201Key(key);
    if (reKey) this.re201Faceplate?.setParamVisual?.(reKey, value);
  }
  setModulation(key, normDelta) { this.synthView?.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createJuno601EnginePanel(container, bridge, options = {}) {
  return new Juno601EnginePanel(container, bridge, options);
}

registerEnginePanel('juno601_synth', createJuno601EnginePanel);
