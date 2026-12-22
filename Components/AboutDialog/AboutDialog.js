/**
 * @file AboutDialog.js
 * @brief Modal de diálogo "About..." universal (WebFrame v2, i18n EN/ES, tema/modo y AutoUpdater).
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { applyAboutAppearance } from './aboutDialogAppearance.js';
import { applyAboutLocaleToDom, buildAboutTexts, getAboutDict } from './aboutDialogLocale.js';
import {
  armAboutResultTimeout, bindAboutDialogListeners, clearAboutResultTimeout,
  getDefaultJuceBackend, queryBackendUpdateStatus, startUpdateCheck,
} from './aboutDialogUpdater.js';
import {
  buildAboutContentHtml, cacheAboutDomRefs, hideAboutActions,
  paintAboutUpdateError, paintAboutUpdateResult,
} from './aboutDialogTemplates.js';

const MODEL_ARTWORK_MAP = [
  [/mc-?303|abdrmc303/i, 'roland-mc303.webp'],
  [/pro-?008|pro-?800/i, 'abd-pro008.webp'],
  [/emltr|emulator\s*1|emulator\s*i\b/i, 'emu-emulator1.webp'],
  [/junio|juno-?60/i, 'roland-juno-60.webp'],
  [/juno-?106/i, 'roland-juno-106.webp'],
  [/ms-?2000/i, 'korg-ms2000.webp'],
  [/cz-?101/i, 'casio-cz101.webp'],
  [/mikrovius/i, 'mikrovius.webp'],
  [/abyssmind/i, 'abyssmind.webp'],
  [/dx-?7|abdx7/i, 'yamaha-dx7.webp'],
  [/la-?50|d-?50/i, 'roland-d50.webp'],
  [/d-?70|abdrd70/i, 'roland-d70.webp'],
  [/d-?110|abdrd110/i, 'roland-d110.webp'],
  [/jv-?880|abdrjv880/i, 'roland-jv880.webp'],
  [/mt-?32|cm-?32|abdrmt32/i, 'roland-cm32.webp'],
  [/u-?220|abdru220/i, 'roland-u220.webp'],
  [/abdeep|deepmind|dm-?12/i, 'behringer-deepmind12.webp'],
  [/abdneumodmakr|model\s*maker/i, 'abd-neumodmakr.webp'],
  [/abdmodular|abdaxmodular/i, 'abd-modular.webp'],
  [/abdmcs48|mcs-?48/i, 'abd-mcs48se.webp'],
  [/axionik/i, 'abd-axionikvs.webp'],
  [/abdneural|neuronik/i, 'neuronik.webp'],
  [/mcx-?0x|abdmcx0x/i, 'abd-mcx0x.webp'],
  [/tb-?303/i, 'roland-tb303.webp'],
  [/tr-?808/i, 'roland-tr808.webp'],
  [/tr-?909/i, 'roland-tr909.webp'],
  [/minimoog|minmg/i, 'minimoog.webp'],
  [/s-?7xx/i, 'roland-s7xx.webp'],
];

function resolveDefaultAboutArtwork(options = {}) {
  if (options.imageSrc) return options.imageSrc;
  if (options.faceplateSrc) return options.faceplateSrc;
  const hay = `${options.modelId || ''} ${options.repo || ''} ${options.appName || options.name || ''}`;
  const hit = MODEL_ARTWORK_MAP.find(([re]) => re.test(hay));
  return hit ? `./assets/models/${hit[1]}` : '';
}

export class AboutDialog {
  constructor(options = {}) {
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
      allowPrerelease: false,
      manualUrl: '',
      mode: options.mode ?? options.colorMode ?? options.scheme,
      getJuceBackend: getDefaultJuceBackend,
      ...options,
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
