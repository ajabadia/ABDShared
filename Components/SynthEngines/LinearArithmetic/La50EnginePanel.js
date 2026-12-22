/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50EnginePanel.js
 * Panel unificado UnitKit PG-1000 del motor Roland D-50 / LA-50 y CM-32L / MT-32 (la50_synth, cm32_synth).
 * Strict line limit: < 200 lines.
 */

import {
  UnitEngineShell, attachShellUniversalLcd, createDisplayStateBus, createKitCard, createKitStatusPill,
  mountKitSegmented, mountKitToggle, mountKitVoiceLeds, registerUnitOverride,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEngineDefinition } from '../enginePanelRegistry.js';
import { LA50_MANIFESTS } from './la50Blocks.js';
import { LA50_I18N, LA50_PROFILES, LA50_TONES } from './la50ParamSpecs.js';
import { LA50_KEY_MODE_CHOICES } from './la50Pg1000Specs.js';
import { CM32_TONES } from './cm32SysexCodec.js';
import { createLa50BrowserBridge, triggerD50SyxDownload } from './la50SysexBankStore.js';
import { La50BlockToneView } from './La50BlockToneView.js';
import { La50VectorView } from './La50VectorView.js';
import { mountLa50HeaderControls } from './la50HeaderControls.js';

const LA50_PG1000_OVERRIDE = {
  skin: 'pg1000',
  instanceLayout: 'switcher',
  controlMap: { continuous: 'fader', choice: 'segmented', discrete: 'segmented', select: 'segmented' },
  expandedControlMap: { continuous: 'fader', choice: 'segmented', discrete: 'segmented', select: 'segmented' },
  knobSizes: { xs: 26, sm: 30, md: 38, lg: 46 },
  faderSizes: { sm: 54, md: 64, lg: 86 },
};
registerUnitOverride('la50_synth', LA50_PG1000_OVERRIDE);
registerUnitOverride('cm32_synth', LA50_PG1000_OVERRIDE);
registerUnitOverride('d110_synth', LA50_PG1000_OVERRIDE);

const ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 10h6M5 14h4M15 9l4 6M19 9l-4 6"/></svg>';

registerEngineMetadata('la50_synth', {
  typeId: 'la50_synth', displayName: 'ABDRD50 (Roland D-50)', shortBadge: 'D50', defaultThemeFamily: 'd50',
  category: 'synth', accentToken: 'var(--color-accent)', iconSvg: ICON_SVG,
  defaultImage: '/assets/models/roland-d50.webp',
  description: 'Sintetizador Linear Arithmetic (D-50/MT-32): ataque PCM + sustain VA, 4 parciales, filtro TVF, EQ y reverb LA.',
});
registerEngineMetadata('cm32_synth', {
  typeId: 'cm32_synth', displayName: 'ABDRMT32 (Roland MT-32 / CM-32L)', shortBadge: 'MT32', defaultThemeFamily: 'mt32',
  category: 'synth', accentToken: 'var(--color-accent)', iconSvg: ICON_SVG, defaultImage: '/assets/models/roland-cm32.webp',
  description: 'Sintetizador Linear Arithmetic Roland MT-32 / CM-32L v1.02 (LA32): 191 timbres GM/Rhythm/SFX + Boss Reverb + DT1 Model 0x16.',
});
registerEngineMetadata('d110_synth', {
  typeId: 'd110_synth', displayName: 'ABDRD110 (Roland D-110 / D-10 / D-20)', shortBadge: 'D110', defaultThemeFamily: 'd110',
  category: 'synth', accentToken: 'var(--color-accent)', iconSvg: ICON_SVG, defaultImage: '/assets/models/roland-d110.webp',
  description: 'Sintetizador Linear Arithmetic Roland D-110 / D-10 / D-20 (LA32): 192 timbres ROM+Internal, 256 ondas PCM + Boss Reverb + DT1 Model 0x16.',
});

