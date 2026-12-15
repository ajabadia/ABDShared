/**
 * ABDShared — Components/UnitKit/unitEngineShell.js
 * Canonical outer Shell for all Synthesizer Engine WebUI panels (and declarative unit manifests):
 * EngineHeaderBar + WAI-ARIA Tabs + Aux Toolbar + Optional Strip/LCD + EnginePresetBrowser + Error Boundary.
 * Strictly < 200 lines.
 */

import { EngineHeaderBar } from '../SynthEngines/Common/engineHeaderBar.js';
import { EnginePresetBrowser } from '../SynthEngines/Common/enginePresetBrowser.js';
import { normalizeHartmannCategory } from '../SynthEngines/Common/engineUserPresetsStore.js';
import { buildBrandHtml } from '../SynthNavBar/navBarDom.js';
import { resolveUnitContext } from './unitKitRegistry.js';
import { UnitBindingScope, runUnitBoundary } from './unitBindingScope.js';
import { mountKitManifestSections } from './unitKitControls.js';

let shellUid = 0;

export class UnitEngineShell {
  constructor(container, bridge, config = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.config = config;
    this.locale = config.locale === 'es' ? 'es' : 'en';
    this.desc = bridge?.getDescriptor?.() || {};
    this.engineTypeId = config.engineTypeId || this.desc.typeId || 'generic_engine';
    this.uid = `abd-ues-${++shellUid}`;
    this.context = config.context || resolveUnitContext(config.unitId || this.engineTypeId, config);
    this.scope = new UnitBindingScope();

    const synthTabs = config.tabs?.length
      ? config.tabs
      : [{ id: 'synth', label: config.synthTabLabel || 'Synth', labelEs: config.synthTabLabelEs || 'Síntesis' }];
    this.tabs = [
      { id: 'presets', label: config.browseTabLabel || 'Presets', labelEs: config.browseTabLabelEs || 'Presets' },
      ...synthTabs,
    ];

    const initTab = config.initialTab;
    this.activeTabIndex = typeof initTab === 'string'
      ? Math.max(0, this.tabs.findIndex((t) => t.id === initTab))
      : Number.isInteger(initTab) ? Math.max(0, Math.min(this.tabs.length - 1, initTab)) : 1;

    this.sourceLabel = config.sourceLabel || 'Factory';
    this.activeSubBank = '';
    this.activeCategoryId = Number.isFinite(config.defaultCategoryId) ? config.defaultCategoryId : null;
    this.activeCoverUrl = undefined;
    this.headerBar = null;
    this.browserView = null;
    this.panes = new Map();
    this.auxEl = null;
    this.stripEl = null;

    this.el = document.createElement('section');
    this.el.className = `abd-engine-panel abd-kit-surface${config.panelClass ? ` ${config.panelClass}` : ''}`;
    this.el.dataset.engine = this.engineTypeId;
    this.renderShell();
    if (this.container) this.container.appendChild(this.el);

    const rawBridge = config.rawBridge || bridge;
    const u1 = rawBridge?.subscribe?.((ev) => {
      if (ev?.type === 'stateChanged' || ev?.type === 'presetLoaded') this.syncFromBridge();
      else if (ev?.type === 'paramChanged') this.setParamVisual(ev.key, ev.value);
      else if (ev?.type === 'modulation') this.setModulation(ev.key, ev.normDelta);
    });
    const u2 = rawBridge?.onStateChange?.(() => this.syncFromBridge());
    this.unsub = () => { u1?.(); u2?.(); };
  }

