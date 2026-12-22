/**
 * ABDShared — Components/SynthEngines/RolandS7xx/RolandS7xxEnginePanel.js
 * Unified UnitKit panel for Roland S-7xx / S-5xx Digital Samplers.
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + theme-safe .abd-kit-lcd).
 */

import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitLcdStrip,
  createKitStatusPill,
  formatKitValue,
  mountKitBlockGroup,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEngineDefinition } from '../enginePanelRegistry.js';
import { ROLAND_S7XX_BLOCK_SECTIONS, ROLAND_S7XX_MANIFEST } from './rolandS7xxBlocks.js';

registerEngineMetadata('roland_s7xx_synth', {
  typeId: 'roland_s7xx_synth',
  displayName: 'Roland S-7xx / S-5xx Sampler',
  shortBadge: 'S7XX',
  category: 'sampler',
  accentToken: 'var(--color-cat-1, var(--color-accent))',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 9h12M6 14h6M16 14h2"/></svg>',
  defaultImage: '/assets/models/roland-s7xx.webp',
  description: 'Sampler Roland S-7xx/S-5xx: Filtros ZDF TVF resonantes, envolventes 4-tiempos/4-niveles TVA y LFO.',
});

const S7XX_SECTIONS = ROLAND_S7XX_BLOCK_SECTIONS;

export class RolandS7xxEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcd = null;
    this.lcdApi = null;
    this.ownsDisplayBus = !options.displayBus;
    this.displayBus = options.displayBus || createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init S7xx Patch',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'roland_s7xx_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      showTabBar: options.showTabBar,
      showPresetsTab: options.showPresetsTab,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--rolands7xx rolands7xx-panel',
      defaultPresetName: 'Init S7xx Patch',
      tabs: [{ id: 's7xx', label: 'S-7xx Panel', labelEs: 'Panel S-7xx' }],
      onBuild: (shell) => {
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'S-7XX' });
        createKitStatusPill(shell.auxEl, { label: 'ROLAND S-7xx / S-5xx SAMPLER', lit: true });
        this.lcd = createKitLcdStrip(shell.stripEl, {
          lines: ['PATCH: INIT S7XX // 32 VOICES', 'TVF: 24dB LPF · TVA 4-STAGE ENV'],
        });
        mountKitBlockGroup(shell.getPane('s7xx'), shell.scope, this.bridge, S7XX_SECTIONS, {
          locale: shell.locale,
          context: shell.context,
          size: 'sm',
          onParamInput: (k, wire, spec) => {
            this.updateLcdStatus(spec.label, formatKitValue(spec, wire, shell.locale));
            this.lcdApi?.onParamInput(k, wire, spec);
          },
        });
      },
      onSync: (state) => {
        const pName = this.bridge.getPresetName?.() || 'Init S7xx Patch';
        this.lcd?.setLine(0, `PATCH: ${pName.toUpperCase()} // 32 VOICES`);
        this.lcdApi?.syncFromState(state);
      },
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
        if (this.ownsDisplayBus) this.displayBus?.destroy?.();
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  updateLcdStatus(label, valStr) {
    if (label) this.lcd?.setLine(1, `${label.toUpperCase()}: ${valStr}`);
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

export function createRolandS7xxEnginePanel(container, bridge, options = {}) {
  return new RolandS7xxEnginePanel(container, bridge, options);
}

registerEngineDefinition({ typeId: 'roland_s7xx_synth', createPanel: createRolandS7xxEnginePanel, factoryPresets: ROLAND_S7XX_MANIFEST.factoryPresets });
