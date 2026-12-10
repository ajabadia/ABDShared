/**
 * @file ThemeManager.js
 * @brief Gestor unificado de familia de tema (SSOT themeCatalog) y esquema claro/oscuro.
 */

import { THEME_FAMILIES, getThemeFamily } from './themeCatalog.js';

export class ThemeManager {
  #family;
  #familyStorageKey;
  #schemeStorageKey;
  #doc;
  #win;
  #storage;
  #listeners = new Set();
  #mediaQuery = null;
  #onStorage = null;
  #onMediaChange = null;

  constructor(opts = {}) {
    this.#familyStorageKey = opts.familyStorageKey || 'abd.themeFamily';
    this.#schemeStorageKey = opts.schemeStorageKey || 'color-scheme';
    this.#doc = opts.doc !== undefined ? opts.doc : (typeof document !== 'undefined' ? document : null);
    this.#win = opts.win !== undefined ? opts.win : (typeof window !== 'undefined' ? window : null);
    this.#storage = opts.storage !== undefined ? opts.storage : (typeof localStorage !== 'undefined' ? localStorage : null);

    const fallbackFamily = opts.defaultFamily && getThemeFamily(opts.defaultFamily)
      ? getThemeFamily(opts.defaultFamily).family
      : THEME_FAMILIES[0].family;
    this.#family = fallbackFamily;

    try {
      const saved = this.#storage?.getItem?.(this.#familyStorageKey);
      const entry = saved ? getThemeFamily(saved) : null;
      if (entry) this.#family = entry.family;
    } catch { /* ignore */ }

    if (this.#win && typeof this.#win.addEventListener === 'function') {
      this.#onStorage = (ev) => {
        if (ev?.key === this.#schemeStorageKey || ev?.key === this.#familyStorageKey) {
          this.apply();
        }
      };
      this.#win.addEventListener('storage', this.#onStorage);
    }

    if (this.#win && typeof this.#win.matchMedia === 'function') {
      this.#mediaQuery = this.#win.matchMedia('(prefers-color-scheme: dark)');
      this.#onMediaChange = () => this.apply();
      this.#mediaQuery?.addEventListener?.('change', this.#onMediaChange);
    }
  }

  onChange(cb) {
    if (typeof cb !== 'function') return () => {};
    this.#listeners.add(cb);
    return () => this.#listeners.delete(cb);
  }

  getFamily() {
    return this.#family;
  }

  getFamilyMeta() {
    return getThemeFamily(this.#family) ?? THEME_FAMILIES[0];
  }

  getSystemScheme() {
    return this.#mediaQuery?.matches ? 'dark' : 'light';
  }

  getRenderedScheme() {
    try {
      const stored = this.#storage?.getItem?.(this.#schemeStorageKey);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch { /* ignore */ }
    return this.getSystemScheme();
  }

  setScheme(target) {
    if (target !== 'light' && target !== 'dark') return;
    const sys = this.getSystemScheme();
    try {
      if (target === sys) this.#storage?.removeItem?.(this.#schemeStorageKey);
      else this.#storage?.setItem?.(this.#schemeStorageKey, target);
    } catch { /* ignore */ }
    this.apply(target);
  }

  toggleScheme() {
    const target = this.getRenderedScheme() === 'dark' ? 'light' : 'dark';
    this.setScheme(target);
    return target;
  }

  setFamily(keyOrId) {
    const entry = getThemeFamily(keyOrId);
    if (!entry) return false;
    this.#family = entry.family;
    try {
      this.#storage?.setItem?.(this.#familyStorageKey, entry.family);
    } catch { /* ignore */ }
    this.apply();
    return true;
  }

  apply(explicitScheme) {
    const scheme = (explicitScheme === 'light' || explicitScheme === 'dark')
      ? explicitScheme
      : this.getRenderedScheme();
    const metaTag = this.#doc?.querySelector?.('meta[name="color-scheme"]');
    let stored = null;
    try {
      stored = this.#storage?.getItem?.(this.#schemeStorageKey);
    } catch { /* ignore */ }
    if (metaTag) {
      metaTag.setAttribute('content', stored === 'light' || stored === 'dark' ? stored : 'light dark');
    }

    const fm = this.getFamilyMeta();
    const themeId = scheme === 'dark' ? fm.darkId : fm.lightId;
    this.#doc?.documentElement?.setAttribute?.('data-theme', themeId);
    this.#doc?.body?.setAttribute?.('data-theme', themeId);

    for (const listener of this.#listeners) {
      try { listener(this.#family, scheme, themeId); } catch { /* ignore */ }
    }
    return themeId;
  }

  destroy() {
    if (this.#win && this.#onStorage && typeof this.#win.removeEventListener === 'function') {
      this.#win.removeEventListener('storage', this.#onStorage);
    }
    if (this.#mediaQuery && this.#onMediaChange) {
      this.#mediaQuery.removeEventListener?.('change', this.#onMediaChange);
    }
    this.#listeners.clear();
  }
}

export function createThemeManager(opts = {}) {
  return new ThemeManager(opts);
}
