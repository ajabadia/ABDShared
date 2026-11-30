/**
 * ABDShared — Components/SynthEngines/Tb303/Tb303EnginePanel.js
 * Unified UnitKit panel for ABD TB-303 Acid Bassline (tb303_synth).
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + lg/md knobs).
 */

import {
  UnitEngineShell,
  createKitCard,
  createKitStatusPill,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
} from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';
import {
  TB303_DRIVE_OPTIONS,
  TB303_I18N,
  TB303_KNOB_PARAMS,
  TB303_WAVE_OPTIONS,
} from './tb303ParamSpecs.js';

const CORE_IDS = new Set(['tuningA4', 'coarse', 'fine', 'cutoff', 'resonance', 'envMod', 'decay', 'accent']);
const HERO_IDS = new Set(['cutoff', 'resonance']);

export class Tb303EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.engineTypeId = 'tb303_synth';
    this.gatePill = null;

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'tb303_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'tb303-panel',
      defaultPresetName: 'Classic Silver 303',
      defaultCategoryId: 2,
      browseTabLabel: TB303_I18N.en.tabPresets,
      browseTabLabelEs: TB303_I18N.es.tabPresets,
      tabs: [{ id: 'tb303', label: TB303_I18N.en.tabSynth, labelEs: TB303_I18N.es.tabSynth }],
      onBuild: (shell) => {
        const t = TB303_I18N[shell.locale] || TB303_I18N.en;
        this.gatePill = createKitStatusPill(shell.auxEl, { label: t.ledActive, lit: false });
        this.gatePill.pillEl.dataset.el = 'gate-led';
        createKitStatusPill(shell.auxEl, { label: 'DIODE 4P', hasLed: false, lit: true });

        const pane = shell.getPane('tb303');
        const coreCard = createKitCard(pane, { id: 'core', title: t.coreStrip, hasHeaderActions: true });
        const devilCard = createKitCard(pane, { id: 'devil', title: t.devilStrip, hasHeaderActions: true });

        const opts = { locale: shell.locale, context: shell.context };
        mountKitSegmented(coreCard.actionsEl, shell.scope, this.bridge, {
          key: 'wave', label: t.waveform, choices: [...TB303_WAVE_OPTIONS], default: 0,
        }, opts);
        mountKitSegmented(devilCard.actionsEl, shell.scope, this.bridge, {
          key: 'driveType', label: t.overdrive, choices: [...TB303_DRIVE_OPTIONS], default: 1,
        }, opts);
        mountKitToggle(devilCard.actionsEl, shell.scope, this.bridge, {
          key: 'portaSwitch', label: t.slideAlways, default: 0,
        }, opts);

        for (const p of TB303_KNOB_PARAMS) {
          const targetBody = CORE_IDS.has(p.id) ? coreCard.bodyEl : devilCard.bodyEl;
          mountKitKnob(targetBody, shell.scope, this.bridge, p, {
            ...opts,
            size: HERO_IDS.has(p.id) ? 'lg' : 'md',
          });
        }
      },
      onSync: (state) => {
        const lit = (state.gate ?? 0) >= 0.5 || (state.sounding ?? 0) >= 0.5;
        this.gatePill?.setLit(lit);
        this.gatePill?.pillEl.classList.toggle('is-lit', lit);
      },
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createTb303EnginePanel(container, bridge, options = {}) {
  return new Tb303EnginePanel(container, bridge, options);
}

registerEnginePanel('tb303_synth', createTb303EnginePanel);
