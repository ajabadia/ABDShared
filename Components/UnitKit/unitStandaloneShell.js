/**
 * ABDShared — Components/UnitKit/unitStandaloneShell.js
 * Canonical standalone plugin outer shell: SynthNavBar + topStrip + FitStage (#synthStage) +
 * Drawer + bottom keyboard slot + Dark/Light theme switching + viewMode hook + pagehide cleanup.
 * Strictly < 200 lines.
 */

import { createSynthNavBar } from '../SynthNavBar/index.js';
import { mountFitStage } from '../fitStage.js';
import { createDrawer } from '../Drawer/Drawer.js';
import { getThemeFamily } from '../Theme/themeCatalog.js';

export class StandaloneSynthShell {
  constructor(container, config = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.config = config;
    this.unitId = config.unitId || 'standalone_synth';
    this.themeFamily = config.themeFamily || 'ms2000';
    this.themeTarget = config.themeTarget || document.documentElement;
    this.polarity = config.initialPolarity === 'light' ? 'light' : 'dark';
    this.viewMode = config.viewMode === 'unified' ? 'unified' : 'hardware';
    this.themeId = '';
    this.navBar = null;
    this.drawer = null;
    this._cleanups = [];
    this._destroyed = false;

    this.rootEl = document.createElement('div');
    this.rootEl.className = `abd-standalone-shell abd-kit-surface${config.className ? ` ${config.className}` : ''}`;
    this.rootEl.dataset.unitId = this.unitId;
    this.rootEl.dataset.viewMode = this.viewMode;

    this.navHostEl = null;
    if (config.navBar !== false) {
      this.navHostEl = document.createElement('div');
      this.navHostEl.className = 'abd-standalone-nav';
      this.navHostEl.dataset.standaloneSlot = 'navbar';
      this.rootEl.appendChild(this.navHostEl);
    }

    this.stageEl = document.createElement('div');
    this.stageEl.id = config.stageId || 'synthStage';
    this.stageEl.className = 'abd-standalone-stage';
    this.stageEl.dataset.standaloneSlot = 'stage';

    this.topStripEl = document.createElement('div');
    this.topStripEl.className = 'abd-standalone-top-strip';
    this.topStripEl.dataset.standaloneSlot = 'topStrip';
    this.stageEl.appendChild(this.topStripEl);

    this.bodyEl = document.createElement('main');
    this.bodyEl.className = 'abd-standalone-body';
    this.bodyEl.dataset.standaloneSlot = 'body';
    this.stageEl.appendChild(this.bodyEl);

    this.keyboardEl = null;
    if (config.keyboardSlot !== false) {
      this.keyboardEl = document.createElement('div');
      this.keyboardEl.className = 'abd-standalone-keyboard';
      this.keyboardEl.dataset.standaloneSlot = 'keyboard';
      this.stageEl.appendChild(this.keyboardEl);
    }

    this.rootEl.appendChild(this.stageEl);
    if (this.container) this.container.appendChild(this.rootEl);

    if (this.navHostEl) {
      const navOpts = typeof config.navBar === 'object' && config.navBar ? config.navBar : {};
      this.navBar = createSynthNavBar({ container: this.navHostEl, ...navOpts });
      this.registerCleanup(() => this.navBar?.destroy?.());
    }

    if (config.fitStage && typeof config.fitStage === 'object') {
      const unsubFit = mountFitStage(this.stageEl, config.fitStage);
      this.registerCleanup(unsubFit);
    }

    if (config.drawer && typeof config.drawer === 'object') {
      this.drawer = createDrawer(config.drawer);
      this.registerCleanup(() => this.drawer?.destroy?.());
    }

    this.applyTheme(config.initialTheme || this.polarity);

    this._onPageHide = (ev) => {
      if (ev?.persisted) return;
      this.destroy();
    };
    window.addEventListener('pagehide', this._onPageHide);
  }

  registerCleanup(fn) {
    if (typeof fn === 'function') this._cleanups.push(fn);
    return fn;
  }

  applyTheme(polarityOrThemeId) {
    let nextTheme = String(polarityOrThemeId || 'dark');
    let nextPolarity = this.polarity;

    if (nextTheme === 'dark' || nextTheme === 'light') {
      nextPolarity = nextTheme;
      const entry = getThemeFamily(this.themeFamily);
      nextTheme = nextPolarity === 'light'
        ? (entry?.lightId || 'light')
        : (entry?.darkId || 'dark');
    } else {
      nextPolarity = nextTheme.endsWith('-light') || nextTheme === 'light' ? 'light' : 'dark';
    }

    this.themeId = nextTheme;
    this.polarity = nextPolarity;
    this.themeTarget?.setAttribute?.('data-theme', this.themeId);
    this.rootEl.dataset.polarity = this.polarity;
    this.config.onThemeChange?.(this.themeId, this.polarity);
    return this.themeId;
  }

  toggleTheme() {
    return this.applyTheme(this.polarity === 'dark' ? 'light' : 'dark');
  }

  setViewMode(mode) {
    this.viewMode = mode === 'unified' ? 'unified' : 'hardware';
    this.rootEl.dataset.viewMode = this.viewMode;
    const info = {
      viewMode: this.viewMode,
      skin: this.viewMode === 'unified' ? 'ms2000' : (this.config.hardwareSkin || 'ms2000'),
      themeId: this.themeId,
    };
    this.config.onViewModeChange?.(this.viewMode, info);
    return info;
  }

  openDrawer() { this.drawer?.open?.(); }
  closeDrawer() { this.drawer?.close?.(); }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this._onPageHide) {
      window.removeEventListener('pagehide', this._onPageHide);
      this._onPageHide = null;
    }
    for (const cleanup of this._cleanups.splice(0)) {
      try { cleanup(); } catch { /* ignore teardown errors on pagehide */ }
    }
    this.navBar = null;
    this.drawer = null;
    this.rootEl.remove();
  }
}

export function createStandaloneSynthShell(container, config = {}) {
  return new StandaloneSynthShell(container, config);
}
