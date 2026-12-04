/**
 * ABDShared — Components/SynthEngines/Mcs48/Mcs48EnginePanel.js
 * Panel UnitKit unificado para MCS-48 Micro-Synth (ABDMCX0X embebido + ABDMCS48SE standalone).
 * Strictly < 200 lines. 0 overrides (skin 'ms2000' estándar).
 */

import { UnitEngineShell, attachShellUniversalLcd, createDisplayStateBus, createKitStatusPill } from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { Mcs48VoiceView } from './mcs48VoiceView.js';
import { Mcs48MatrixView } from './mcs48MatrixView.js';

export class Mcs48EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.options = options;
    this.voiceView = null;
    this.matrixView = null;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init',
    });

    const showHeader = options.showHeaderBar !== false && !options.hideHeader;
    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'mcs48_synth',
      locale: options.locale,
      initialTab: 'mcs48',
      showHeaderBar: showHeader,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'mcs48-panel',
      defaultPresetName: 'Init',
      tabs: [{ id: 'mcs48', label: 'MCS-48 Synth', labelEs: 'Panel MCS-48' }],
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => {
        this.voiceView?.sync(state);
        this.matrixView?.sync(state);
        this.lcdApi?.syncFromState(state);
      },
      onParamVisual: (key, value) => this.voiceView?.setParamVisual(key, value),
      onModulation: (key, normDelta) => this.voiceView?.setModulation(key, normDelta),
      onDestroyChildren: () => {
        this.voiceView?.destroy(); this.voiceView = null;
        this.matrixView?.destroy(); this.matrixView = null;
        this.lcdApi?.destroy(); this.lcdApi = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'MCS-48' });
    const opts = { locale: shell.locale, context: shell.context, onParamInput: this.lcdApi.onParamInput };
    createKitStatusPill(shell.auxEl, { label: 'INTEL 8048 / 8049 · 8-BIT DAC', lit: true });

    const resetHandler = this.bridge?.resetCpu || this.bridge?.reset || this.bridge?.resetMachine;
    if (typeof resetHandler === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-xs btn-outline';
      btn.dataset.el = 'reset-cpu-btn';
      btn.textContent = 'RESET CPU';
      btn.addEventListener('click', () => resetHandler.call(this.bridge));
      shell.auxEl.appendChild(btn);
    }

    const pane = shell.getPane('mcs48');
    this.voiceView = new Mcs48VoiceView(pane, this.bridge, opts);
    this.matrixView = new Mcs48MatrixView(pane, this.bridge, opts);
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  randomizeMatrix() { this.matrixView?.randomizeMatrix(); }
  resetMatrix() { this.matrixView?.resetMatrix(); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createMcs48EnginePanel(container, bridge, options = {}) {
  return new Mcs48EnginePanel(container, bridge, options);
}

registerEnginePanel('mcs48_synth', createMcs48EnginePanel);
