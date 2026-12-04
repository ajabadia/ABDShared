/**
 * ABDShared — Components/SynthEngines/TrDrums/TrDrumsEnginePanel.js
 * Unified UnitKit panel for TR-808, TR-909 and TR-Digital (707/727/505/626).
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + visible numeric values).
 */

import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitStatusPill,
  mountKitBlockGroup,
} from '../../UnitKit/index.js';
import { getEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { TR808_SPECS, TR909_SPECS, getTrDigitalSpecs } from './trDrumsParamSpecs.js';
import { resolveTrDigitalP4Cover } from './trDrumsP4Covers.js';

export const TR_DIGITAL_KIT_COVERS = Object.freeze([
  '/assets/models/roland-tr707.webp',
  '/assets/models/roland-tr727.webp',
  '/assets/models/roland-tr505.webp',
  '/assets/models/roland-tr626.webp',
]);

export function resolveTrDigitalKitModel(presetName = '', machineModel = 0) {
  const n = presetName || '';
  if (n.includes('727')) return 1;
  if (n.includes('505')) return 2;
  if (n.includes('626')) return 3;
  if (n.includes('SP-12') || n.includes('SP12')) return 4;
  if (n.includes('DMX') && n.includes('Punch')) return 5;
  if (n.includes('RZ-1') || n.includes('RZ1')) return 6;
  if (n.includes('DX') && n.includes('Oberheim')) return 7;
  if (n.includes('DR-550')) return 8;
  if (n.includes('DR-660')) return 9;
  if (n.includes('DMX')) return 5;
  return Number.isFinite(machineModel) ? machineModel : 0;
}

function groupSpecsIntoSections(specs) {
  const byId = new Map();
  for (const p of specs) {
    if (!byId.has(p.section)) {
      byId.set(p.section, { id: p.section, title: p.section.toUpperCase(), basic: [] });
    }
    byId.get(p.section).basic.push(p);
  }
  return [...byId.values()];
}

export class TrDrumsEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.currentModel = -1;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init Kit',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--trdrums trdrums-panel',
      defaultPresetName: 'Init Kit',
      defaultCategoryId: 0,
      tabs: [{ id: 'drums', label: 'Pads & Mix', labelEs: 'Pads & Mezcla' }],
      onBuild: (shell) => {
        const { specs, badge } = this.resolveSpecs();
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: badge });
        createKitStatusPill(shell.auxEl, { label: badge, lit: true });
        mountKitBlockGroup(shell.getPane('drums'), shell.scope, this.bridge, groupSpecsIntoSections(specs), {
          locale: shell.locale,
          context: shell.context,
          onParamInput: this.lcdApi.onParamInput,
        });
      },
      onSync: (state, shell) => {
        this.lcdApi?.syncFromState(state);
        const desc = this.bridge.getDescriptor?.() || {};
        if (desc.typeId !== 'tr_digital_synth') return;
        const curName = this.bridge.getPresetName?.() || 'Init Kit';
        const model = resolveTrDigitalKitModel(curName, state.machineModel);
        if (model !== this.currentModel && this.currentModel !== -1) {
          this.currentModel = model;
          shell.renderShell();
          shell.scope.sync(state, this.bridge);
        }
        shell.headerBar?.sync({
          presetName: curName,
          sourceLabel: shell.sourceLabel,
          subBank: shell.activeSubBank,
          categoryId: 0,
          playMode: 'drum_map',
          coverUrl: this.resolveDigitalCover(model),
          browserOpen: shell.activeTabIndex === 0,
        });
      },
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  resolveSpecs() {
    const desc = this.bridge.getDescriptor?.() || {};
    const tid = desc.typeId || 'tr808_synth';
    if (tid === 'tr808_synth') return { tid, specs: TR808_SPECS, badge: 'ANALOG 808' };
    if (tid === 'tr909_synth') return { tid, specs: TR909_SPECS, badge: 'HYBRID 909' };
    const st = this.bridge.getState?.() || {};
    const pName = this.bridge.getPresetName?.() || '';
    const m = resolveTrDigitalKitModel(pName, st.machineModel);
    this.currentModel = m;
    const badges = ['DIGITAL 707', 'LATIN 727', 'COMPACT 505', 'TUNED 626', 'P4 SP-12', 'P4 DMX', 'P4 RZ-1', 'OBERHEIM DX', 'BOSS DR-550MKII', 'BOSS DR-660'];
    const badge = badges[m] || badges[0];
    return { tid, specs: getTrDigitalSpecs(m), badge };
  }

  resolveDigitalCover(model) {
    const bridgeUrl = this.bridge.getCoverUrl?.() || '';
    const engineDefault = getEngineMetadata('tr_digital_synth')?.defaultImage || '';
    if (bridgeUrl && bridgeUrl !== engineDefault && !TR_DIGITAL_KIT_COVERS.includes(bridgeUrl)) return bridgeUrl;
    return resolveTrDigitalP4Cover('', model) || TR_DIGITAL_KIT_COVERS[model] || TR_DIGITAL_KIT_COVERS[0];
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

export function createTrDrumsEnginePanel(container, bridge, options = {}) {
  return new TrDrumsEnginePanel(container, bridge, options);
}

registerEnginePanel('tr808_synth', createTrDrumsEnginePanel);
registerEnginePanel('tr909_synth', createTrDrumsEnginePanel);
registerEnginePanel('tr_digital_synth', createTrDrumsEnginePanel);
