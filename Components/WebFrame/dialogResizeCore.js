/**
 * ABDShared — Components/WebFrame/dialogResizeCore.js
 * Universal pointer-based resize controller (right, bottom, bottom-right corner)
 * for modal and modeless dialogs. Strictly < 100 lines.
 */

import { bringToFront } from './dialogDragCore.js';

export function attachDialogResize(dialog, opts = {}) {
  if (!dialog || dialog.querySelector(':scope > .abd-modal-resize')) return () => {};

  let activeCleanup = null;

  const makeHandle = (cls, mode) => {
    const h = document.createElement('div');
    h.className = `abd-modal-resize ${cls}`;
    h.dataset.resizeDir = mode;
    h.setAttribute('aria-hidden', 'true');

    h.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      bringToFront(dialog, opts.baseZIndex || 10020);
      const rect = dialog.getBoundingClientRect();
      if (!dialog.dataset.abdInitW && rect.width > 0) dialog.dataset.abdInitW = String(Math.round(rect.width));
      if (!dialog.dataset.abdInitH && rect.height > 0) dialog.dataset.abdInitH = String(Math.round(rect.height));
      const initW = Number(dialog.dataset.abdInitW) || rect.width || 320;
      const initH = Number(dialog.dataset.abdInitH) || rect.height || 200;

      const cs = typeof getComputedStyle === 'function' ? getComputedStyle(dialog) : null;
      const cssMinW = cs ? parseFloat(cs.minWidth) || 0 : 0;
      const cssMinH = cs ? parseFloat(cs.minHeight) || 0 : 0;
      const minW = Math.max(cssMinW, typeof opts.minWidth === 'number' ? opts.minWidth : Math.round(initW * 0.25));
      const minH = Math.max(cssMinH, typeof opts.minHeight === 'number' ? opts.minHeight : Math.round(initH * 0.25));
      const sx = e.clientX;
      const sy = e.clientY;

      dialog.style.position = 'fixed';
      dialog.style.inset = 'auto';
      dialog.style.transform = 'none';
      dialog.style.margin = '0';
      dialog.style.left = `${Math.round(rect.left)}px`;
      dialog.style.top = `${Math.round(rect.top)}px`;
      dialog.style.maxWidth = 'none';
      dialog.style.maxHeight = 'none';
      dialog.style.width = `${Math.round(rect.width)}px`;
      dialog.style.height = `${Math.round(rect.height)}px`;
      dialog.classList.add('is-resizing');

      h.setPointerCapture?.(e.pointerId);

      const onMove = (ev) => {
        const vw = window.innerWidth || 1024;
        const vh = window.innerHeight || 768;
        const capW = typeof opts.maxWidth === 'number' ? opts.maxWidth : Math.round(vw * 0.9);
        const capH = typeof opts.maxHeight === 'number' ? opts.maxHeight : Math.round(vh * 0.9);

        if (mode === 'r' || mode === 'br') {
          let nextW = rect.width + (ev.clientX - sx);
          const maxW = opts.clampToWindow !== false ? Math.max(minW, Math.min(capW, vw - rect.left - 4)) : Math.max(minW, capW);
          nextW = Math.min(maxW, nextW);
          dialog.style.width = `${Math.round(Math.max(minW, nextW))}px`;
        }
        if (mode === 'b' || mode === 'br') {
          let nextH = rect.height + (ev.clientY - sy);
          const maxH = opts.clampToWindow !== false ? Math.max(minH, Math.min(capH, vh - rect.top - 4)) : Math.max(minH, capH);
          nextH = Math.min(maxH, nextH);
          dialog.style.height = `${Math.round(Math.max(minH, nextH))}px`;
        }
        opts.onResize?.(parseFloat(dialog.style.width), parseFloat(dialog.style.height));
      };

      const onUp = (ev) => {
        dialog.classList.remove('is-resizing');
        try { h.releasePointerCapture?.(ev?.pointerId ?? e.pointerId); } catch (_) {}
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        activeCleanup = null;
        opts.onResizeEnd?.(parseFloat(dialog.style.width), parseFloat(dialog.style.height));
      };

      activeCleanup = onUp;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    dialog.appendChild(h);
    return h;
  };

  const handles = [
    makeHandle('abd-modal-resize--r', 'r'),
    makeHandle('abd-modal-resize--b', 'b'),
    makeHandle('abd-modal-resize--br', 'br'),
  ];

  return () => {
    activeCleanup?.();
    handles.forEach((h) => h.remove());
  };
}
