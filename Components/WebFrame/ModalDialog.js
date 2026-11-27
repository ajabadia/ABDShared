/**
 * ABDShared — Components/WebFrame/ModalDialog.js
 * Universal Web UI Modal Dialog factory conforming to WebFrame design system.
 * Strictly < 160 lines. 100% token-driven, zero external dependencies.
 */

import { attachDialogDrag, bringToFront } from './dialogDragCore.js';

export const MODAL_ICON_CLOSE = '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

export function createModalDialog(options = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = `abd-modal-dialog ${options.className || ''}`.trim();
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  if (options.id) dialog.id = options.id;
  if (options.width) dialog.style.width = typeof options.width === 'number' ? `${options.width}px` : options.width;
  if (options.maxWidth) dialog.style.maxWidth = typeof options.maxWidth === 'number' ? `${options.maxWidth}px` : options.maxWidth;
  if (options.maxHeight) dialog.style.maxHeight = typeof options.maxHeight === 'number' ? `${options.maxHeight}px` : options.maxHeight;

  const titleId = options.id ? `${options.id}-title` : `abd-modal-title-${Math.random().toString(36).slice(2, 7)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  const head = document.createElement('div');
  head.className = 'abd-modal-head';
  if (options.draggable !== false) head.setAttribute('data-drag-handle', '');

  const titleRow = document.createElement('div');
  titleRow.className = 'abd-modal-title-row';

  const badgeEl = document.createElement('span');
  badgeEl.className = 'abd-modal-badge';
  badgeEl.textContent = options.badge || '';
  badgeEl.hidden = !options.badge;

  const titleEl = document.createElement('h3');
  titleEl.className = 'abd-modal-title';
  titleEl.id = titleId;
  titleEl.textContent = options.title || '';

  const subEl = document.createElement('span');
  subEl.className = 'abd-modal-sub';
  subEl.textContent = options.subtitle || options.sub || '';
  subEl.hidden = !subEl.textContent;

  titleRow.appendChild(badgeEl);
  titleRow.appendChild(titleEl);
  titleRow.appendChild(subEl);

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'abd-modal-actions';
  if (options.actions) {
    if (typeof options.actions === 'string') actionsWrap.innerHTML = options.actions;
    else if (options.actions instanceof HTMLElement) actionsWrap.appendChild(options.actions);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'abd-modal-close-btn';
  closeBtn.setAttribute('aria-label', options.closeLabel || 'Cerrar');
  closeBtn.title = options.closeLabel || 'Cerrar';
  closeBtn.innerHTML = MODAL_ICON_CLOSE;

  actionsWrap.appendChild(closeBtn);
  head.appendChild(titleRow);
  head.appendChild(actionsWrap);

  const body = document.createElement('div');
  body.className = 'abd-modal-body';
  if (options.content) {
    if (typeof options.content === 'string') body.innerHTML = options.content;
    else if (options.content instanceof HTMLElement) body.appendChild(options.content);
  }

  dialog.appendChild(head);
  dialog.appendChild(body);

  const host = options.host || document.body;
  host.appendChild(dialog);

  let detachDrag = null;
  if (options.draggable !== false) {
    detachDrag = attachDialogDrag(dialog, head, {
      baseZIndex: options.baseZIndex || 10000,
      onDragEnd: options.onDragEnd,
    });
  }

  function handleKeydown(e) {
    if (e.key === 'Escape' && dialog.open && options.closeOnEsc !== false) {
      e.stopPropagation();
      api.close();
    }
  }

  closeBtn.addEventListener('click', () => api.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && options.backdropClose) api.close();
  });

  const api = {
    dialog, head, body, titleEl, badgeEl, subEl, actionsWrap, closeBtn,
    isOpen: () => dialog.open,
    open: (bringFront = true) => {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function' && options.modal) dialog.showModal();
        else if (typeof dialog.show === 'function') dialog.show();
        else dialog.setAttribute('open', '');
      }
      if (bringFront) bringToFront(dialog, options.baseZIndex || 10000);
      window.addEventListener('keydown', handleKeydown);
      options.onOpen?.();
    },
    close: () => {
      window.removeEventListener('keydown', handleKeydown);
      if (dialog.open) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
      options.onClose?.();
    },
    toggle: () => { if (dialog.open) api.close(); else api.open(); },
    setTitle: (text) => { titleEl.textContent = text || ''; },
    setBadge: (text) => { badgeEl.textContent = text || ''; badgeEl.hidden = !text; },
    setSubtitle: (text) => { subEl.textContent = text || ''; subEl.hidden = !text; },
    setContent: (content) => {
      body.innerHTML = '';
      if (typeof content === 'string') body.innerHTML = content;
      else if (content instanceof HTMLElement) body.appendChild(content);
    },
    destroy: () => {
      window.removeEventListener('keydown', handleKeydown);
      detachDrag?.();
      dialog.remove();
    },
  };

  return api;
}
