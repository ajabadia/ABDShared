/**
 * @file liveSysExPopout.js
 * @brief Arrastre con clamp de bordes, coordinador LIFO Escape/z-index (WebFrame v2) y modo popout multimonitor.
 * Strictly < 180 lines. 0 #hex/rgb literals.
 */

import { bringToFront, registerFloatingDialog } from '../WebFrame/dialogDragCore.js';
import { escHtml } from '../../Utils/escape.js';
import { SYSEX_ICON_DOCK, SYSEX_ICON_POPOUT } from './liveSysExDom.js';

export function createFloatingInspectorController(inspector) {
  let dragState = null;
  let originalParent = null;
  let originalNextSibling = null;
  let unregisterEsc = null;

  const onPointerMove = (e) => {
    if (!dragState || inspector.isDetached || !inspector.rootEl) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const rectW = dragState.width || inspector.rootEl.offsetWidth || 720;
    const rectH = dragState.height || inspector.rootEl.offsetHeight || 420;
    const margin = 8;
    const newLeft = Math.max(margin, Math.min(Math.max(margin, winW - rectW - margin), dragState.initialLeft + dx));
    const newTop = Math.max(margin, Math.min(Math.max(margin, winH - rectH - margin), dragState.initialTop + dy));
    inspector.rootEl.style.left = `${newLeft}px`;
    inspector.rootEl.style.top = `${newTop}px`;
    inspector.rootEl.style.right = 'auto';
    inspector.rootEl.style.bottom = 'auto';
    inspector.rootEl.style.transform = 'none';
  };

  const onPointerUp = () => {
    dragState = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    }
  };

  const onPointerDown = (e) => {
    if (e.target.closest?.('button') || inspector.isDetached || !inspector.rootEl) return;
    bringToFront(inspector.rootEl, 10020);
    const rect = inspector.rootEl.getBoundingClientRect();
    dragState = { startX: e.clientX, startY: e.clientY, initialLeft: rect.left, initialTop: rect.top, width: rect.width, height: rect.height };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    }
  };

  const clampToViewport = () => {
    const root = inspector.rootEl;
    if (!root || !inspector.options.floating || !inspector.isOpen() || inspector.isDetached) return;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const rect = root.getBoundingClientRect();
    const margin = 8;
    if (root.style.transform === 'none' || root.style.left) {
      const nextL = Math.max(margin, Math.min(Math.max(margin, winW - rect.width - margin), rect.left));
      const nextT = Math.max(margin, Math.min(Math.max(margin, winH - rect.height - margin), rect.top));
      if (nextL !== rect.left || nextT !== rect.top) {
        root.style.left = `${nextL}px`;
        root.style.top = `${nextT}px`;
        root.style.transform = 'none';
      }
    }
  };

  function popout() {
    if (inspector.isDetached || typeof window === 'undefined' || !inspector.rootEl) return inspector;
    const sw = window.screen?.availWidth || 1920;
    const sh = window.screen?.availHeight || 1080;
    const popW = Math.min(960, Math.max(760, sw - 100));
    const popH = Math.min(680, Math.max(500, sh - 120));
    const left = (window.screenX || 0) + Math.max(20, Math.round(((window.outerWidth || 1000) - popW) / 2));
    const top = (window.screenY || 0) + Math.max(20, Math.round(((window.outerHeight || 700) - popH) / 2));

    let extWindow = null;
    try {
      extWindow = window.open('', `ABDSysExPopout_${Date.now()}`, `width=${popW},height=${popH},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`);
    } catch (_) {
      inspector.showFeedback('No se pudo abrir ventana emergente');
      return inspector;
    }
    if (!extWindow) {
      inspector.showFeedback('Ventana emergente bloqueada por el navegador');
      return inspector;
    }

    inspector.externalWindow = extWindow;
    inspector.isDetached = true;
    const extDoc = extWindow.document;
    const themeAttr = document.documentElement?.getAttribute?.('data-theme');
    if (themeAttr && extDoc.documentElement?.setAttribute) extDoc.documentElement.setAttribute('data-theme', themeAttr);
    extDoc.title = `${inspector.options.title || 'Live SysEx Inspector'} — Ventana Externa`;
    extDoc.head.innerHTML = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escHtml(inspector.options.title || 'Live SysEx Inspector')}</title><style>html,body{margin:0;padding:0;width:100%;height:100%;background:var(--color-bg-base,Canvas);color:var(--color-text-main,CanvasText);overflow:auto;font-family:var(--font-sans,sans-serif);}</style>`;

    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      try { extDoc.head.appendChild(node.cloneNode(true)); } catch (_) {}
    });

    originalParent = inspector.rootEl.parentNode;
    originalNextSibling = inspector.rootEl.nextSibling;
    inspector.rootEl.classList.add('sysex-inspector--detached');
    if (inspector.popoutBtnEl) {
      inspector.popoutBtnEl.innerHTML = SYSEX_ICON_DOCK;
      inspector.popoutBtnEl.title = 'Reincorporar al sintetizador (Dock)';
    }
    extDoc.body.appendChild(inspector.rootEl);
    extWindow.addEventListener('beforeunload', () => { if (inspector.isDetached) dock(); });
    inspector.showFeedback('Desacoplado a ventana externa');
    return inspector;
  }

  function dock() {
    if (!inspector.isDetached || !inspector.rootEl) return inspector;
    inspector.isDetached = false;
    if (inspector.externalWindow && !inspector.externalWindow.closed) {
      try { inspector.externalWindow.close(); } catch (_) {}
    }
    inspector.externalWindow = null;
    inspector.rootEl.classList.remove('sysex-inspector--detached');
    if (inspector.popoutBtnEl) {
      inspector.popoutBtnEl.innerHTML = SYSEX_ICON_POPOUT;
      inspector.popoutBtnEl.title = 'Abrir en ventana externa / Desacoplar a otra pantalla';
    }
    if (originalParent) {
      if (originalNextSibling?.parentNode === originalParent) originalParent.insertBefore(inspector.rootEl, originalNextSibling);
      else originalParent.appendChild(inspector.rootEl);
    } else if (typeof document !== 'undefined') {
      document.body.appendChild(inspector.rootEl);
    }
    clampToViewport();
    inspector.showFeedback('Reincorporado al sintetizador');
    return inspector;
  }

  function attach() {
    if (inspector.options.floating && inspector.headerEl) {
      inspector.headerEl.addEventListener('pointerdown', onPointerDown);
      bringToFront(inspector.rootEl, 10020);
      unregisterEsc = registerFloatingDialog(inspector.rootEl, () => {
        if (!inspector.isOpen() || inspector._isByteEditing()) return;
        inspector.hide();
      });
    }
    if (typeof window !== 'undefined') window.addEventListener('resize', clampToViewport);
  }

  function destroy() {
    if (inspector.isDetached) dock();
    unregisterEsc?.();
    unregisterEsc = null;
    if (inspector.headerEl) inspector.headerEl.removeEventListener('pointerdown', onPointerDown);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', clampToViewport);
    }
  }

  return { attach, clampToViewport, popout, dock, bringToFront: () => inspector.rootEl && bringToFront(inspector.rootEl, 10020), destroy };
}
