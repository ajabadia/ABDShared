/**
 * @file AboutDialog.js
 * @brief Modal de diálogo "About..." universal (WebFrame v2, i18n EN/ES, tema/modo y AutoUpdater).
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { applyAboutAppearance } from './aboutDialogAppearance.js';
import { resolveDefaultAboutArtwork } from './aboutDialogArtwork.js';
import { applyAboutLocaleToDom, buildAboutTexts, getAboutDict } from './aboutDialogLocale.js';
import {
  armAboutResultTimeout, bindAboutDialogListeners, clearAboutResultTimeout,
  getDefaultJuceBackend, getSavedUpdateChannel, queryBackendUpdateStatus, startUpdateCheck,
} from './aboutDialogUpdater.js';
import {
  buildAboutContentHtml, cacheAboutDomRefs, hideAboutActions,
  paintAboutUpdateError, paintAboutUpdateResult,
} from './aboutDialogTemplates.js';

export class AboutDialog {
  constructor(options = {}) {
    const channel = getSavedUpdateChannel(options.channel, options.allowPrerelease === true);
    this.options = {
      id: 'abd-about-dialog',
      appName: options.appName ?? options.name ?? 'ABDSynth',
      category: '',
      subtitle: '',
      subtitleEs: '',
      description: '',
      descriptionEs: '',
      details: '',
      copyright: '',
      author: '',
      version: '1.0.0',
      buildNumber: options.buildNumber ?? options.build ?? '',
      buildDate: '',
      buildInfo: '',
      imageSrc: resolveDefaultAboutArtwork(options),
      statusText: '',
      repo: '',
      manifestUrl: '',
      allowPrerelease: channel !== 'prod',
      channel,
      manualUrl: '',
      mode: options.mode ?? options.colorMode ?? options.scheme,
      getJuceBackend: getDefaultJuceBackend,
      ...options,
      channel,
    };
    this.shell = this.rootEl = this.boxEl = this.statusEl = this.actionEl = null;
    this.downloadBtn = this.retryBtn = this.checkBtn = this.versionTextEl = null;
    this.isChecking = false;
    this.lastUpdateData = this.updateErrorReason = this.resultTimeout = null;
    this._triggerEl = this._unbindListeners = this._unsubThemeMgr = null;
    this._boundOnLocaleChange = (e) => this.setLocale(e?.detail?.locale);

    this._mount();
    this._unbindListeners = bindAboutDialogListeners(this);
    if (typeof window !== 'undefined') window.addEventListener('abd:locale-change', this._boundOnLocaleChange);
    if (typeof this.options.themeManager?.onChange === 'function') {
      this._unsubThemeMgr = this.options.themeManager.onChange((fam, scheme) => this.setTheme(fam, scheme));
    }
  }

  _getDict() { return getAboutDict(this.options.locale); }

  _hasUpdateChannel() {
    if (this.options.allowUpdates === false || this.options.updatesEnabled === false) return false;
    const hasManifest = Boolean(this.options.manifestUrl && String(this.options.manifestUrl).trim());
    const hasRepo = Boolean(this.options.repo && String(this.options.repo).trim());
    const backend = this.options.getJuceBackend?.();
    const hasBackendCheck = Boolean(backend && typeof backend.checkForUpdates === 'function');
    return hasManifest || hasRepo || hasBackendCheck;
  }

  _mount() {
    document.getElementById(this.options.id)?.remove();
    const dict = this._getDict();
    const txt = buildAboutTexts(this.options, dict);
    const isSplit = Boolean(this.options.imageSrc);

    this.shell = createModalDialog({
      id: this.options.id,
      className: isSplit ? 'abd-about-dialog abd-about-dialog--split' : 'abd-about-dialog',
      badge: txt.category || dict.badge || 'ABOUT',
      title: this.options.appName,
      subtitle: txt.fullVer,
      closeLabel: dict.close,
      size: isSplit ? 'md' : 'sm',
      mode: 'modal',
      closedby: 'any',
      onClose: () => {
        if (this._triggerEl?.isConnected && typeof this._triggerEl.focus === 'function') this._triggerEl.focus();
        this._triggerEl = null;
        if (typeof this.options.onClose === 'function') this.options.onClose();
      },
    });
    this.rootEl = this.shell.dialog;
    if (!isSplit) this.shell.titleEl?.classList.add('abd-about-title');
    this.shell.setContent(buildAboutContentHtml(this.options, txt, dict, this._hasUpdateChannel()));
    cacheAboutDomRefs(this);
    this._applyAppearance();
  }

  _applyAppearance() {
    applyAboutAppearance(this.rootEl, { theme: this.options.theme, mode: this.options.mode });
  }

  setTheme(theme, mode = undefined) {
    if (!theme) delete this.options.theme;
    else this.options.theme = theme;
    if (mode !== undefined) this.setMode(mode);
    else this._applyAppearance();
  }

  setMode(mode) {
    if (!mode) delete this.options.mode;
    else this.options.mode = mode;
    this._applyAppearance();
  }

  setAppearance({ theme, mode, locale } = {}) {
    if (theme !== undefined) this.setTheme(theme);
    if (mode !== undefined) this.setMode(mode);
    if (locale !== undefined) this.setLocale(locale);
  }

  setLocale(locale) {
    if (locale === 'es' || locale === 'en') this.options.locale = locale;
    else delete this.options.locale;
    const dict = this._getDict();
    applyAboutLocaleToDom(this, dict, buildAboutTexts(this.options, dict));
  }

  open(triggerEl = null) {
    if (triggerEl) this._triggerEl = triggerEl;
    if (this.rootEl) this.rootEl.hidden = false;
    this.setLocale(this.options.locale);
    this._applyAppearance();
    this.shell?.open();
    this.queryUpdateStatus();
  }

  close() { this.shell?.close(); }

  queryUpdateStatus() {
    queryBackendUpdateStatus(this.options.getJuceBackend?.(), (data) => this.renderUpdateResult(data));
  }

  checkForUpdates() {
    if (this.isChecking || !this._hasUpdateChannel()) return;
    this.isChecking = true;
    this.updateErrorReason = null;
    if (this.checkBtn) this.checkBtn.disabled = true;
    clearAboutResultTimeout(this);
    if (this.statusEl) {
      this.statusEl.className = 'about-update-status abd-about-status warning';
      this.statusEl.textContent = this._getDict().checkingUpdates;
    }
    hideAboutActions(this);
    startUpdateCheck({
      options: this.options,
      onResult: (data) => this.renderUpdateResult(data),
      onError: (reason) => this.renderUpdateError(reason),
      armTimeout: (ms) => armAboutResultTimeout(this, ms),
    });
  }

  renderUpdateResult(data) {
    if (paintAboutUpdateResult(this, data, this._getDict())) {
      this.updateErrorReason = null;
      this.lastUpdateData = data;
    }
  }

  renderUpdateError(reason = 'network') {
    this.lastUpdateData = null;
    this.updateErrorReason = reason;
    paintAboutUpdateError(this, reason, this._getDict());
  }

  destroy() {
    clearAboutResultTimeout(this);
    this._unbindListeners?.();
    this._unbindListeners = null;
    this._unsubThemeMgr?.();
    this._unsubThemeMgr = null;
    if (typeof window !== 'undefined') window.removeEventListener('abd:locale-change', this._boundOnLocaleChange);
    this.shell?.destroy();
    this.shell = null;
  }
}

export function createAboutDialog(options) {
  return new AboutDialog(options);
}
