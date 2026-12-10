/**
 * ABDShared — Components/WebFrame/dialogDragCore.js
 * Universal pointer-based drag controller, shared z-index stack, LIFO Escape coordinator,
 * and closedby light-dismiss fallback for floating dialogs. Strictly < 165 lines.
 */

const Z_KEY = '__abdFloatingZCounter';
const STACK_KEY = '__abdFloatingStack';
const ESC_KEY = '__abdFloatingEscBound';

// El coordinador escucha en `document` Y en `window`, asi que un mismo ESC que
// burbujea llega a los dos: el que actua marca el evento y el segundo oyente lo
// ignora. Sin esto, una pulsacion cerraria dos dialogos de la pila.
const HANDLED_ESCAPES = new WeakSet();

function getFloatingStack() {
  if (!(globalThis[STACK_KEY] instanceof Map)) globalThis[STACK_KEY] = new Map();
  return globalThis[STACK_KEY];
}

const supportsSel = (sel) => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports(`selector(${sel})`);

function handleGlobalFloatingEscape(ev) {
  if (ev.key !== 'Escape' || ev.defaultPrevented || HANDLED_ESCAPES.has(ev)) return;
  if (typeof document === 'undefined') return;
  if (supportsSel(':popover-open') && document.querySelector('[popover]:popover-open')) return;
  if (supportsSel(':modal') && document.querySelector('dialog:modal')) return;

  const stack = getFloatingStack();
  let topEl = null;
  let topZ = -1;
  let topClose = null;
  for (const [el, closeFn] of stack.entries()) {
    const isOpen = Boolean(el && (el.open || el.hasAttribute?.('open')) && el.isConnected !== false);
    if (!isOpen) continue;
    const z = Number(el.style?.zIndex) || 0;
    if (z >= topZ) { topZ = z; topEl = el; topClose = closeFn; }
  }
  if (topEl && typeof topClose === 'function') {
    HANDLED_ESCAPES.add(ev);
    ev.stopPropagation();
    topClose();
  }
}

export function registerFloatingDialog(dialog, closeFn) {
  if (!dialog || typeof closeFn !== 'function') return () => {};
  const stack = getFloatingStack();
  stack.set(dialog, closeFn);
  if (typeof window !== 'undefined' && !globalThis[ESC_KEY]) {
    globalThis[ESC_KEY] = true;
    window.addEventListener('keydown', handleGlobalFloatingEscape);
    // En `document` y no solo en `window`: un Escape sintetico que no burbujea
    // (como el que envian los tests de la WebUI) se queda en `document` y no
    // llega al oyente de `window`. Con los dos, el cierre funciona con los dos
    // origenes y el evento de arriba evita que se ejecute dos veces.
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', handleGlobalFloatingEscape);
    }
  }
  return () => { stack.delete(dialog); };
}

export function bringToFront(dialog, baseZ = 10020) {
  if (!dialog) return;
  const curr = Number(globalThis[Z_KEY]) || 10020;
  const next = Math.max(curr + 1, baseZ + 1);
  globalThis[Z_KEY] = next;
  dialog.style.zIndex = String(next);
}

export function attachLightDismissFallback(dialog, closeFn) {
  if (!dialog || typeof HTMLDialogElement === 'undefined') return () => {};
  if ('closedBy' in HTMLDialogElement.prototype) return () => {};
  const isOutside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  const onDown = (e) => { pressedOutside = isOutside(e); };
  const onUp = (e) => { if (pressedOutside && isOutside(e)) closeFn(); pressedOutside = false; };
  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}

export function attachDialogDrag(dialog, handle, opts = {}) {
  if (!dialog || !handle) return;
  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;

  handle.style.cursor = 'grab';
  handle.style.userSelect = 'none';
  handle.style.touchAction = 'none';

  const onDialogFocusDown = () => bringToFront(dialog, opts.baseZIndex || 10020);
  const onHandleDblClick = (e) => {
    if (e.target && e.target.closest('button, input, select, textarea, a, [data-no-drag]')) return;
    dialog.style.left = '';
    dialog.style.top = '';
    dialog.style.right = '';
    dialog.style.bottom = '';
    dialog.style.margin = '';
    dialog.style.transform = '';
  };

  function onPointerDown(e) {
    if (e.button !== 0) return;
    const target = e.target;
    if (target && target.closest('button, input, select, textarea, a, [data-no-drag]')) return;

    const rect = dialog.getBoundingClientRect();
    isDragging = true;
    handle.style.cursor = 'grabbing';
    dialog.classList.add('is-dragging');
    bringToFront(dialog, opts.baseZIndex || 10020);

    startX = e.clientX;
    startY = e.clientY;
    initialLeft = rect.left;
    initialTop = rect.top;

    dialog.style.position = 'fixed';
    dialog.style.inset = 'auto';
    dialog.style.transform = 'none';
    dialog.style.margin = '0';
    dialog.style.left = `${Math.round(initialLeft)}px`;
    dialog.style.top = `${Math.round(initialTop)}px`;

    handle.setPointerCapture?.(e.pointerId);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!isDragging) return;
    let nextLeft = initialLeft + (e.clientX - startX);
    let nextTop = initialTop + (e.clientY - startY);

    if (opts.clampToWindow !== false) {
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const dw = dialog.offsetWidth || 320;
      const dh = dialog.offsetHeight || 200;
      nextLeft = Math.max(0, Math.min(nextLeft, Math.max(0, vw - dw)));
      nextTop = Math.max(0, Math.min(nextTop, Math.max(0, vh - dh)));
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

  dialog.addEventListener('pointerdown', onDialogFocusDown);
  handle.addEventListener('pointerdown', onPointerDown);
  handle.addEventListener('dblclick', onHandleDblClick);
  return () => {
    dialog.removeEventListener('pointerdown', onDialogFocusDown);
    handle.removeEventListener('pointerdown', onPointerDown);
    handle.removeEventListener('dblclick', onHandleDblClick);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  };
}
