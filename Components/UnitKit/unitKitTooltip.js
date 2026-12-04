/**
 * ABDShared — Components/UnitKit/unitKitTooltip.js
 * Canonical rich floating technical tooltip for UnitKit controls (`[data-param-id]`).
 * Displays title, live formatted value, NRPN/SysEx/Region/Type metadata, and description.
 * Strictly < 165 lines. Zero hardcoded colors.
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureTooltipElement(className) {
  let el = document.querySelector(`.${className}`);
  if (el) return el;
  el = document.createElement('div');
  el.className = className;
  el.setAttribute('role', 'tooltip');
  document.body.appendChild(el);
  return el;
}

function renderRowsHtml(rows = []) {
  return rows.map((row) => {
    const toneClass = row.tone ? ` is-${escapeHtml(row.tone)}` : '';
    return `<div class="abd-kit-tt-row"><span class="abd-kit-tt-key">${escapeHtml(row.key)}</span><span class="abd-kit-tt-val${toneClass}">${escapeHtml(row.val)}</span></div>`;
  }).join('');
}

function buildTooltipHtml(meta, fallbackId) {
  if (!meta) {
    const title = String(fallbackId || '').replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
    return `<div class="abd-kit-tt-head">${escapeHtml(title.toUpperCase())}</div>`;
  }
  const parts = [`<div class="abd-kit-tt-head">${escapeHtml(meta.title || fallbackId)}</div>`];
  parts.push('<div class="abd-kit-tt-divider"></div>');
  const body = [];
  if (meta.value !== undefined && meta.value !== null && meta.value !== '') {
    body.push(`<div class="abd-kit-tt-row"><span class="abd-kit-tt-key">Value</span><span class="abd-kit-tt-live-val">${escapeHtml(meta.value)}</span></div>`);
  }
  if (Array.isArray(meta.rows) && meta.rows.length > 0) {
    body.push(renderRowsHtml(meta.rows));
  }
  if (meta.description) {
    body.push(`<div class="abd-kit-tt-desc">${escapeHtml(meta.description)}</div>`);
  }
  if (meta.image) {
    parts.push(`<div class="abd-kit-tt-split"><div class="abd-kit-tt-media"><img class="abd-kit-tt-img" src="${escapeHtml(meta.image)}" width="64" height="64" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'abd-kit-tt-placeholder',textContent:'?'}))" /></div><div class="abd-kit-tt-info">${body.join('')}</div></div>`);
  } else {
    parts.push(...body);
  }
  return parts.join('');
}

function positionTooltip(el, clientX, clientY) {
  const pad = 12;
  const rect = el.getBoundingClientRect();
  const w = rect.width || 220;
  const h = rect.height || 120;
  let left = clientX + pad;
  let top = clientY + pad;
  if (left + w > window.innerWidth - 8) left = clientX - w - pad;
  if (top + h > window.innerHeight - 8) top = clientY - h - pad;
  el.style.left = `${Math.max(6, left)}px`;
  el.style.top = `${Math.max(6, top)}px`;
}

export function attachUnitKitTooltip(rootEl, options = {}) {
  if (!rootEl || typeof document === 'undefined') {
    return { updateLive() {}, hide() {}, destroy() {} };
  }
  const className = options.className || 'abd-kit-tooltip';
  const selector = options.selector || '[data-param-id]';
  const getId = typeof options.getId === 'function' ? options.getId : (n) => n.getAttribute('data-param-id');
  const showDelay = Number.isFinite(options.showDelay) ? options.showDelay : 220;
  const hideDelay = Number.isFinite(options.hideDelay) ? options.hideDelay : 120;
  const resolveMeta = typeof options.resolveMeta === 'function' ? options.resolveMeta : () => null;

  let activeParamId = null;
  let activeEl = null;
  let dragging = false;
  let showTimer = null;
  let hideTimer = null;

  const clearTimers = () => {
    if (showTimer) { clearTimeout(showTimer); showTimer = null; }
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
  };

  const reveal = (paramId, x, y) => {
    const el = ensureTooltipElement(className);
    const meta = resolveMeta(paramId);
    el.dataset.paramId = paramId;
    el.innerHTML = buildTooltipHtml(meta, paramId);
    el.classList.add('is-visible');
    positionTooltip(el, x, y);
  };

  const scheduleHide = () => {
    clearTimers();
    hideTimer = setTimeout(() => {
      hideTimer = null;
      if (dragging) return;
      const el = document.querySelector(`.${className}`);
      if (el) el.classList.remove('is-visible');
      activeParamId = null;
      activeEl = null;
    }, hideDelay);
  };

  const onPointerOver = (e) => {
    const target = e.target?.closest?.(selector);
    if (!target || !rootEl.contains(target)) return;
    const pid = getId(target);
    if (!pid) return;
    clearTimers();
    activeEl = target;
    activeParamId = pid;
    const x = e.clientX || 0;
    const y = e.clientY || 0;
    showTimer = setTimeout(() => { showTimer = null; reveal(pid, x, y); }, showDelay);
  };

  const onPointerOut = (e) => {
    if (dragging) return;
    const rel = e.relatedTarget;
    if (activeEl && rel && activeEl.contains(rel)) return;
    const nextCell = rel?.closest?.(selector);
    if (nextCell && rootEl.contains(nextCell) && nextCell === activeEl) return;
    scheduleHide();
  };

  const onPointerDown = (e) => {
    const target = e.target?.closest?.(selector);
    if (!target || !rootEl.contains(target)) return;
    const pid = getId(target);
    if (!pid) return;
    dragging = true;
    activeEl = target;
    activeParamId = pid;
    clearTimers();
    reveal(pid, e.clientX || 0, e.clientY || 0);
  };

  const onDocPointerUp = () => {
    if (!dragging) return;
    dragging = false;
  };

  rootEl.addEventListener('pointerover', onPointerOver);
  rootEl.addEventListener('pointerout', onPointerOut);
  rootEl.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointerup', onDocPointerUp);
  document.addEventListener('pointercancel', onDocPointerUp);

  return {
    updateLive(paramId, formattedValue) {
      if (!paramId) return;
      const el = document.querySelector(`.${className}`);
      if (!el || !el.classList.contains('is-visible') || el.dataset.paramId !== paramId) return;
      const liveNode = el.querySelector('.abd-kit-tt-live-val');
      if (liveNode) liveNode.textContent = String(formattedValue ?? '');
    },
    hide() {
      dragging = false;
      clearTimers();
      const el = document.querySelector(`.${className}`);
      if (el) el.classList.remove('is-visible');
    },
    destroy() {
      clearTimers();
      rootEl.removeEventListener('pointerover', onPointerOver);
      rootEl.removeEventListener('pointerout', onPointerOut);
      rootEl.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onDocPointerUp);
      document.removeEventListener('pointercancel', onDocPointerUp);
      const el = document.querySelector(`.${className}`);
      if (el && el.dataset.paramId === activeParamId) el.classList.remove('is-visible');
    },
  };
}
