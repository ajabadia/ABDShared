import { describe, it, expect, beforeEach } from 'vitest';
import { createModalDialog, MODAL_ICON_CLOSE } from './ModalDialog.js';
import { attachDialogDrag, bringToFront } from './dialogDragCore.js';
import { bringToFront as bringProbeDialogToFront } from '../../Code/DiagnosticProbe/WebUI/DiagnosticProbeI18n.js';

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

  it('keeps WebFrame modal above DiagnosticProbe drawers via shared global z-index counter', () => {
    const drawerEl = document.createElement('dialog');
    const modalEl = document.createElement('dialog');
    bringProbeDialogToFront(drawerEl);
    bringProbeDialogToFront(drawerEl);
    bringToFront(modalEl, 10000);
    expect(Number(modalEl.style.zIndex)).toBeGreaterThan(Number(drawerEl.style.zIndex));
  });

  it('supports v2 size classes, subbar/footer slots, semantic modal attributes & LIFO Escape', () => {
    const dlgA = createModalDialog({
      id: 'wf-a', title: 'A', size: 'lg', mode: 'modeless',
      subbar: '<div>Tabs</div>', footer: '<button>OK</button>',
    });
    expect(dlgA.dialog.classList.contains('abd-modal--lg')).toBe(true);
    expect(dlgA.dialog.hasAttribute('aria-modal')).toBe(false);
    expect(dlgA.dialog.hasAttribute('role')).toBe(false);
    expect(dlgA.dialog.hasAttribute('closedby')).toBe(false);
    expect(dlgA.subbar.hidden).toBe(false);
    expect(dlgA.footer.hidden).toBe(false);

    dlgA.setSize('sm');
    dlgA.setSubbar('');
    dlgA.setFooter('');
    expect(dlgA.dialog.classList.contains('abd-modal--sm')).toBe(true);
    expect(dlgA.subbar.hidden).toBe(true);
    expect(dlgA.footer.hidden).toBe(true);

    const dlgModal = createModalDialog({ id: 'wf-m', title: 'M', mode: 'modal', backdropClose: true });
    expect(dlgModal.dialog.getAttribute('closedby')).toBe('any');
    expect(dlgModal.dialog.hasAttribute('role')).toBe(false);

    const dlgB = createModalDialog({ id: 'wf-b', title: 'B', size: 'md', mode: 'modeless' });
    dlgA.open();
    dlgB.open();
    expect(dlgA.isOpen()).toBe(true);
    expect(dlgB.isOpen()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dlgB.isOpen()).toBe(false);
    expect(dlgA.isOpen()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dlgA.isOpen()).toBe(false);

    dlgA.destroy();
    dlgB.destroy();
    dlgModal.destroy();
  });
});
