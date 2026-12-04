/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50EnginePanel.js
 * Panel unificado UnitKit del motor Roland D-50 / LA-50 y CM-32L / MT-32 (la50_synth, cm32_synth).
 * Strict line limit: < 200 lines. 0 overrides (skin 'ms2000' estándar).
 */

import {
  UnitEngineShell, attachShellUniversalLcd, createDisplayStateBus, createKitCard, createKitStatusPill,
  mountKitKnob, mountKitSegmented, mountKitSelect, mountKitToggle,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { LA50_I18N, LA50_KEY_MODES, LA50_PARAM_SPECS, LA50_PROFILES, LA50_TONES } from './la50ParamSpecs.js';
import { CM32_TONES } from './cm32SysexCodec.js';
import { createLa50BrowserBridge, triggerD50SyxDownload } from './la50SysexBankStore.js';
import { La50ToneView } from './La50ToneView.js';
import { La50EffectsView } from './La50EffectsView.js';

const ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 10h6M5 14h4M15 9l4 6M19 9l-4 6"/></svg>';

registerEngineMetadata('la50_synth', {
  typeId: 'la50_synth', displayName: 'Roland D-50 / LA-50 Synth', shortBadge: 'LA50',
  category: 'synth', accentToken: 'var(--color-accent)', iconSvg: ICON_SVG,
  defaultImage: '/assets/models/roland-d50.webp',
  description: 'Sintetizador Linear Arithmetic (D-50/MT-32): ataque PCM + sustain VA, 4 parciales, filtro TVF, EQ y reverb LA.',
});
registerEngineMetadata('cm32_synth', {
  typeId: 'cm32_synth', displayName: 'Roland CM-32L / MT-32 LA Synth', shortBadge: 'CM32',
  category: 'synth', accentToken: 'var(--color-accent)', iconSvg: ICON_SVG,
  defaultImage: '/assets/models/roland-cm32.webp',
  description: 'Módulo Roland CM-32L / MT-32 v1.02 (LA32): 128 timbres GM/SoundFX + bancos DT1 Model 0x16 (.syx/.mid).',
});

const PATCH_KNOB_KEYS = ['totalVolume', 'upperBalance', 'splitPoint', 'portaTime', 'bendRange', 'reverbBalance'];

export class La50EnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.engineTypeId = options.engineTypeId || 'la50_synth';
    this.bridge = createLa50BrowserBridge(bridge, this.engineTypeId);
    this.activeTone = 'u';
    this.toneView = null;
    this.fxView = null;
    this.toneSelEl = null;
    this.patchStripEl = null;
    this.lcdApi = null;

    const isCm32 = this.engineTypeId === 'cm32_synth';
    const defName = isCm32 ? 'AcouPiano1' : 'Fantasia';
    this.displayBus = createDisplayStateBus({ idleTitle: bridge?.getPresetName?.() || defName });
    const tabMap = ['presets', 'synth', 'fx'];
    const initTab = tabMap.includes(options.initialTab) ? options.initialTab
      : Number.isInteger(options.initialTab) ? (tabMap[options.initialTab] || 'synth') : 'synth';
    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: this.engineTypeId,
      rawBridge: this.rawBridge,
      locale: options.locale,
      initialTab: initTab,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: `abd-engine-panel--la50 la50-panel is-${this.engineTypeId}`,
      defaultPresetName: defName,
      browseTabLabel: LA50_I18N.en.tabPresets,
      browseTabLabelEs: LA50_I18N.es.tabPresets,
      tabs: [
        { id: 'synth', label: LA50_I18N.en.tabSynth, labelEs: LA50_I18N.es.tabSynth },
        { id: 'fx', label: LA50_I18N.en.tabFx, labelEs: LA50_I18N.es.tabFx },
      ],
      onBuild: (shell) => this._buildContent(shell),
      onTabChange: (tabId) => this._syncChromeVisibility(tabId === 'presets' || tabId === 0),
      onSync: (state) => {
        this.toneView?.sync(state);
        this.fxView?.sync(state);
        this.lcdApi?.syncFromState(state);
      },
      onDestroyChildren: () => {
        this.toneView?.destroy?.(); this.toneView = null;
        this.fxView?.destroy?.(); this.fxView = null;
        this.lcdApi?.destroy(); this.lcdApi = null;
        this.toneSelEl = null;
        this.patchStripEl = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const isCm32 = this.engineTypeId === 'cm32_synth';
    const txt = LA50_I18N[shell.locale] || LA50_I18N.en;
    this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: isCm32 ? 'CM-32L' : 'LA-50' });
    const opts = { locale: shell.locale, context: shell.context, onParamInput: this.lcdApi.onParamInput };
    const tones = isCm32 ? CM32_TONES : LA50_TONES;

    createKitStatusPill(shell.auxEl, { label: isCm32 ? 'CM-32L // LA32' : 'D-50 // LA-32', lit: true });

    const toneSeg = mountKitSegmented(shell.auxEl, null, null, {
      key: '', label: txt.activeTone, choices: tones.map((t) => t.label),
      default: Math.max(0, tones.findIndex((t) => t.value === this.activeTone)),
    }, { ...opts, onParamInput: (_k, i) => this.setActiveTone(tones[Number(i)]?.value || 'u') });
    toneSeg.cell.dataset.el = 'tone-sel';
    shell.scope.register('', toneSeg.control);
    this.toneSelEl = toneSeg.cell;

    const btnBanks = document.createElement('button');
    btnBanks.type = 'button';
    btnBanks.className = 'btn btn-xs btn-outline';
    btnBanks.dataset.act = 'open-banks';
    btnBanks.textContent = txt.btnBanks;
    btnBanks.addEventListener('click', () => this.switchTab(0));

    const btnExport = document.createElement('button');
    btnExport.type = 'button';
    btnExport.className = 'btn btn-xs btn-outline';
    btnExport.dataset.act = 'export-syx';
    btnExport.textContent = '.syx';
    btnExport.addEventListener('click', () => triggerD50SyxDownload(this.bridge, this.engineTypeId));
    shell.auxEl.append(btnBanks, btnExport);

    const stripCard = createKitCard(shell.stripEl, {
      id: 'la50-patch-strip',
      bodyClassName: 'abd-kit-row abd-kit-row--between',
    });
    stripCard.cardEl.dataset.el = 'patch-strip';
    this.patchStripEl = stripCard.cardEl;

    const metaRow = document.createElement('div');
    metaRow.className = 'abd-kit-row';
    const knobsRow = document.createElement('div');
    knobsRow.className = 'abd-kit-row';
    stripCard.bodyEl.append(metaRow, knobsRow);

    const profSel = mountKitSegmented(metaRow, shell.scope, this.bridge, {
      key: 'modelProfile', label: txt.profile, choices: LA50_PROFILES, default: isCm32 ? 1 : 0,
    }, opts);
    profSel.cell.dataset.el = 'profile-sel';

    const kmSel = mountKitSelect(metaRow, shell.scope, this.bridge, {
      key: 'keyMode', label: txt.keyMode, choices: LA50_KEY_MODES, default: 0,
    }, opts);
    kmSel.cell.dataset.el = 'keymode-sel';

    const porta = mountKitToggle(metaRow, shell.scope, this.bridge, {
      key: 'portaSwitch', label: txt.portaOn, default: 0,
    }, opts);
    porta.cell.dataset.el = 'porta-sw';

    for (const k of PATCH_KNOB_KEYS) {
      mountKitKnob(knobsRow, shell.scope, this.bridge, {
        ...LA50_PARAM_SPECS[k], key: k,
      }, { ...opts, size: 'xs' });
    }

    this.toneView = new La50ToneView(shell.getPane('synth'), this.bridge, {
      ...opts, engineTypeId: this.engineTypeId,
    });
    this.toneView.setTone(this.activeTone);
    this.fxView = new La50EffectsView(shell.getPane('fx'), this.bridge, {
      ...opts, engineTypeId: this.engineTypeId,
    });
    const curTab = shell.activeTab ?? shell.activeTabId;
    this._syncChromeVisibility(curTab === 'presets' || curTab === 0);
  }

  _syncChromeVisibility(isPresets) {
    const hide = Boolean(isPresets);
    if (this.toneSelEl) this.toneSelEl.hidden = hide;
    if (this.patchStripEl) this.patchStripEl.hidden = hide;
  }

  setActiveTone(tp) {
    this.activeTone = tp === 'l' ? 'l' : 'u';
    this.toneView?.setTone(this.activeTone);
  }

  switchTab(idx) {
    const id = Number.isInteger(idx) ? (['presets', 'synth', 'fx'][idx] || 'synth') : idx;
    this.shell.selectTab(id, false);
    this._syncChromeVisibility(id === 'presets');
  }
  syncHeader() { this.shell.syncHeader?.(); }
  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.displayBus?.destroy(); this.displayBus = null; this.shell.destroy(); }
}

export function createLa50EnginePanel(container, bridge, options = {}) {
  return new La50EnginePanel(container, bridge, options);
}

registerEnginePanel('la50_synth', (c, b, o = {}) => new La50EnginePanel(c, b, { ...o, engineTypeId: 'la50_synth' }));
registerEnginePanel('cm32_synth', (c, b, o = {}) => new La50EnginePanel(c, b, { ...o, engineTypeId: 'cm32_synth' }));
