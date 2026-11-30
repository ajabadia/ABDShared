/**
 * ABDShared — Components/SynthEngines/AbyssMind/AbyssMindEnginePanel.js
 * Single unified responsive UnitKit panel for AbyssMind (abyssmind_synth).
 * Used identically by ABDMCX0X (with compact telemetry strip) and ABDEep standalone (host surface).
 * Strictly < 200 lines. 0 #hex/rgb literals.
 */

import { UnitEngineShell } from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import { ABYSSMIND_ARCHETYPES, ABYSSMIND_MANIFEST, randomizeAbyssMindPatch } from './abyssMindParamSpecs.js';
import { AbyssMindSynthView } from './abyssMindSynthView.js';
import { AbyssMindModMatrixView } from './abyssMindModMatrixView.js';
import { createAbyssMindBrowserBridge } from './abyssMindSysexBankStore.js';

export { ABYSSMIND_MANIFEST };

export class AbyssMindEnginePanel {
  constructor(container, bridge, options = {}) {
    this.rawBridge = bridge;
    this.bridge = createAbyssMindBrowserBridge(bridge);
    this.options = options;
    this.synthView = null;
    this.modView = null;
    this.lcdEl = null;
    this.voiceLeds = [];
    this.compareBtn = null;
    this.compareSavedPatch = null;

    const showHeader = options.showHeaderBar !== false && !options.hideHeader;
    this.shell = new UnitEngineShell(container, this.bridge, {
      engineTypeId: 'abyssmind_synth',
      rawBridge: this.rawBridge,
      locale: options.locale,
      initialTab: options.initialTab || 'synth',
      showHeaderBar: showHeader,
      ...(options.unitId ? { unitId: options.unitId } : {}),
      ...(options.context ? { context: options.context } : {}),
      ...(options.skin ? { skin: options.skin } : {}),
      ...(options.controlMap ? { controlMap: options.controlMap } : {}),
      ...(options.expandMode ? { expandMode: options.expandMode } : {}),
      panelClass: 'abyssmind-panel',
      defaultPresetName: ABYSSMIND_MANIFEST.defaultPresetName,
      defaultCategoryId: ABYSSMIND_MANIFEST.defaultCategoryId,
      tabs: [
        { id: 'synth', label: 'Synthesis', labelEs: 'Sintesis' },
        { id: 'modmatrix', label: 'Mod Matrix', labelEs: 'Mod Matrix' },
      ],
      onBuild: (shell) => this._buildContent(shell),
      onSync: (state) => {
        this.synthView?.sync(state);
        this.modView?.sync(state);
        if (Array.isArray(state?.voices)) this.setVoiceStates(state.voices);
        const presetName = this.bridge?.getPresetName?.() || state?.presetName;
        if (presetName && this.lcdEl) this.lcdEl.textContent = presetName;
      },
      onParamVisual: (key, value) => this.synthView?.setParamVisual(key, value),
      onModulation: (key, normDelta) => this.synthView?.setModulation(key, normDelta),
      onDestroyChildren: () => {
        this.synthView?.destroy(); this.synthView = null;
        this.modView?.destroy(); this.modView = null;
        this.lcdEl = null;
        this.voiceLeds = [];
        this.compareBtn = null;
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildContent(shell) {
    const opts = { locale: shell.locale, context: shell.context };
    if (this.options.showTelemetryStrip !== false && shell.auxEl) {
      this._buildTelemetryStrip(shell.auxEl);
    }
    this.synthView = new AbyssMindSynthView(shell.getPane('synth'), this.bridge, {
      ...opts,
      onParamTouch: (lbl, fmt) => {
        if (this.lcdEl) this.lcdEl.textContent = `${lbl}: ${fmt}`;
      },
    });
    this.modView = new AbyssMindModMatrixView(shell.getPane('modmatrix'), this.bridge, opts);
  }

  _buildTelemetryStrip(hostEl) {
    const strip = document.createElement('div');
    strip.className = 'abyssmind-telemetry-bar';

    this.lcdEl = document.createElement('div');
    this.lcdEl.className = 'abyssmind-lcd';
    this.lcdEl.dataset.el = 'abyssmind-lcd';
    this.lcdEl.textContent = this.bridge?.getPresetName?.() || ABYSSMIND_MANIFEST.defaultPresetName;

    const leds = document.createElement('div');
    leds.className = 'abyssmind-voice-leds';
    leds.setAttribute('aria-label', 'Voice activity');
    this.voiceLeds = [];
    for (let i = 0; i < 12; i++) {
      const led = document.createElement('span');
      led.className = 'abyssmind-voice-led';
      led.dataset.el = `voice-led-${i}`;
      led.textContent = String(i + 1);
      leds.appendChild(led);
      this.voiceLeds.push(led);
    }

    const archSel = document.createElement('select');
    archSel.className = 'abd-engine-select abyssmind-arch-select';
    archSel.dataset.el = 'archetype-select';
    archSel.setAttribute('aria-label', 'Sound Archetype');
    archSel.innerHTML = ABYSSMIND_ARCHETYPES.map((a) => `<option value="${a}">${a.toUpperCase()}</option>`).join('');

    const rndBtn = document.createElement('button');
    rndBtn.type = 'button';
    rndBtn.className = 'abd-engine-btn';
    rndBtn.dataset.el = 'rnd-patch-btn';
    rndBtn.textContent = 'RND PTCH';
    rndBtn.addEventListener('click', () => {
      const next = randomizeAbyssMindPatch(archSel.value);
      this.compareSavedPatch = null;
      this.compareBtn?.setAttribute('aria-pressed', 'false');
      this.synthView?.applyPatch(next);
      if (this.lcdEl) this.lcdEl.textContent = `RND: ${archSel.value.toUpperCase()}`;
    });

    this.compareBtn = document.createElement('button');
    this.compareBtn.type = 'button';
    this.compareBtn.className = 'abd-engine-btn';
    this.compareBtn.dataset.el = 'compare-btn';
    this.compareBtn.setAttribute('aria-pressed', 'false');
    this.compareBtn.textContent = 'Compare';
    this.compareBtn.addEventListener('click', () => this._toggleCompare());

    strip.append(this.lcdEl, leds, archSel, rndBtn, this.compareBtn);
    hostEl.appendChild(strip);
  }

  _toggleCompare() {
    if (!this.synthView || !this.compareBtn) return;
    const current = this.synthView.getSnapshot();
    if (!this.compareSavedPatch) {
      this.compareSavedPatch = current;
      const initPatch = randomizeAbyssMindPatch('any');
      Object.keys(initPatch).forEach((k) => { initPatch[k] = current[k]; });
      this.compareBtn.setAttribute('aria-pressed', 'true');
      if (this.lcdEl) this.lcdEl.textContent = 'COMPARE: A';
      return;
    }
    const restored = this.compareSavedPatch;
    this.compareSavedPatch = current;
    this.synthView.applyPatch(restored);
    const active = this.compareBtn.getAttribute('aria-pressed') === 'true';
    this.compareBtn.setAttribute('aria-pressed', active ? 'false' : 'true');
    if (this.lcdEl) this.lcdEl.textContent = active ? 'COMPARE: B' : 'COMPARE: A';
  }

  setVoiceStates(states = []) {
    for (let i = 0; i < this.voiceLeds.length; i++) {
      this.voiceLeds[i].classList.toggle('is-active', Boolean(states[i]));
    }
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createAbyssMindEnginePanel(container, bridge, options = {}) {
  return new AbyssMindEnginePanel(container, bridge, options);
}

export function createAbyssMindSynthSurface(container, bridge, options = {}) {
  return new AbyssMindEnginePanel(container, bridge, {
    ...options,
    showHeaderBar: false,
    showTelemetryStrip: false,
  });
}

registerEnginePanel('abyssmind_synth', createAbyssMindEnginePanel);