  renderShell() {
    this.destroyChildren();
    const es = this.locale === 'es';
    const tabsHtml = this.tabs.map((t, i) => {
      const sel = i === this.activeTabIndex;
      const lbl = es ? (t.labelEs || t.label) : t.label;
      return `<button type="button" role="tab" class="abd-kit-tab abd-engine-tab" id="${this.uid}-tab-${i}" data-tab-idx="${i}" data-tab-id="${t.id}" aria-selected="${sel ? 'true' : 'false'}" tabindex="${sel ? '0' : '-1'}"><span class="abd-engine-tab-label">${lbl}</span></button>`;
    }).join('');
    const panesHtml = this.tabs.map((t, i) => (
      `<div role="tabpanel" class="abd-kit-pane abd-engine-pane" id="${this.uid}-pane-${i}" data-pane-id="${t.id}" aria-labelledby="${this.uid}-tab-${i}" ${i === this.activeTabIndex ? '' : 'hidden'}><div class="abd-kit-pane-body" data-pane-body="${t.id}"></div></div>`
    )).join('');

    const showHeader = this.config.showHeaderBar !== false;
    const brandOpt = typeof this.config.brand === 'string' ? { title: this.config.brand } : this.config.brand;
    const brandHtml = brandOpt && (brandOpt.title || brandOpt.subtitle || brandOpt.logoHtml)
      ? `<div class="abd-kit-tabs-brand" data-shell="brand">${buildBrandHtml(brandOpt)}</div>`
      : '';
    this.el.innerHTML = `<div class="abd-kit-shell abd-engine-shell">${showHeader ? '<div data-shell="header"></div>' : ''}<div class="abd-kit-tabs-bar abd-engine-tabs-bar"><div class="abd-kit-tablist abd-engine-tablist" role="tablist" aria-label="${es ? 'Vistas del motor' : 'Engine views'}">${tabsHtml}</div><div class="abd-kit-tabs-aux" data-shell="aux"></div>${brandHtml}</div><div data-shell="strip" ${this.activeTabIndex === 0 ? 'hidden' : ''}></div>${panesHtml}</div>`;

    this.auxEl = this.el.querySelector('[data-shell="aux"]');
    this.stripEl = this.el.querySelector('[data-shell="strip"]');
    this.panes.clear();
    for (const t of this.tabs) this.panes.set(t.id, this.el.querySelector(`[data-pane-body="${t.id}"]`));

    this.headerBar = showHeader ? new EngineHeaderBar(this.el.querySelector('[data-shell="header"]'), this.bridge, {
      locale: this.locale,
      onToggleBrowser: () => this.selectTab(this.activeTabIndex === 0 ? 1 : 0, false),
      onStepPreset: (d) => void this.browserView?.stepPreset(d),
      onSaved: () => void this.browserView?.refresh(),
      onLoadedInit: (mode) => {
        this.sourceLabel = 'Init'; this.activeSubBank = ''; this.activeCoverUrl = undefined;
        this.config.onLoadedInit?.(mode); this.syncFromBridge();
      },
    }) : null;

    this.browserView = new EnginePresetBrowser(this.panes.get('presets'), this.bridge, {
      locale: this.locale,
      onItemsChange: () => this.config.onBrowserChange?.(),
      onSelect: (item, srcLabel, openEditor) => {
        this.sourceLabel = srcLabel || 'Factory';
        this.activeSubBank = item?.subBank || item?.sourceLabel || '';
        if (Number.isFinite(item?.categoryId)) this.activeCategoryId = item.categoryId;
        this.activeCoverUrl = item?.coverUrl;
        this.config.onPresetSelect?.(item, srcLabel, openEditor);
        if (openEditor) this.selectTab(1, false);
        else this.syncFromBridge();
      },
    });

    const tabBtns = [...this.el.querySelectorAll('[role="tab"]')];
    tabBtns.forEach((btn, idx) => btn.addEventListener('click', () => this.selectTab(idx, false)));
    this.el.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
      const cur = tabBtns.indexOf(document.activeElement);
      if (cur < 0) return;
      const map = { ArrowRight: (cur + 1) % tabBtns.length, ArrowLeft: (cur - 1 + tabBtns.length) % tabBtns.length, Home: 0, End: tabBtns.length - 1 };
      if (!(e.key in map)) return;
      e.preventDefault();
      this.selectTab(map[e.key], true);
    });

    for (const t of this.tabs) {
      if (Array.isArray(t.sections) && t.sections.length > 0) {
        mountKitManifestSections(this.getPane(t.id), this.scope, this.bridge, t.sections, { locale: this.locale, context: this.context });
      }
    }
    if (Array.isArray(this.config.sections) && this.config.sections.length > 0) {
      mountKitManifestSections(this.getPane(1), this.scope, this.bridge, this.config.sections, { locale: this.locale, context: this.context });
    }
    runUnitBoundary(this.getPane(1) || this.el, this.engineTypeId, 'build', () => this.config.onBuild?.(this));
  }

  getPane(idOrIndex) {
    return typeof idOrIndex === 'number' ? (this.panes.get(this.tabs[idOrIndex]?.id) || null) : (this.panes.get(idOrIndex) || null);
  }

  selectTab(indexOrId, moveFocus = false) {
    const idx = typeof indexOrId === 'string' ? this.tabs.findIndex((t) => t.id === indexOrId) : indexOrId;
    this.activeTabIndex = Math.max(0, Math.min(this.tabs.length - 1, idx >= 0 ? idx : 1));
    this.el.querySelectorAll('[role="tab"]').forEach((tab, i) => {
      const sel = i === this.activeTabIndex;
      tab.setAttribute('aria-selected', sel ? 'true' : 'false');
      tab.tabIndex = sel ? '0' : '-1';
      tab.classList.toggle('is-active', sel);
      if (sel && moveFocus) tab.focus();
      if (sel) { try { tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest', container: 'nearest' }); } catch { tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } }
    });
    this.el.querySelectorAll('[role="tabpanel"]').forEach((pane, i) => { pane.hidden = i !== this.activeTabIndex; });
    if (this.stripEl) this.stripEl.hidden = this.activeTabIndex === 0 || !this.stripEl.hasChildNodes();
    if (this.activeTabIndex === 0) void this.browserView?.refresh();
    this.config.onTabChange?.(this.tabs[this.activeTabIndex]?.id, this.activeTabIndex);
    this.syncFromBridge();
  }

  syncFromBridge() {
    const state = this.bridge?.getState?.() || {};
    const presetName = this.bridge?.getPresetName?.() || this.config.defaultPresetName || 'Init';
    const isDrum = Boolean(this.desc.supportsDrumMode && ((state['mode.drum'] ?? 0) >= 0.5));
    const categoryId = this.activeCategoryId !== null ? this.activeCategoryId : normalizeHartmannCategory(presetName, isDrum);
    this.headerBar?.sync({
      presetName, sourceLabel: this.sourceLabel, subBank: this.activeSubBank, categoryId,
      playMode: isDrum ? 'drum_map' : 'chromatic',
      coverUrl: this.bridge?.getCoverUrl?.() || this.activeCoverUrl,
      browserOpen: this.activeTabIndex === 0,
    });
    this.scope.sync(state, this.bridge);
    if (this.stripEl) this.stripEl.hidden = this.activeTabIndex === 0 || !this.stripEl.hasChildNodes();
    runUnitBoundary(this.getPane(this.activeTabIndex), this.engineTypeId, 'sync', () => this.config.onSync?.(state, this));
  }

  setParamVisual(key, value) { this.scope.setParamVisual(key, value); this.config.onParamVisual?.(key, value, this); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); this.config.onModulation?.(key, normDelta, this); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.renderShell(); this.syncFromBridge(); }
  refreshBrowser() { void this.browserView?.refresh(); }

  destroyChildren() {
    this.config.onDestroyChildren?.(this);
    this.scope.destroy();
    this.headerBar?.destroy?.(); this.headerBar = null;
    this.browserView?.destroy?.(); this.browserView = null;
    this.panes.clear();
  }

  destroy() { this.unsub?.(); this.unsub = null; this.destroyChildren(); this.el.remove(); }
}

export function createManifestEnginePanel(manifest) {
  return (container, bridge, options = {}) => new UnitEngineShell(container, bridge, { ...manifest, ...options });
}
