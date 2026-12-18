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
  ['.abd-ubm-bank-row .abd-ubm-card-title', 132],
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
  let suppressToggleClick = false;
  let suppressTimer = null;
  let activeDragCleanup = null;
  let lastPointerAt = 0;

  const onClick = (e) => {
    if (suppressToggleClick && e.target.closest?.('[data-act="toggle-sidebar"]')) {
      suppressToggleClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const startDrag = (e, mode) => {
    if (e.button !== 0) return;
    const splitter = e.target.closest?.('[data-el="splitter"]');
    if (!splitter) return;
    const fromToggle = Boolean(e.target.closest?.('[data-act="toggle-sidebar"]'));
    const split = el.querySelector('.abd-ubm-split');
    const col = el.querySelector('.abd-ubm-banks-col');
    if (!split) return;
    if (!fromToggle) e.preventDefault();
    activeDragCleanup?.();
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const rectW = col?.getBoundingClientRect?.().width || 0;
    const startW = rectW > 0 ? rectW : (Number(state.sidebarWidth) || computeAutoSidebarWidth(el));
    const events = mode === 'mouse'
      ? { move: 'mousemove', up: 'mouseup', cancel: null }
      : { move: 'pointermove', up: 'pointerup', cancel: 'pointercancel' };
    let dragging = !fromToggle;

    const beginDrag = () => {
      dragging = true;
      if (state.sidebarCollapsed) state.sidebarCollapsed = false;
      split.classList.remove('is-sidebar-collapsed');
      split.classList.add('is-resizing');
      try { splitter.setPointerCapture?.(pointerId); } catch { /* ignore */ }
    };
    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) < 4) return;
        beginDrag();
        suppressToggleClick = true;
      }
      const nextW = Math.min(560, Math.max(180, Math.round(startW + dx)));
      state.sidebarWidth = nextW;
      split.style.setProperty('--ubm-sidebar-w', `${nextW}px`);
    };
    const cleanupDrag = () => {
      split.classList.remove('is-resizing');
      try { if (pointerId != null) splitter.releasePointerCapture?.(pointerId); } catch { /* ignore */ }
      window.removeEventListener(events.move, onMove);
      window.removeEventListener(events.up, onUp);
      if (events.cancel) window.removeEventListener(events.cancel, onUp);
      if (activeDragCleanup === cleanupDrag) activeDragCleanup = null;
    };
    const onUp = () => {
      cleanupDrag();
      if (suppressToggleClick) {
        if (suppressTimer) clearTimeout(suppressTimer);
        suppressTimer = setTimeout(() => { suppressToggleClick = false; suppressTimer = null; }, 0);
      }
    };
    if (dragging) beginDrag();
    activeDragCleanup = cleanupDrag;
    window.addEventListener(events.move, onMove);
    window.addEventListener(events.up, onUp);
    if (events.cancel) window.addEventListener(events.cancel, onUp);
  };
  const onPointerDown = (e) => { lastPointerAt = Date.now(); startDrag(e, 'pointer'); };
  const onMouseDown = (e) => { if (Date.now() - lastPointerAt < 80) return; startDrag(e, 'mouse'); };
  const onDblClick = (e) => {
    const splitter = e.target.closest?.('[data-el="splitter"]');
    if (!splitter || e.target.closest?.('[data-act="toggle-sidebar"]')) return;
    state.sidebarCollapsed = false;
    state.sidebarWidth = 0;
    applySidebarLayout(el, state);
  };
  el.addEventListener('click', onClick, true);
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('mousedown', onMouseDown);
  el.addEventListener('dblclick', onDblClick);
  return () => {
    activeDragCleanup?.();
    if (suppressTimer) { clearTimeout(suppressTimer); suppressTimer = null; }
    el.removeEventListener('click', onClick, true);
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('mousedown', onMouseDown);
    el.removeEventListener('dblclick', onDblClick);
  };
}
