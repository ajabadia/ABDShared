/**
 * ABDShared — Components/WebFrame/ModalDialog.js
 * Universal WebFrame v2 Modal & Modeless Dialog factory (4-zone anatomy, sm..xl sizes,
 * native showModal/closedby + LIFO Escape stack). Strictly < 185 lines. 0 #hex/rgb.
 */

import {
  attachDialogDrag,
  attachLightDismissFallback,
  bringToFront,
  registerFloatingDialog,
} from './dialogDragCore.js';
import { attachDialogResize } from './dialogResizeCore.js';

export const MODAL_ICON_CLOSE = '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const VALID_SIZES = new Set(['sm', 'md', 'lg', 'xl']);
const isDomNode = (x) => Boolean(x && typeof x === 'object' && ('nodeType' in x || (typeof HTMLElement !== 'undefined' && x instanceof HTMLElement)));

function mountSlotContent(slotEl, content) {
  slotEl.innerHTML = '';
  if (typeof content === 'string') slotEl.innerHTML = content;
  else if (isDomNode(content)) slotEl.appendChild(content);
  slotEl.hidden = !content || (typeof content === 'string' && content.trim() === '');
}

export function createModalDialog(options = {}) {
  const isModal = options.mode === 'modal' || options.modal === true;
  const dialog = document.createElement('dialog');
  const sizeCls = VALID_SIZES.has(options.size) ? `abd-modal--${options.size}` : '';
  dialog.className = ['abd-modal-dialog', sizeCls, options.className || ''].filter(Boolean).join(' ');
  if (options.id) dialog.id = options.id;
  if (options.width) dialog.style.width = typeof options.width === 'number' ? `${options.width}px` : options.width;
  if (options.maxWidth) dialog.style.maxWidth = typeof options.maxWidth === 'number' ? `${options.maxWidth}px` : options.maxWidth;
  if (options.maxHeight) dialog.style.maxHeight = typeof options.maxHeight === 'number' ? `${options.maxHeight}px` : options.maxHeight;

  const titleId = options.id ? `${options.id}-title` : `abd-modal-title-${Math.random().toString(36).slice(2, 7)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  let closedbyValue = null;
  if (isModal) {
    closedbyValue = options.closedby || (options.backdropClose ? 'any' : 'closerequest');
    dialog.setAttribute('closedby', closedbyValue);
  }

  const head = document.createElement('div');
  head.className = 'abd-modal-head';
  if (options.draggable !== false) head.setAttribute('data-drag-handle', '');

  const titleRow = document.createElement('div');
  titleRow.className = 'abd-modal-title-row';

  const badgeEl = document.createElement('span');
  badgeEl.className = 'abd-modal-badge';
  badgeEl.textContent = options.badge || '';
  badgeEl.hidden = !options.badge;

  const titleEl = document.createElement('h2');
  titleEl.className = 'abd-modal-title';
  titleEl.id = titleId;
  titleEl.textContent = options.title || '';

  const subEl = document.createElement('span');
  subEl.className = 'abd-modal-sub';
  subEl.textContent = options.subtitle || options.sub || '';
  subEl.hidden = !subEl.textContent;

  titleRow.append(badgeEl, titleEl, subEl);

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'abd-modal-actions';
  if (options.actions) {
    if (typeof options.actions === 'string') actionsWrap.innerHTML = options.actions;
    else if (isDomNode(options.actions)) actionsWrap.appendChild(options.actions);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'abd-modal-close-btn';
  closeBtn.setAttribute('aria-label', options.closeLabel || 'Cerrar');
  closeBtn.title = options.closeLabel || 'Cerrar';
  closeBtn.innerHTML = MODAL_ICON_CLOSE;
  actionsWrap.appendChild(closeBtn);
  head.append(titleRow, actionsWrap);

  const subbar = document.createElement('div');
  subbar.className = 'abd-modal-subbar';
  mountSlotContent(subbar, options.subbar);

  const body = document.createElement('div');
  body.className = 'abd-modal-body';
  if (options.content) {
    if (typeof options.content === 'string') body.innerHTML = options.content;
    else if (isDomNode(options.content)) body.appendChild(options.content);
  }

  const footer = document.createElement('div');
  footer.className = 'abd-modal-foot';
  mountSlotContent(footer, options.footer);

  dialog.append(head, subbar, body, footer);
  (options.host || document.body).appendChild(dialog);

  const detachDrag = options.draggable !== false
    ? attachDialogDrag(dialog, head, { baseZIndex: options.baseZIndex || 10020, onDragEnd: options.onDragEnd })
    : null;
  const detachResize = options.resizable !== false ? attachDialogResize(dialog, options) : null;

  let unregEsc = null;
  let closingInternal = false;
  const finishClose = (returnVal = '') => {
    unregEsc?.(); unregEsc = null;
    options.onClose?.(returnVal);
    if ('returnValue' in dialog) {
      queueMicrotask(() => { if (!api.isOpen()) dialog.returnValue = ''; });
    }
  };

  const detachLightDismiss = isModal && closedbyValue === 'any'
    ? attachLightDismissFallback(dialog, () => api.close())
    : null;

  closeBtn.addEventListener('click', () => api.close());
  dialog.addEventListener('close', () => {
    if (closingInternal) return;
    finishClose(dialog.returnValue || '');
  });

  const api = {
    dialog, head, subbar, body, footer, titleEl, badgeEl, subEl, actionsWrap, closeBtn,
    mode: isModal ? 'modal' : 'modeless',
    isOpen: () => Boolean(dialog.open || dialog.hasAttribute('open')),
    open: (bringFront = true) => {
      if ('returnValue' in dialog) dialog.returnValue = '';
      if (!api.isOpen()) {
        if (isModal && typeof dialog.showModal === 'function') dialog.showModal();
        else if (typeof dialog.show === 'function') dialog.show();
        else dialog.setAttribute('open', '');
      }
      if (!isModal && bringFront) bringToFront(dialog, options.baseZIndex || 10020);
      if (!isModal && options.closeOnEsc !== false) {
        unregEsc?.();
        unregEsc = registerFloatingDialog(dialog, () => api.close());
      }
      options.onOpen?.();
    },
    close: (returnValue = '') => {
      unregEsc?.(); unregEsc = null;
      if (api.isOpen()) {
        closingInternal = true;
        if (typeof dialog.close === 'function') dialog.close(returnValue);
        else dialog.removeAttribute('open');
        closingInternal = false;
      }
      finishClose(returnValue);
    },
    toggle: () => { if (api.isOpen()) api.close(); else api.open(); },
    setTitle: (text) => { titleEl.textContent = text || ''; },
    setBadge: (text) => { badgeEl.textContent = text || ''; badgeEl.hidden = !text; },
    setSubtitle: (text) => { subEl.textContent = text || ''; subEl.hidden = !text; },
    setSize: (nextSize) => {
      for (const s of VALID_SIZES) dialog.classList.remove(`abd-modal--${s}`);
      if (VALID_SIZES.has(nextSize)) dialog.classList.add(`abd-modal--${nextSize}`);
    },
    setSubbar: (content) => mountSlotContent(subbar, content),
    setFooter: (content) => mountSlotContent(footer, content),
    setContent: (content) => {
      body.innerHTML = '';
      if (typeof content === 'string') body.innerHTML = content;
      else if (isDomNode(content)) body.appendChild(content);
    },
    destroy: () => {
      unregEsc?.(); unregEsc = null;
      detachLightDismiss?.();
      detachDrag?.();
      detachResize?.();
      dialog.remove();
    },
  };

  return api;
}
