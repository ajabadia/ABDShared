import { getThemeFamily } from '../Theme/themeCatalog.js';

export function normalizeAboutMode(mode) {
  if (typeof mode !== 'string') return null;
  const norm = mode.trim().toLowerCase();
  return norm === 'light' || norm === 'dark' || norm === 'auto' ? norm : null;
}

export function inferDocumentMode(doc = typeof document !== 'undefined' ? document : null) {
  const attrMode = doc?.documentElement?.getAttribute?.('data-color-mode')
    || doc?.body?.getAttribute?.('data-color-mode');
  if (attrMode === 'light' || attrMode === 'dark') return attrMode;

  const docTheme = doc?.documentElement?.getAttribute?.('data-theme')
    || doc?.body?.getAttribute?.('data-theme')
    || '';
  if (docTheme) {
    const entry = getThemeFamily(docTheme);
    if (entry) {
      return (docTheme === entry.lightId || docTheme === entry.legacyLightAlias) ? 'light' : 'dark';
    }
    if (/(^|-)light$/i.test(docTheme)) return 'light';
    if (/(^|-)dark$/i.test(docTheme)) return 'dark';
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
  }
  return 'dark';
}

export function resolveAboutAppearance({
  theme,
  mode,
  doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  const normMode = normalizeAboutMode(mode);
  const rawTheme = typeof theme === 'string' ? theme.trim() : '';

  if (!rawTheme && !normMode) {
    return { dataTheme: null, colorMode: null };
  }

  const effectiveMode = normMode === 'auto' ? inferDocumentMode(doc) : normMode;
  let dataTheme = null;
  let colorMode = null;

  if (rawTheme) {
    const entry = getThemeFamily(rawTheme);
    if (entry) {
      if (effectiveMode) {
        dataTheme = effectiveMode === 'light' ? entry.lightId : entry.darkId;
        colorMode = effectiveMode;
      } else if (rawTheme === entry.lightId || rawTheme === entry.legacyLightAlias) {
        dataTheme = entry.lightId;
        colorMode = 'light';
      } else if (rawTheme === entry.darkId || rawTheme === entry.legacyDarkAlias) {
        dataTheme = entry.darkId;
        colorMode = 'dark';
      } else {
        const inferred = inferDocumentMode(doc);
        dataTheme = inferred === 'light' ? entry.lightId : entry.darkId;
        colorMode = inferred;
      }
    } else {
      dataTheme = rawTheme;
      colorMode = effectiveMode
        || (/(^|-)light$/i.test(rawTheme) ? 'light' : /(^|-)dark$/i.test(rawTheme) ? 'dark' : null);
    }
  } else {
    const docTheme = doc?.documentElement?.getAttribute?.('data-theme')
      || doc?.body?.getAttribute?.('data-theme')
      || '';
    const entry = getThemeFamily(docTheme);
    dataTheme = entry ? (effectiveMode === 'light' ? entry.lightId : entry.darkId) : effectiveMode;
    colorMode = effectiveMode;
  }

  return { dataTheme, colorMode };
}

export function applyAboutAppearance(el, opts = {}) {
  const resolved = resolveAboutAppearance(opts);
  if (!el) return resolved;

  if (resolved.dataTheme) el.setAttribute('data-theme', resolved.dataTheme);
  else el.removeAttribute('data-theme');

  if (resolved.colorMode) {
    el.setAttribute('data-color-mode', resolved.colorMode);
    if (el.style) el.style.colorScheme = resolved.colorMode;
  } else {
    el.removeAttribute('data-color-mode');
    if (el.style) el.style.removeProperty('color-scheme');
  }

  return resolved;
}
