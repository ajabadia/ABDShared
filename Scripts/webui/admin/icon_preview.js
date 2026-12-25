/**
 * @file icon_preview.js
 * @brief Ficha flotante ampliada al pasar el ratón por cualquier [data-preview-icon] (< 75 líneas).
 */

const STYLE_ID = 'abd-icon-preview-css';

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = [
    '.abd-icard{position:fixed;z-index:9999;pointer-events:none;width:276px;padding:12px;border-radius:10px;',
    'border:1px solid var(--color-panel-border-strong,var(--color-accent));',
    'background:var(--color-panel-surface-elevated,var(--color-panel-surface));',
    'box-shadow:var(--shadow-elevation-3,0 16px 36px currentColor);display:flex;flex-direction:column;gap:8px}',
    '.abd-icard[hidden]{display:none}',
    '.abd-icard__img{width:250px;height:236px;object-fit:contain;border-radius:8px;',
    'background:var(--color-bg-base);border:1px solid var(--color-panel-border);padding:8px}',
    '.abd-icard__title{font-size:1rem;font-weight:700;color:var(--color-text-main);line-height:1.2}',
    '.abd-icard__sub{font-size:.82rem;color:var(--color-text-muted);line-height:1.3}',
    '.abd-icard__meta{font-size:.74rem;font-family:var(--font-mono,monospace);color:var(--color-accent);word-break:break-all}',
  ].join('');
  document.head.appendChild(st);
}

export function installIconHoverPreview() {
  injectStyles();
  const card = document.createElement('aside');
  card.className = 'abd-icard';
  card.hidden = true;
  const img = document.createElement('img');
  img.className = 'abd-icard__img';
  img.alt = '';
  img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const title = document.createElement('div');
  title.className = 'abd-icard__title';
  const sub = document.createElement('div');
  sub.className = 'abd-icard__sub';
  const meta = document.createElement('div');
  meta.className = 'abd-icard__meta';
  card.append(img, title, sub, meta);
  document.body.appendChild(card);

  const place = (ev) => {
    const pad = 16;
    const cw = 276;
    const ch = card.offsetHeight || 330;
    const x = ev.clientX + 20 + cw + pad > window.innerWidth ? Math.max(pad, ev.clientX - cw - 16) : ev.clientX + 20;
    const y = ev.clientY + 14 + ch + pad > window.innerHeight ? Math.max(pad, window.innerHeight - ch - pad) : ev.clientY + 14;
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
  };

  const show = (el, ev) => {
    img.src = el.dataset.previewIcon || '';
    title.textContent = el.dataset.previewTitle || '';
    sub.textContent = el.dataset.previewSub || '';
    sub.hidden = !sub.textContent;
    meta.textContent = el.dataset.previewMeta || '';
    card.hidden = false;
    if (ev && typeof ev.clientX === 'number') place(ev);
    else {
      const r = el.getBoundingClientRect();
      place({ clientX: r.right, clientY: r.top });
    }
  };

  document.addEventListener('mouseover', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-preview-icon]') : null;
    if (t) show(t, ev);
  });
  document.addEventListener('mousemove', (ev) => { if (!card.hidden) place(ev); });
  document.addEventListener('mouseout', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-preview-icon]') : null;
    if (t && (!ev.relatedTarget || !t.contains(ev.relatedTarget))) card.hidden = true;
  });
  document.addEventListener('focusin', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-preview-icon]') : null;
    if (t) show(t, null);
  });
  document.addEventListener('focusout', () => { card.hidden = true; });
}
