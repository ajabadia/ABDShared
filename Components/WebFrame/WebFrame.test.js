import { describe, it, expect, beforeEach } from 'vitest';
import { createModalDialog, MODAL_ICON_CLOSE } from './ModalDialog.js';
import { attachDialogDrag, bringToFront } from './dialogDragCore.js';

describe('WebFrame Framework — ModalDialog & DragCore', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('creates an accessible modal with canonical title, badge and close button', () => {
    const modal = createModalDialog({
      title: 'TEST MODAL',
      badge: 'P01',
      host: container,
    });

    expect(modal.dialog.classList.contains('abd-modal-dialog')).toBe(true);
    expect(modal.titleEl.textContent).toBe('TEST MODAL');
    expect(modal.badgeEl.textContent).toBe('P01');
    expect(modal.badgeEl.hidden).toBe(false);
    expect(modal.closeBtn.innerHTML).toContain('svg');

    modal.open();
    expect(modal.isOpen()).toBe(true);
    expect(modal.dialog.open).toBe(true);

    modal.close();
    expect(modal.isOpen()).toBe(false);
    modal.destroy();
  });

  it('supports toggle, setTitle, setBadge and setContent', () => {
    const modal = createModalDialog({ title: 'A', host: container });
    modal.toggle();
    expect(modal.isOpen()).toBe(true);

    modal.setTitle('B');
    expect(modal.titleEl.textContent).toBe('B');

    modal.setBadge('EXPORT');
    expect(modal.badgeEl.textContent).toBe('EXPORT');

    modal.setSubtitle('Sub info');
    expect(modal.subEl.textContent).toBe('Sub info');
    expect(modal.subEl.hidden).toBe(false);

    modal.setContent('<p class="test-body">Hello WebFrame</p>');
    expect(modal.body.querySelector('.test-body')?.textContent).toBe('Hello WebFrame');

    modal.toggle();
    expect(modal.isOpen()).toBe(false);
    modal.destroy();
  });

  it('elevates zIndex using bringToFront', () => {
    const el1 = document.createElement('div');
    const el2 = document.createElement('div');
    bringToFront(el1, 10000);
    bringToFront(el2, 10000);
    expect(parseInt(el2.style.zIndex, 10)).toBeGreaterThan(parseInt(el1.style.zIndex, 10));
  });

  it('attaches pointer drag handlers without crashing', () => {
    const dialog = document.createElement('dialog');
    const head = document.createElement('div');
    dialog.appendChild(head);
    container.appendChild(dialog);

    const detach = attachDialogDrag(dialog, head);
    expect(head.style.cursor).toBe('grab');
    expect(typeof detach).toBe('function');
    detach();
  });
});
