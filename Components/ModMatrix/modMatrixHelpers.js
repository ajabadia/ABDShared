/**
 * ABDShared — Components/ModMatrix/modMatrixHelpers.js
 * Normalization (aseptic [-1,+1] amount + configurable depthRange), liveness, compacting & chrome.
 * Strictly < 150 lines. 0 hardcoded hex/rgb/rgba colors.
 */

export const CATEGORY_TOKEN = {
  none: 'var(--color-text-dim)',
  lfo: 'var(--accent-teal, var(--color-accent-2, var(--color-accent)))',
  envelope: 'var(--accent-green, var(--color-success, var(--color-accent)))',
  performance: 'var(--accent-blue, var(--color-info, var(--color-accent)))',
  pedal: 'var(--accent-blue, var(--color-info, var(--color-accent)))',
  osc: 'var(--accent-blue, var(--color-info, var(--color-accent)))',
  filter: 'var(--accent-pink, var(--color-danger, var(--color-accent)))',
  voice: 'var(--accent-pink, var(--color-danger, var(--color-accent)))',
  fx: 'var(--accent-red, var(--color-danger, var(--color-accent)))',
  other: 'var(--color-gold, var(--color-warning, var(--color-accent)))',
};

export function resolveEntryCategory(entry) {
  if (typeof entry?.category === 'string' && entry.category) return entry.category;
  const lbl = String(entry?.label || '');
  if (/^(none|off)$/i.test(lbl)) return 'none';
  if (/lfo/i.test(lbl)) return 'lfo';
  if (/vcf|filter|cutoff|res|hp\s?freq/i.test(lbl)) return 'filter';
  if (/osc|pitch|pwm|tmod|porta/i.test(lbl)) return 'osc';
  if (/env|vca|pan|attack|decay|sus|rel/i.test(lbl)) return 'envelope';
  if (/^fx\b|mod\s*\d/i.test(lbl)) return 'fx';
  return 'other';
}

export const categoryToken = (category) => CATEGORY_TOKEN[category] ?? CATEGORY_TOKEN.other;
const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

export function resolveDepthRange(depthMode = 'unit', depthRange = null) {
  if (depthRange && typeof depthRange === 'object' && Number.isFinite(depthRange.min) && Number.isFinite(depthRange.max)) {
    const step = Number.isFinite(depthRange.step) ? depthRange.step : 1;
    return { min: depthRange.min, max: depthRange.max, step, integer: Number.isInteger(depthRange.min) && Number.isInteger(depthRange.max) && Number.isInteger(step) };
  }
  if (depthMode === 'bipolar128') return { min: -128, max: 127, step: 1, integer: true };
  if (depthMode === 'bipolar63') return { min: -63, max: 63, step: 1, integer: true };
  return { min: -1, max: 1, step: 0.01, integer: false };
}

export function normalizeRoute(route = {}, depthMode = 'unit', depthRange = null) {
  const source = Number(route?.source) || 0;
  const destination = Number(route?.destination) || 0;
  const range = resolveDepthRange(depthMode, depthRange);
  const negSpan = Math.abs(range.min) || 1;
  const posSpan = Math.abs(range.max) || 1;

  if (range.integer && route?.depth !== undefined && route?.depth !== null) {
    const depth = clamp(Math.round(Number(route.depth) || 0), range.min, range.max);
    const amount = depth >= 0 ? depth / posSpan : depth / negSpan;
    return { source, destination, amount, depth };
  }
  const rawAmt = route?.amount ?? (route?.depth !== undefined ? (() => { const d = Number(route.depth) || 0; return d >= 0 ? d / posSpan : d / negSpan; })() : 0);
  const amount = Number.isFinite(Number(rawAmt)) ? Number(rawAmt) : 0;
  const depth = range.integer
    ? clamp(Math.round(amount >= 0 ? amount * posSpan : amount * negSpan), range.min, range.max)
    : clamp(amount, -1, 1);
  return { source, destination, amount, depth };
}

export function isRouteLive(route, sources = [], destinations = []) {
  if (!route) return false;
  const srcIdx = Number(route.source) || 0;
  const dstIdx = Number(route.destination) || 0;
  const srcEntry = sources[srcIdx];
  const dstEntry = destinations[dstIdx];
  const sourceInert = srcEntry ? srcEntry.category === 'none' : false;
  const dstNone = dstEntry?.label === 'Off' || dstEntry?.label === 'None';
  const destInert = dstEntry ? dstEntry.category === 'none' || (dstNone && (dstIdx === 0 || dstEntry.parameterId === null)) : false;
  return !sourceInert && !destInert && Number(route.amount) !== 0;
}