export class La50EnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.engineTypeId = options.engineTypeId || 'la50_synth';
    this.bridge = createLa50BrowserBridge(bridge, this.engineTypeId);
    this.activeTone = 'u';
    this.toneView = null;
    this.fxView = null;
    this.vectorView = null;
    this.toneSelEl = null; this.patchStripEl = null; this.lcdApi = null; this.headerCtrls = null;
    this.externalTelemetry = Boolean(options.externalTelemetry);
    this.onOpenDrawer = typeof options.onOpenDrawer === 'function' ? options.onOpenDrawer : null;
    this.gatePill = null; this.voiceLedsApi = null;

    const isCm32 = this.engineTypeId === 'cm32_synth' || this.engineTypeId === 'd110_synth';
    const defName = isCm32 ? 'AcouPiano1' : 'Fantasia';
    this._ownsDisplayBus = !options.displayBus;
    this.displayBus = options.displayBus || createDisplayStateBus({ idleTitle: bridge?.getPresetName?.() || defName });
    const tabMap = ['presets', 'synth', 'vector'];
    const initTab = tabMap.includes(options.initialTab) ? options.initialTab : Number.isInteger(options.initialTab) ? (tabMap[options.initialTab] || 'synth') : 'synth';
    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: this.engineTypeId, ...(options.unitId ? { unitId: options.unitId } : {}), rawBridge: this.rawBridge,
      locale: options.locale, ...(options.brand ? { brand: options.brand } : {}),
      initialTab: initTab, showHeaderBar: options.showHeaderBar,
      showPresetsTab: options.showPresetsTab !== false, showTabBar: options.showTabBar !== false,
      skin: options.skin || 'pg1000',
      expandMode: options.expandMode || (this.onOpenDrawer ? 'drawer' : 'inline'),
      panelClass: `abd-engine-panel--la50 la50-panel is-${this.engineTypeId} abd-kit-surface--framed`,
      defaultPresetName: defName,
      browseTabLabel: 'Bank Manager / Banks (.syx)',
      browseTabLabelEs: 'Bank Manager / Bancos (.syx)',
      tabs: [
        { id: 'synth', label: LA50_I18N.en.tabSynth, labelEs: LA50_I18N.es.tabSynth },
        { id: 'vector', label: LA50_I18N.en.tabVector, labelEs: LA50_I18N.es.tabVector },
      ],
      onBuild: (shell) => this._buildContent(shell),
      onTabChange: (tabId) => this._syncChromeVisibility(tabId === 'presets' || tabId === 0),
      onSync: (state) => {
        this.gatePill?.setLit((state?.activeVoices ?? 0) > 0 || (state?.gate ?? 0) >= 0.5);
        if (Array.isArray(state?.voices)) this.voiceLedsApi?.setStates?.(state.voices);
        this.toneView?.sync(state);
        this.vectorView?.sync(state);
        this.lcdApi?.syncFromState(state);
        this.headerCtrls?.sync(state);
      },
      onDestroyChildren: () => {
        this.toneView?.destroy?.(); this.toneView = null;
        this.vectorView?.destroy?.(); this.vectorView = null;
        this.lcdApi?.destroy(); this.lcdApi = null;
        this.headerCtrls?.destroy(); this.headerCtrls = null;
        this.gatePill = null; this.voiceLedsApi = null;
        this.toneSelEl = null; this.patchStripEl = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const isD110 = this.engineTypeId === 'd110_synth', isCm32 = this.engineTypeId === 'cm32_synth' || isD110;
    const txt = LA50_I18N[shell.locale] || LA50_I18N.en;
    const pillLbl = this.externalTelemetry ? (shell.locale === 'es' ? 'VOZ' : 'VOICE') : (isD110 ? 'D-110 // LA32' : isCm32 ? 'CM-32L // LA32' : 'D-50 // LA-32');
    this.gatePill = createKitStatusPill(this.externalTelemetry ? null : shell.auxEl, { label: pillLbl, lit: false });
    this.voiceLedsApi = mountKitVoiceLeds(null, { count: 16 });
    const opts = { locale: shell.locale, context: shell.context, ...(this.onOpenDrawer ? { onOpenDrawer: this.onOpenDrawer } : {}) };
    const onParamInput = this.externalTelemetry ? (k, v) => this.displayBus?.showParam?.(isD110 ? 'D-110' : isCm32 ? 'MT-32' : 'D-50', k, String(v)) : null;
    if (!this.externalTelemetry) {
      this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: isD110 ? 'D-110' : isCm32 ? 'CM-32L' : 'LA-50' });
      opts.onParamInput = this.lcdApi.onParamInput;
      const tones = isCm32 ? CM32_TONES : LA50_TONES;

      const toneSeg = mountKitSegmented(shell.auxEl, null, null, {
        key: '', label: txt.activeTone, choices: tones.map((t) => t.label),
        default: Math.max(0, tones.findIndex((t) => t.value === this.activeTone)),
      }, { ...opts, onParamInput: (_k, i) => this.setActiveTone(tones[Number(i)]?.value || 'u') });
      toneSeg.cell.dataset.el = 'tone-sel';
      shell.scope.register('', toneSeg.control);
      this.toneSelEl = toneSeg.cell;

      const btnExport = document.createElement('button');
      btnExport.type = 'button'; btnExport.className = 'btn btn-xs btn-outline';
      btnExport.dataset.act = 'export-syx'; btnExport.textContent = '.syx';
      btnExport.addEventListener('click', () => triggerD50SyxDownload(this.bridge, this.engineTypeId));
      shell.auxEl.append(btnExport);

      const stripCard = createKitCard(shell.stripEl, {
        id: 'la50-patch-strip',
        bodyClassName: 'abd-kit-row abd-kit-row--between',
      });
      stripCard.cardEl.dataset.el = 'patch-strip';
      this.patchStripEl = stripCard.cardEl;

      const metaRow = document.createElement('div'); metaRow.className = 'abd-kit-row';
      stripCard.bodyEl.append(metaRow);
      const profSel = mountKitSegmented(metaRow, shell.scope, this.bridge, { key: 'modelProfile', label: txt.profile, choices: LA50_PROFILES, default: isD110 ? 6 : isCm32 ? 1 : 0 }, opts);
      profSel.cell.dataset.el = 'profile-sel';
      const kmSel = mountKitSegmented(metaRow, shell.scope, this.bridge, { key: 'keyMode', label: txt.keyMode, choices: LA50_KEY_MODE_CHOICES, compact: true, default: 0 }, opts);
      kmSel.cell.dataset.el = 'keymode-sel';
      const porta = mountKitToggle(metaRow, shell.scope, this.bridge, { key: 'portaSwitch', label: txt.portaOn, default: 0 }, opts);
      porta.cell.dataset.el = 'porta-sw';
      this.headerCtrls = mountLa50HeaderControls(metaRow, this.bridge, opts);
    } else {
      opts.onParamInput = onParamInput;
    }

    this.toneView = new La50BlockToneView(shell.getPane('synth'), this.bridge, { ...opts, engineTypeId: this.engineTypeId });
    this.toneView.setTone(this.activeTone);
    this.vectorView = new La50VectorView(shell.getPane('vector'), this.bridge, { ...opts, engineTypeId: this.engineTypeId });
    if (!this.externalTelemetry) {
      const curTab = shell.activeTab ?? shell.activeTabId;
      this._syncChromeVisibility(curTab === 'presets' || curTab === 0);
    }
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
    const id = Number.isInteger(idx) ? (['presets', 'synth', 'vector'][idx] || 'synth') : idx;
    this.shell.selectTab(id, false);
    this._syncChromeVisibility(id === 'presets');
  }
  syncHeader() { this.shell.syncHeader?.(); }
  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { if (this._ownsDisplayBus) this.displayBus?.destroy(); this.displayBus = null; this.shell.destroy(); }
}

export function createLa50EnginePanel(container, bridge, options = {}) {
  return new La50EnginePanel(container, bridge, options);
}

registerEngineDefinition({ typeId: 'la50_synth', createPanel: (c, b, o = {}) => new La50EnginePanel(c, b, { ...o, engineTypeId: 'la50_synth' }), factoryPresets: LA50_MANIFESTS.la50_synth.factoryPresets, isAlgorithmic: true });
registerEngineDefinition({ typeId: 'cm32_synth', createPanel: (c, b, o = {}) => new La50EnginePanel(c, b, { ...o, engineTypeId: 'cm32_synth' }), factoryPresets: LA50_MANIFESTS.cm32_synth.factoryPresets, isAlgorithmic: true });
registerEngineDefinition({ typeId: 'd110_synth', createPanel: (c, b, o = {}) => new La50EnginePanel(c, b, { ...o, engineTypeId: 'd110_synth' }), factoryPresets: LA50_MANIFESTS.d110_synth.factoryPresets, isAlgorithmic: true });
