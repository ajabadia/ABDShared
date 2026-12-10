import { fetchRemoteUpdateInfo } from './aboutDialogFetch.js';

export function escapeAboutHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function isNewerVersion(remote, local) {
  const splitVer = (v) => {
    const clean = String(v || '').trim().replace(/^v/i, '');
    const dash = clean.indexOf('-');
    const core = dash === -1 ? clean : clean.slice(0, dash);
    const pre = dash === -1 ? '' : clean.slice(dash + 1).trim();
    return { parts: core.split('.').map((n) => parseInt(n, 10) || 0), pre };
  };
  const r = splitVer(remote);
  const l = splitVer(local);
  for (let i = 0; i < Math.max(r.parts.length, l.parts.length); i++) {
    const rv = r.parts[i] || 0;
    const lv = l.parts[i] || 0;
    if (rv !== lv) return rv > lv;
  }
  return !r.pre && Boolean(l.pre);
}

export function resolveAboutLocale(explicitLocale) {
  if (explicitLocale === 'es' || explicitLocale === 'en') return explicitLocale;
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('abdsynths.locale')
        || localStorage.getItem('abd_locale')
        || localStorage.getItem('neumodmakr.locale');
      if (saved === 'es' || saved === 'en') return saved;
    }
    if (typeof document !== 'undefined' && document.documentElement?.lang) {
      const lang = document.documentElement.lang.slice(0, 2).toLowerCase();
      if (lang === 'es' || lang === 'en') return lang;
    }
  } catch { /* ignore */ }
  return 'en';
}

export function parseBackendPayload(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch { return null; }
  }
  return typeof raw === 'object' ? raw : null;
}

export function hasMeaningfulUpdateStatus(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.checkFailed === true || data.isUpdateAvailable === true || data.checked === true) return true;
  return typeof data.latestVersion === 'string' && data.latestVersion.trim().length > 0;
}

export function getDefaultJuceBackend() {
  if (typeof window === 'undefined') return null;
  if (window.__ABD_BRIDGE__) {
    const b = window.__ABD_BRIDGE__;
    return {
      isAbdBridge: true,
      addEventListener: (ev, fn) => b.on?.(ev, fn),
      emitEvent: (ev, payload) => b.callEngine?.(ev, payload ?? {}),
      checkForUpdates: () => b.callEngine?.('checkForUpdates', {}),
      getUpdateStatus: () => b.callEngine?.('getUpdateStatus', {}),
      openBrowserUrl: (url) => b.callEngine?.('openBrowserUrl', { url }),
    };
  }
  return window.getJuceBackend ? window.getJuceBackend() : null;
}

export function queryBackendUpdateStatus(backend, onResult) {
  if (!backend || typeof backend.getUpdateStatus !== 'function') return;
  try {
    const handle = (raw) => {
      const parsed = parseBackendPayload(raw);
      if (hasMeaningfulUpdateStatus(parsed)) onResult(parsed);
    };
    const res = backend.getUpdateStatus();
    if (res && typeof res.then === 'function') res.then(handle).catch(() => {});
    else handle(res);
  } catch { /* ignore */ }
}

export function bindDownloadClick(downloadBtn, getBackend) {
  if (!downloadBtn) return;
  downloadBtn.onclick = (e) => {
    const backend = getBackend?.();
    if (backend && typeof backend.openBrowserUrl === 'function') {
      e.preventDefault();
      backend.openBrowserUrl(downloadBtn.href);
    } else if (backend && typeof backend.emitEvent === 'function') {
      e.preventDefault();
      backend.emitEvent('openBrowserUrl', { url: downloadBtn.href });
    }
  };
}

export function bindAboutDialogListeners(dialog) {
  const onCheck = () => dialog.checkForUpdates();
  const checkBtn = dialog.rootEl?.querySelector('.abd-btn-check-updates');
  checkBtn?.addEventListener('click', onCheck);
  dialog.retryBtn?.addEventListener('click', onCheck);

  const onBackendResult = (raw) => { const p = parseBackendPayload(raw) || raw; if (p) dialog.renderUpdateResult(p); };
  const backend = dialog.options.getJuceBackend?.();
  const token = backend?.addEventListener?.('updateCheckResult', onBackendResult) ?? null;
  const onWinResult = (e) => { if (e?.detail) dialog.renderUpdateResult(e.detail); };
  if (typeof window !== 'undefined') window.addEventListener('updateCheckResult', onWinResult);

  return () => {
    checkBtn?.removeEventListener('click', onCheck);
    dialog.retryBtn?.removeEventListener('click', onCheck);
    if (typeof window !== 'undefined') window.removeEventListener('updateCheckResult', onWinResult);
    if (typeof token === 'function') token();
    else if (backend?.removeEventListener) {
      if (token !== null && token !== undefined) backend.removeEventListener(token);
      else backend.removeEventListener('updateCheckResult', onBackendResult);
    }
  };
}

export function clearAboutResultTimeout(dialog) {
  if (dialog.resultTimeout) { clearTimeout(dialog.resultTimeout); dialog.resultTimeout = null; }
}

export function armAboutResultTimeout(dialog, ms) {
  clearAboutResultTimeout(dialog);
  dialog.resultTimeout = setTimeout(() => {
    dialog.resultTimeout = null;
    if (dialog.isChecking) dialog.renderUpdateError('timeout');
  }, ms);
}

export function startUpdateCheck({ options, onResult, onError, armTimeout }) {
  const backend = options.getJuceBackend?.();
  if (backend && typeof backend.checkForUpdates === 'function') {
    const res = backend.checkForUpdates();
    armTimeout(options.backendResultTimeoutMs ?? 15000);
    if (res && typeof res.then === 'function') {
      res.then((raw) => {
        const parsed = parseBackendPayload(raw);
        if (hasMeaningfulUpdateStatus(parsed)) onResult(parsed);
        else if (backend.isAbdBridge && (!parsed || Object.keys(parsed).length === 0 || parsed.unsupported || parsed.handled === false) && typeof fetch === 'function') {
          fetchRemoteUpdateInfo({ options, onResult, onError, isNewerVersion });
        }
      }).catch(() => {});
    }
    return;
  }
  if (typeof fetch !== 'function') {
    if (backend && typeof backend.emitEvent === 'function') {
      backend.emitEvent('checkForUpdates', {});
      armTimeout(options.backendResultTimeoutMs ?? 15000);
      return;
    }
    onError('unsupported');
    return;
  }
  fetchRemoteUpdateInfo({ options, onResult, onError, isNewerVersion });
}