export function formatAmountValue(value) {
  if (!Number.isFinite(value) || value === 0) return '0';
  return value < 0.01 ? value.toFixed(3) : value.toFixed(2);
}

export function formatModAmount(route = {}, depthMode = 'unit', depthRange = null) {
  const range = resolveDepthRange(depthMode, depthRange);
  if (range.integer) {
    const d = Number(route?.depth) || 0;
    return d > 0 ? `+${d}` : String(d);
  }
  const amount = Number(route?.amount) || 0;
  return (amount < 0 ? '−' : '') + formatAmountValue(Math.abs(amount));
}

export function describeRoute(sourceEntry, destinationEntry, route, depthMode = 'unit', depthRange = null) {
  const from = sourceEntry?.label ?? `Fuente ${route?.source ?? 0}`;
  const to = destinationEntry?.label ?? `Destino ${route?.destination ?? 0}`;
  const range = resolveDepthRange(depthMode, depthRange);
  const amtText = range.integer
    ? formatModAmount(route, depthMode, depthRange)
    : `${(route?.amount ?? 0) < 0 ? '−' : '+'}${formatAmountValue(Math.abs(route?.amount ?? 0))}`;
  return `${from} → ${to}  ${amtText}`;
}

export function compactRoutes(routes = [], slotCount = 8, sources = [], destinations = [], depthMode = 'unit', depthRange = null) {
  const normalized = Array.from({ length: slotCount }, (_, i) => normalizeRoute(routes[i], depthMode, depthRange));
  const live = normalized.filter((r) => isRouteLive(r, sources, destinations));
  const blanks = Array.from({ length: Math.max(0, slotCount - live.length) }, () => ({ source: 0, destination: 0, amount: 0, depth: 0 }));
  return [...live, ...blanks];
}

export function makeMatrixBtn(cls, label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `abd-mod-btn ${cls}`;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function buildMatrixChrome({ locale, showGraphToggle, showCompact, showReset, pageCount, onViewMode, onCompact, onReset, onPage }) {
  const es = locale === 'es';
  const header = document.createElement('div');
  header.className = 'mod-matrix__header';
  const countElement = document.createElement('span');
  countElement.className = 'mod-matrix__count';
  const actions = document.createElement('div');
  actions.className = 'mod-matrix__actions';
  let viewBtns = [];
  if (showGraphToggle) {
    const toggle = document.createElement('div');
    toggle.className = 'mod-matrix__view-toggle';
    viewBtns = ['list', 'graph'].map((mode) => {
      const b = makeMatrixBtn('mod-matrix__view-btn', mode === 'list' ? (es ? 'Lista' : 'List') : (es ? 'Grafo' : 'Graph'), () => onViewMode(mode));
      b.dataset.view = mode;
      toggle.appendChild(b);
      return b;
    });
    actions.appendChild(toggle);
  }
  const compactButton = showCompact ? makeMatrixBtn('mod-matrix__compact', es ? 'Compactar' : 'Compact', onCompact) : null;
  if (compactButton) actions.appendChild(compactButton);
  const resetButton = showReset ? makeMatrixBtn('mod-matrix__reset', 'Reset', onReset) : null;
  if (resetButton) { resetButton.dataset.el = 'mod-reset'; actions.appendChild(resetButton); }
  header.append(countElement, actions);

  let pagesElement = null;
  const pageButtons = [];
  if (pageCount > 1) {
    pagesElement = document.createElement('div');
    pagesElement.className = 'mod-matrix__pages';
    for (let p = 0; p < pageCount; p++) {
      const btn = makeMatrixBtn('mod-matrix__page-btn', `B${p + 1}`, () => onPage(p));
      btn.dataset.page = String(p);
      pagesElement.appendChild(btn);
      pageButtons.push(btn);
    }
  }
  return { header, countElement, viewBtns, compactButton, resetButton, pagesElement, pageButtons };
}

export function buildMatrixColHead(locale) {
  const es = locale === 'es';
  const head = document.createElement('div');
  head.className = 'mod-matrix__colhead';
  head.setAttribute('aria-hidden', 'true');
  const labels = es ? ['#', 'Fuente', 'Prof.', 'Destino', 'Estado'] : ['#', 'Source', 'Depth', 'Destination', 'State'];
  for (const text of labels) {
    const span = document.createElement('span');
    span.textContent = text;
    head.appendChild(span);
  }
  return head;
}
