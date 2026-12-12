/**
 * @file sidebarSplitter.js
 * @brief Ajuste automático al nombre más largo, colapso lateral, resaltado de búsqueda y redimensionado manual.
 */

import { escHtml } from '../../Utils/escape.js';

export function highlightMatch(text, query) {
  const raw = String(text ?? '');
  const q = String(query || '').trim();
  if (!q) return escHtml(raw);
  const low = raw.toLowerCase();
  const ql = q.toLowerCase();
  let out = '';
  let pos = 0;
  let idx = low.indexOf(ql, pos);
  while (idx !== -1) {
    if (idx > pos) out += escHtml(raw.slice(pos, idx));
    out += `<mark class="abd-ubm-hl">${escHtml(raw.slice(idx, idx + ql.length))}</mark>`;
    pos = idx + ql.length;
    idx = low.indexOf(ql, pos);
  }
  return pos < raw.length ? out + escHtml(raw.slice(pos)) : out;
}

const INDENT_SELECTORS = [
  ['.abd-ubm-tree-brand-btn', 44],
  ['.abd-ubm-tree-item', 58],
  ['.abd-ubm-tree-bank', 64],
];

export function computeAutoSidebarWidth(rootEl, { min = 210, max = 440 } = {}) {
  if (!rootEl?.querySelectorAll) return min;
  let maxNeeded = min;
  for (const [sel, indent] of INDENT_SELECTORS) {
    for (const el of rootEl.querySelectorAll(sel)) {
      const txt = String(el.textContent || '').trim();
      const est = Math.round(txt.length * 7.2 + indent);
      const sw = Number(el.scrollWidth) || 0;
      const cw = Number(el.clientWidth) || 0;
      const measured = sw > cw && sw > 0 ? sw + indent : est;
      if (measured > maxNeeded) maxNeeded = measured;
    }
  }
  return Math.min(max, Math.max(min, Math.ceil(maxNeeded)));
}

export function captureSearchFocus(rootEl) {
  if (typeof document === 'undefined' || !rootEl) return null;
  const active = document.activeElement;
  if (!active || !rootEl.contains(active)) return null;
  const sel = active.matches?.('[data-el="preset-search"]') ? '[data-el="preset-search"]' : (active.matches?.('[data-el="search"]') ? '[data-el="search"]' : '');
  if (!sel) return null;
  return { sel, start: active.selectionStart ?? null, end: active.selectionEnd ?? null, dir: active.selectionDirection || 'none' };
}

export function applySidebarLayout(rootEl, state, focusSnap = null) {
  const split = rootEl?.querySelector?.('.abd-ubm-split');
  if (!split) return 0;
  const collapsed = Boolean(state?.sidebarCollapsed);
  split.classList.toggle('is-sidebar-collapsed', collapsed);
  let w = 0;
  if (!collapsed) {
    w = Number(state?.sidebarWidth) > 0 ? Number(state.sidebarWidth) : computeAutoSidebarWidth(rootEl);
    split.style.setProperty('--ubm-sidebar-w', `${w}px`);
  }
  if (focusSnap?.sel) {
    const inp = rootEl.querySelector(focusSnap.sel);
    if (inp) {
      inp.focus({ preventScroll: true });
      try {
        if (focusSnap.start !== null) inp.setSelectionRange(focusSnap.start, focusSnap.end, focusSnap.dir);
      } catch { /* ignore unsupported input types */ }
    }
  }
  return w;
}

export function bindSidebarSplitter(view) {
  const { el, state } = view;
  el.addEventListener('mousedown', (e) => {
    const splitter = e.target.closest?.('[data-el="splitter"]');
    if (!splitter || e.target.closest?.('[data-act="toggle-sidebar"]')) return;
    e.preventDefault();
    const split = el.querySelector('.abd-ubm-split');
    const col = el.querySelector('.abd-ubm-banks-col');
    if (!split) return;
    if (state.sidebarCollapsed) state.sidebarCollapsed = false;
    split.classList.remove('is-sidebar-collapsed');
    split.classList.add('is-resizing');
    const startX = e.clientX;
    const rectW = col?.getBoundingClientRect?.().width || 0;
    const startW = rectW > 0 ? rectW : (Number(state.sidebarWidth) || computeAutoSidebarWidth(el));

    const onMove = (ev) => {
      const nextW = Math.min(560, Math.max(180, Math.round(startW + (ev.clientX - startX))));
      state.sidebarWidth = nextW;
      split.style.setProperty('--ubm-sidebar-w', `${nextW}px`);
    };
    const onUp = () => {
      split.classList.remove('is-resizing');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  el.addEventListener('dblclick', (e) => {
    const splitter = e.target.closest?.('[data-el="splitter"]');
    if (!splitter || e.target.closest?.('[data-act="toggle-sidebar"]')) return;
    state.sidebarCollapsed = false;
    state.sidebarWidth = 0;
    applySidebarLayout(el, state);
  });
}
