import { SHARED_EN } from '../I18n/locales/en.js';
import { SHARED_ES } from '../I18n/locales/es.js';
import { resolveAboutLocale } from './aboutDialogUpdater.js';

export function getAboutDict(locale) {
  return resolveAboutLocale(locale) === 'es' ? SHARED_ES.aboutDialog : SHARED_EN.aboutDialog;
}

export function buildAboutTexts(options, dict) {
  const isEs = resolveAboutLocale(options.locale) === 'es';
  const pick = (enKey, esKey) => (isEs && options[esKey] ? options[esKey] : (options[enKey] || ''));
  const buildNum = options.buildNumber ? `${dict.buildPrefix}${options.buildNumber}` : '';
  const dateStr = options.buildDate ? `(${options.buildDate})` : '';
  const buildLine = [buildNum, dateStr].filter(Boolean).join(' ') || pick('buildInfo', 'buildInfoEs');
  const rawVer = String(options.version || '1.0.0');
  const fullVer = rawVer.startsWith('v') ? rawVer : `v${rawVer}`;
  const metaText = [options.author, options.copyright].filter(Boolean).join(' • ');
  return {
    fullVer,
    buildLine,
    metaText,
    category: pick('category', 'categoryEs'),
    subtitle: pick('subtitle', 'subtitleEs'),
    description: pick('description', 'descriptionEs'),
    details: pick('details', 'detailsEs'),
    statusText: pick('statusText', 'statusTextEs'),
  };
}

export function applyAboutLocaleToDom(dialog, dict, txt) {
  if (!dialog.rootEl) return;
  const set = (sel, val, toggleHidden = false) => {
    const el = dialog.rootEl.querySelector(sel);
    if (!el) return;
    el.textContent = val;
    if (toggleHidden) el.hidden = !val;
  };
  dialog.shell?.setBadge?.(txt.category || dict.badge || 'ABOUT');
  if (dialog.shell?.closeBtn) {
    dialog.shell.closeBtn.setAttribute('aria-label', dict.close);
    dialog.shell.closeBtn.title = dict.close;
  }
  set('.abd-about-category', txt.category, true);
  set('.abd-about-sub', txt.subtitle, true);
  set('.abd-about-desc', txt.description, true);
  set('.abd-about-details', txt.details, true);
  set('.abd-about-build', txt.buildLine, true);
  set('.abd-about-build-inline', txt.buildLine ? ` • ${txt.buildLine}` : '');
  set('.about-update-label', dict.versionLabel);
  set('.abd-btn-check-updates', dict.checkForUpdates);
  if (dialog.retryBtn) dialog.retryBtn.textContent = dialog.options.retryLabel || dict.retryCheck;
  if (dialog.isChecking && dialog.statusEl) dialog.statusEl.textContent = dict.checkingUpdates;
  else if (dialog.updateErrorReason) dialog.renderUpdateError(dialog.updateErrorReason);
  else if (dialog.lastUpdateData) dialog.renderUpdateResult(dialog.lastUpdateData);
  else if (dialog.statusEl && txt.statusText) dialog.statusEl.textContent = txt.statusText;
}
