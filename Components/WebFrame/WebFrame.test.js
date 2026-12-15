import { describe, it, expect, beforeEach } from 'vitest';
import { createModalDialog, MODAL_ICON_CLOSE } from './ModalDialog.js';
import { attachDialogDrag, bringToFront } from './dialogDragCore.js';
import { attachDialogResize } from './dialogResizeCore.js';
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

  it('attaches right, bottom and bottom-right resize handles by default and resizes cleanly', () => {
    const events = [];
    const modal = createModalDialog({
      id: 'wf-resize',
      title: 'RESIZE',
      host: container,
      minWidth: 280,
      minHeight: 180,
      onResize: (w, h) => events.push(['move', w, h]),
      onResizeEnd: (w, h) => events.push(['end', w, h]),
    });

    const handles = modal.dialog.querySelectorAll(':scope > .abd-modal-resize');
    expect(handles.length).toBe(3);
    expect(modal.dialog.querySelector('.abd-modal-resize--r')).not.toBeNull();
    expect(modal.dialog.querySelector('.abd-modal-resize--b')).not.toBeNull();
    expect(modal.dialog.querySelector('.abd-modal-resize--br')).not.toBeNull();

    modal.dialog.getBoundingClientRect = () => ({ left: 100, top: 80, width: 400, height: 300, right: 500, bottom: 380 });

    const Ptr = globalThis.PointerEvent || MouseEvent;
    const br = modal.dialog.querySelector('.abd-modal-resize--br');
    br.dispatchEvent(new Ptr('pointerdown', { button: 0, clientX: 500, clientY: 380, bubbles: true }));
    expect(modal.dialog.classList.contains('is-resizing')).toBe(true);
    expect(modal.dialog.style.left).toBe('100px');
    expect(modal.dialog.style.top).toBe('80px');
    expect(modal.dialog.style.maxWidth).toBe('none');
    expect(modal.dialog.style.maxHeight).toBe('none');

    // Stretch larger
    window.dispatchEvent(new Ptr('pointermove', { clientX: 620, clientY: 460 }));
    expect(modal.dialog.style.width).toBe('520px');
    expect(modal.dialog.style.height).toBe('380px');

    // Contract below minWidth/minHeight -> clamped
    window.dispatchEvent(new Ptr('pointermove', { clientX: 200, clientY: 120 }));
    expect(modal.dialog.style.width).toBe('280px');
    expect(modal.dialog.style.height).toBe('180px');

    window.dispatchEvent(new Ptr('pointerup', {}));
    expect(modal.dialog.classList.contains('is-resizing')).toBe(false);
    expect(events[events.length - 1]).toEqual(['end', 280, 180]);

    modal.destroy();

    // resizable: false skips resize handles
    const fixedModal = createModalDialog({ id: 'wf-fixed', title: 'FIXED', resizable: false, host: container });
    expect(fixedModal.dialog.querySelectorAll(':scope > .abd-modal-resize').length).toBe(0);
    fixedModal.destroy();

    // attachDialogResize is idempotent and detach removes handles
    const raw = document.createElement('dialog');
    container.appendChild(raw);
    const detach1 = attachDialogResize(raw);
    const detach2 = attachDialogResize(raw);
    expect(raw.querySelectorAll(':scope > .abd-modal-resize').length).toBe(3);
    detach2();
    expect(raw.querySelectorAll(':scope > .abd-modal-resize').length).toBe(3);
    detach1();
    expect(raw.querySelectorAll(':scope > .abd-modal-resize').length).toBe(0);

    // Default bounds: min = 25% of initial size, max = 90% of viewport
    const defModal = createModalDialog({ id: 'wf-def-bounds', title: 'BOUNDS', host: container });
    defModal.dialog.getBoundingClientRect = () => ({ left: 20, top: 20, width: 800, height: 600, right: 820, bottom: 620 });
    const defBr = defModal.dialog.querySelector('.abd-modal-resize--br');
    defBr.dispatchEvent(new Ptr('pointerdown', { button: 0, clientX: 820, clientY: 620, bubbles: true }));
    window.dispatchEvent(new Ptr('pointermove', { clientX: 20, clientY: 20 }));
    expect(defModal.dialog.style.width).toBe('200px'); // 25% of 800
    expect(defModal.dialog.style.height).toBe('150px'); // 25% of 600
    window.dispatchEvent(new Ptr('pointermove', { clientX: 3000, clientY: 3000 }));
    const vw90 = Math.round((window.innerWidth || 1024) * 0.9);
    const vh90 = Math.round((window.innerHeight || 768) * 0.9);
    expect(defModal.dialog.style.width).toBe(`${vw90}px`);
    expect(defModal.dialog.style.height).toBe(`${vh90}px`);
    window.dispatchEvent(new Ptr('pointerup', {}));
    defModal.destroy();
  });
});
