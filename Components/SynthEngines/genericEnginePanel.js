/**
 * ABDShared — Components/SynthEngines/genericEnginePanel.js
 * Panel fallback unificado sobre UnitEngineShell + UnitKit para cualquier ISoundEngine sin vista propia.
 * Strictly < 200 lines. 0 overrides (skin 'ms2000' estándar).
 */

import {
  UnitEngineShell,
  createKitCard,
  createKitStatusPill,
  mountKitKnob,
} from '../UnitKit/index.js';
import { UNIFIED_SECTIONS, resolveUnifiedEngineControls } from './Common/unifiedEngineControlSpecs.js';

export class GenericEnginePanel {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.options = options;
    this.desc = bridge.getDescriptor?.() || {};
    this.engineTypeId = this.desc.typeId || 'generic_engine';
    this.specs = options.paramSpecs?.length
      ? options.paramSpecs.map((s) => ({ ...s, key: s.key || s.id, section: s.section || 'filter', disabled: Boolean(s.disabled) }))
      : resolveUnifiedEngineControls(this.engineTypeId, bridge.getState?.() || {});

    this.shell = new UnitEngineShell(container, bridge, {
      engineTypeId: this.engineTypeId,
      locale: options.locale,
      initialTab: 'controls',
      showHeaderBar: options.showHeaderBar,
      ...(options.skin ? { skin: options.skin } : {}),
      panelClass: 'abd-engine-panel--generic',
      defaultPresetName: this.desc.displayName || 'Init',
      browseTabLabel: 'Browse',
      browseTabLabelEs: 'Explorar',
      tabs: [{ id: 'controls', label: 'Controls', labelEs: 'Controles' }],
      onBuild: (shell) => this._buildControls(shell),
    });

    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  _buildControls(shell) {
    const es = shell.locale === 'es';
    createKitStatusPill(shell.auxEl, {
      label: (this.desc.shortBadge || this.desc.displayName || this.engineTypeId).toUpperCase(),
      lit: true,
    });

    const pane = shell.getPane('controls');
    const grid = document.createElement('div');
    grid.className = 'abd-kit-grid';
    pane.appendChild(grid);

    const sectionIds = [...new Set(this.specs.map((s) => s.section || 'filter'))];
    for (const secId of sectionIds) {
      const secMeta = UNIFIED_SECTIONS.find((x) => x.id === secId) || { label: 'Controls', labelEs: 'Controles' };
      const card = createKitCard(grid, {
        id: `generic-${secId}`,
        title: es ? secMeta.labelEs : secMeta.label,
      });
      for (const spec of this.specs.filter((s) => (s.section || 'filter') === secId)) {
        const key = spec.key || spec.id;
        const { cell } = mountKitKnob(card.bodyEl, shell.scope, this.bridge, {
          ...spec,
          key,
        }, { locale: shell.locale, context: shell.context, size: 'sm' });
        if (spec.disabled) cell.title = es ? 'No soportado por este motor' : 'Unsupported by this engine';
      }
    }
  }

  get browserOpen() {
    return this.shell.activeTabIndex === 0;
  }

  toggleBrowser(open) {
    const nextOpen = open === undefined ? !this.browserOpen : Boolean(open);
    this.shell.selectTab(nextOpen ? 'presets' : 'controls', false);
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  refreshBrowser() { this.shell.refreshBrowser(); }
  destroy() { this.shell.destroy(); }
}

export function createGenericEnginePanel(container, bridge, options = {}) {
  return new GenericEnginePanel(container, bridge, options);
}
