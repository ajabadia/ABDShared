// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { createDrawer } from './Drawer.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

describe('Drawer (WebFrame v2)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('supports right (default) and left sides with WebFrame z-index alignment', () => {
    const rightDrawer = createDrawer({ id: 'dr-r', title: 'Right', badge: 'R' });
    const leftDrawer = createDrawer({ id: 'dr-l', title: 'Left', badge: 'L', side: 'left' });

    expect(rightDrawer.element.classList.contains('drawer--left')).toBe(false);
    expect(rightDrawer.element.dataset.drawerSide).toBe('right');
    expect(leftDrawer.element.classList.contains('drawer--left')).toBe(true);
    expect(leftDrawer.element.dataset.drawerSide).toBe('left');

    leftDrawer.open();
    expect(leftDrawer.isOpen()).toBe(true);
    expect(leftDrawer.element.hasAttribute('open')).toBe(true);
    expect(Number(leftDrawer.element.style.zIndex)).toBe(80);

    leftDrawer.close();
    expect(leftDrawer.isOpen()).toBe(false);
    expect(leftDrawer.element.hasAttribute('open')).toBe(false);

    rightDrawer.destroy();
    leftDrawer.destroy();
  });

  it('coordinates LIFO Escape with modeless WebFrame ModalDialog', () => {
    const drawer = createDrawer({ id: 'dr-lifo', title: 'Params' });
    const modal = createModalDialog({ id: 'dlg-top', title: 'Arp', mode: 'modeless' });

    drawer.open();
    modal.open();
    expect(drawer.isOpen()).toBe(true);
    expect(modal.isOpen()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(modal.isOpen()).toBe(false);
    expect(drawer.isOpen()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(drawer.isOpen()).toBe(false);

    modal.destroy();
    drawer.destroy();
  });
});
