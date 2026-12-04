/**
 * @file AboutDialog.js
 * @brief Modal de diálogo "About..." universal para la suite ABDSynths.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import {
  armAboutResultTimeout,
  bindAboutDialogListeners,
  clearAboutResultTimeout,
  getDefaultJuceBackend,
  queryBackendUpdateStatus,
  startUpdateCheck,
} from './aboutDialogUpdater.js';
import {
  buildSplitAboutHtml,
  buildStandardAboutHtml,
  cacheAboutDomRefs,
  hideAboutActions,
  paintAboutUpdateError,
  paintAboutUpdateResult,
} from './aboutDialogTemplates.js';

const EN_UPDATE_DICT = {
  newVersionAvailable: 'New version available: {version}',
  downloadVersion: 'DOWNLOAD {version}',
  upToDate: 'You are running the latest version.',
  updateCheckTimeout: 'The update check timed out. Check your connection and retry.',
  updateCheckFailed: 'Could not check for updates. Check your connection and retry.',
  retryCheck: 'RETRY',
};

export class AboutDialog {
  constructor(options = {}) {
    this.options = {
      id: 'abd-about-dialog',
      appName: 'ABDAudioLab',
      category: 'ABD SYNTHS • HARDWARE PROFILING LAB',
      subtitle: 'Universal Hardware Profiling & DSP Synthesis Suite',
      description: 'Audio DSP Synthesizer Suite by ABD.',
      details: 'DSP Engine: Farina Sine Sweep • Wiener-Hammerstein LNL • SIMD Splines • NAM / RTNeural',
      copyright: '© 2026 ABD Synths',
      version: '2.1.0',
      buildNumber: '',
      buildDate: '',
      imageSrc: '',
      statusText: 'All Systems Nominal',
      repo: 'ajabadia/ABDSynths',
      manualUrl: 'https://github.com/ajabadia/ABDSynths',
      getJuceBackend: getDefaultJuceBackend,
      ...options,
    };

    this.shell = null;
    this.rootEl = null;
    this.boxEl = null;
    this.statusEl = null;
    this.actionEl = null;
    this.downloadBtn = null;
    this.versionTextEl = null;
    this.isChecking = false;
    this.resultTimeout = null;

    this._mount();
    bindAboutDialogListeners(this);
  }

  _mount() {
    document.getElementById(this.options.id)?.remove();
    const buildStr = this.options.buildNumber ? `Build ${this.options.buildNumber}` : '';
    const dateStr = this.options.buildDate ? `(${this.options.buildDate})` : '';
    const buildFull = [buildStr, dateStr].filter(Boolean).join(' ');
    const fullVer = this.options.version.startsWith('v') ? this.options.version : `v${this.options.version}`;

    this.shell = createModalDialog({
      id: this.options.id,
      className: this.options.imageSrc ? 'abd-about-dialog abd-about-dialog--split' : 'abd-about-dialog',
      badge: this.options.category || 'ABOUT',
      title: this.options.appName,
      subtitle: fullVer,
      size: this.options.imageSrc ? 'md' : 'sm',
      mode: 'modal',
      closedby: 'any',
      onClose: () => {
        if (typeof this.options.onClose === 'function') this.options.onClose();
      },
    });
    this.rootEl = this.shell.dialog;
    this.shell.setContent(this.options.imageSrc
      ? buildSplitAboutHtml(this.options, fullVer, buildFull)
      : buildStandardAboutHtml({
          appName: this.options.appName,
          subtitle: this.options.subtitle,
          description: this.options.description,
          buildStr,
          fullVer,
        }));
    cacheAboutDomRefs(this);
  }

  open() {
    this.shell?.open();
    this.queryUpdateStatus();
  }

  close() {
    this.shell?.close();
  }

  queryUpdateStatus() {
    queryBackendUpdateStatus(this.options.getJuceBackend?.(), (data) => this.renderUpdateResult(data));
  }

  checkForUpdates() {
    if (this.isChecking) return;
    this.isChecking = true;
    clearAboutResultTimeout(this);
    if (this.statusEl) {
      this.statusEl.className = 'about-update-status abd-about-status warning';
      this.statusEl.textContent = 'Checking for updates...';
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
    paintAboutUpdateResult(this, data, EN_UPDATE_DICT);
  }

  renderUpdateError(reason = 'network') {
    paintAboutUpdateError(this, reason, EN_UPDATE_DICT);
  }

  destroy() {
    clearAboutResultTimeout(this);
    this.shell?.destroy();
    this.shell = null;
  }
}

export function createAboutDialog(options) {
  return new AboutDialog(options);
}
