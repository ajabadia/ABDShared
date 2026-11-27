/**
 * ABDShared — Components/WebFrame/dragCore.js
 * Universal pointer-based drag controller and z-index elevation for modeless floating dialogs.
 * Strict line limit: < 120 lines. Zero external dependencies.
 */

let topModalZIndex = 10000;

export function bringToFront(dialog, baseZ = 10000) {
  if (!dialog) return;
  topModalZIndex = Math.max(topModalZIndex + 1, baseZ + 1);
  dialog.style.zIndex = String(topModalZIndex);
}

export function attachDialogDrag(dialog, handle, opts = {}) {
  if (!dialog || !handle) return;
  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;

  handle.style.cursor = 'grab';
  handle.style.userSelect = 'none';
  handle.style.touchAction = 'none';

  function onPointerDown(e) {
    if (e.button !== 0) return;
    const target = e.target;
    if (target && target.closest('button, input, select, textarea, a, [data-no-drag]')) return;

    isDragging = true;
    handle.style.cursor = 'grabbing';
    dialog.classList.add('is-dragging');
    bringToFront(dialog, opts.baseZIndex || 10000);

    const rect = dialog.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    initialLeft = rect.left;
    initialTop = rect.top;

    dialog.style.position = 'fixed';
    dialog.style.margin = '0';
    dialog.style.left = `${initialLeft}px`;
    dialog.style.top = `${initialTop}px`;
    dialog.style.bottom = 'auto';
    dialog.style.right = 'auto';

    handle.setPointerCapture?.(e.pointerId);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    let nextLeft = initialLeft + dx;
    let nextTop = initialTop + dy;

    if (opts.clampToWindow !== false) {
      const minVisible = 40;
      const maxLeft = (window.innerWidth || 1024) - minVisible;
      const maxTop = (window.innerHeight || 768) - minVisible;
      nextLeft = Math.max(-dialog.offsetWidth + minVisible, Math.min(nextLeft, maxLeft));
      nextTop = Math.max(0, Math.min(nextTop, maxTop));
    }

    dialog.style.left = `${Math.round(nextLeft)}px`;
    dialog.style.top = `${Math.round(nextTop)}px`;
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    handle.style.cursor = 'grab';
    dialog.classList.remove('is-dragging');
    try { handle.releasePointerCapture?.(e.pointerId); } catch (_) {}
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    opts.onDragEnd?.(parseFloat(dialog.style.left), parseFloat(dialog.style.top));
  }

  handle.addEventListener('pointerdown', onPointerDown);
  return () => {
    handle.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  };
}
