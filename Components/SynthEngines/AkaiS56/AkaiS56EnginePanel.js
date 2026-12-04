/**
 * ABDShared — Components/SynthEngines/AkaiS56/AkaiS56EnginePanel.js
 * Unified UnitKit panel for Akai S5000/S6000 Digital Sampler.
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + visible numeric values).
 */

import {
  UnitEngineShell,
  attachShellUniversalLcd,
  createDisplayStateBus,
  createKitCard,
  createKitStatusPill,
  createKitSubCard,
  mountKitSpecCell,
} from '../../UnitKit/index.js';
import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_S56_PARAM_SPECS } from './akaiS56ParamSpecs.js';

registerEngineMetadata('akai_s56_synth', {
  typeId: 'akai_s56_synth',
  displayName: 'Akai S5000/S6000 Sampler',
  shortBadge: 'S56K',
  category: 'sampler',
  accentToken: 'var(--color-accent)',
  iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h12M6 12h5M6 16h8"/></svg>',
  defaultImage: '/assets/models/akai-s5000.webp',
  description: 'Sampler clásico Akai S5000 / S6000: 99 zonas, filtro multimodo TPT, 3 envolventes, 2 LFO y procesador FX.',
});

function buildAkaiS56Layout(pane, es) {
  const slots = new Map();
  const row1 = document.createElement('div');
  row1.className = 'abd-kit-grid-2';
  const row2 = document.createElement('div');
  row2.className = 'abd-kit-grid';
  const row3 = document.createElement('div');
  row3.className = 'abd-kit-grid-2';

  const zone = createKitCard(row1, { id: 'zone', title: es ? 'MUESTRA Y ZONA' : 'SAMPLE & ZONE' });
  const filter = createKitCard(row1, { id: 'filter', title: es ? 'FILTRO MULTIMODO TPT' : 'TPT MULTI-MODE FILTER' });
  zone.cardEl.dataset.block = 'zone';
  filter.cardEl.dataset.block = 'filter';
  slots.set('zone', zone.bodyEl);
  slots.set('filter', filter.bodyEl);

  const envCard = createKitCard(row2, {
    id: 'envelopes',
    title: es ? 'ENVOLVENTES (AMP / FILT / AUX)' : 'ENVELOPES (AMP / FILT / AUX)',
    bodyClassName: 'abd-kit-grid',
  });
  envCard.cardEl.dataset.block = 'envelopes';
  for (const [id, title] of [['ampEnv', 'AMP ENV'], ['filtEnv', 'FILT ENV'], ['auxEnv', 'AUX ENV']]) {
    slots.set(id, createKitSubCard(envCard.bodyEl, { id, title }).bodyEl);
  }

  const lfoCard = createKitCard(row3, {
    id: 'lfos',
    title: es ? 'MODULACIÓN LFO' : 'MODULATION LFOS',
    bodyClassName: 'abd-kit-grid',
  });
  lfoCard.cardEl.dataset.block = 'lfos';
  for (const [id, title] of [['lfo1', 'LFO 1'], ['lfo2', 'LFO 2']]) {
    slots.set(id, createKitSubCard(lfoCard.bodyEl, { id, title }).bodyEl);
  }
  const fx = createKitCard(row3, { id: 'fx', title: es ? 'ENVÍOS FX Y SALIDA' : 'FX SENDS & OUTPUT' });
  fx.cardEl.dataset.block = 'fx';
  slots.set('fx', fx.bodyEl);

  pane.append(row1, row2, row3);
  return slots;
}

export class AkaiS56EnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.lcdApi = null;
    this.displayBus = createDisplayStateBus({
      idleTitle: bridge?.getPresetName?.() || 'Init Program',
    });

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: 'akai_s56_synth',
      locale: options.locale,
      initialTab: Number.isInteger(options.initialTab) ? options.initialTab : 1,
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--akais56 akais56-panel',
      defaultPresetName: 'Init Program',
      tabs: [{ id: 's56', label: 'S5000/S6000 Panel', labelEs: 'Panel S5000/S6000' }],
      onBuild: (shell) => {
        const es = shell.locale === 'es';
        this.lcdApi = attachShellUniversalLcd(shell, { bus: this.displayBus, sectionTag: 'S5000' });
        createKitStatusPill(shell.auxEl, { label: 'AKAI S5000 / S6000', value: '24-BIT / 99 ZONES', lit: true });
        const slots = buildAkaiS56Layout(shell.getPane('s56'), es);
        for (const p of AKAI_S56_PARAM_SPECS) {
          const slot = slots.get(p.section);
          if (slot) {
            mountKitSpecCell(slot, shell.scope, this.bridge, p, {
              locale: shell.locale,
              context: shell.context,
              size: 'sm',
              onParamInput: this.lcdApi.onParamInput,
            });
          }
        }
      },
      onSync: (state) => this.lcdApi?.syncFromState(state),
      onDestroyChildren: () => {
        this.lcdApi?.destroy();
        this.lcdApi = null;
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
  destroy() {
    this.displayBus?.destroy();
    this.displayBus = null;
    this.shell.destroy();
  }
}

export function createAkaiS56EnginePanel(container, bridge, options = {}) {
  return new AkaiS56EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s56_synth', createAkaiS56EnginePanel);
