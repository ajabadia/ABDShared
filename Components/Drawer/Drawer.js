/**
 * createDrawer — cajon lateral deslizante de la familia ABD (WebFrame v2).
 */

import { createOverlayFocus } from '../OverlayFocus/index.js';
import { registerFloatingDialog } from '../WebFrame/dialogDragCore.js';
import { buildDrawerDom } from './drawerDom.js';

const OPEN_CLASS = 'drawer--open';
const BACKDROP_CLASS = 'drawer-backdrop--visible';
const DRAWER_Z_INDEX = '80';

export function createDrawer({
  id = 'abd-drawer',
  title = '',
  badge = '',
  closeLabel = 'Cerrar (Esc)',
  side = 'right',
  closeOnEsc = true,
  onOpen = null,
  onClose = null,
} = {}) {
  const {
    backdrop,
    element,
    header,
    badgeElement,
    titleElement,
    closeButton,
    body,
  } = buildDrawerDom({ id, title, badge, closeLabel, side });

  let open = false;
  let destroyed = false;

  const focus = createOverlayFocus({
    root: element,
    body,
    isClosed: () => !open,
    onEscape: null,
  });

  let unregisterEscape = null;

  function closeDrawer() {
    if (destroyed || !open) return;
    open = false;
    element.removeAttribute('open');
    element.classList.remove(OPEN_CLASS);
    backdrop.classList.remove(BACKDROP_CLASS);
    focus.restoreFocus();
    focus.setInert();
    onClose?.(api);
  }

  function openDrawer() {
    if (destroyed || open) return;
    focus.rememberTrigger();
    open = true;
    if (!element.style.zIndex) element.style.zIndex = DRAWER_Z_INDEX;
    element.setAttribute('open', '');
    element.classList.add(OPEN_CLASS);
    focus.releaseInert();
    backdrop.classList.add(BACKDROP_CLASS);
    onOpen?.(api);
    focus.focusFirst();
  }

  closeButton.addEventListener('click', () => closeDrawer());
  backdrop.addEventListener('click', () => closeDrawer());
  focus.attach();
  if (closeOnEsc !== false) {
    unregisterEscape = registerFloatingDialog(element, () => closeDrawer());
  }

  document.body.append(backdrop, element);

  const api = {
    element,
    backdrop,
    body,
    header,
    open: openDrawer,
    close: closeDrawer,
    toggle: () => (open ? closeDrawer() : openDrawer()),
    isOpen: () => open,
    setHeader({ title: nextTitle, badge: nextBadge } = {}) {
      if (destroyed) return api;
      if (nextTitle !== undefined) {
        titleElement.textContent = String(nextTitle ?? '');
        element.setAttribute('aria-label', titleElement.textContent);
      }
      if (nextBadge !== undefined) badgeElement.textContent = String(nextBadge ?? '');
      return api;
    },
    destroy() {
      destroyed = true;
      unregisterEscape?.();
      unregisterEscape = null;
      focus.detach();
      backdrop.remove();
      element.remove();
    },
  };

  return api;
}
