import { describe, expect, it, vi } from 'vitest';
import { createSynthNavBar, attachNavRightOverflow } from './SynthNavBar.js';

describe('SynthNavBar Responsive (navBarResponsive)', () => {
  it('setMenus conserva el modo compacto cuando compactMenuBreakpoint esta activo', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    Object.defineProperty(container, 'clientWidth', { configurable: true, get: () => 900 });

    const nav = createSynthNavBar({
      container,
      locale: 'es',
      compactMenuBreakpoint: 1400,
      aboutDialog: false,
    });

    expect(nav.element.classList.contains('abd-synth-navbar--compact')).toBe(true);
    expect(nav.element.querySelectorAll('.nav-menu-trigger').length).toBe(1);

    nav.setMenus([
      { name: 'File', nameEs: 'Archivo', items: [{ label: 'Init', action: 'init' }] },
      { name: 'Edit', nameEs: 'Edicion', items: [{ label: 'Undo', action: 'undo' }] },
    ]);

    expect(nav.element.classList.contains('abd-synth-navbar--compact')).toBe(true);
    const triggers = nav.element.querySelectorAll('.nav-menu-trigger');
    expect(triggers.length).toBe(1);
    expect(triggers[0].classList.contains('nav-menu-trigger--compact')).toBe(true);

    triggers[0].click();
    expect(nav.dropdownEl.querySelectorAll(':scope > .nav-has-sub').length).toBe(2);

    nav.destroy();
    document.body.removeChild(container);
  });

  it('attachNavRightOverflow respeta data-nav-pin y pliega primero el menor data-nav-priority ante solape con nav-center', () => {
    const navbar = document.createElement('nav');
    navbar.className = 'navbar';
    const navCenter = document.createElement('div');
    navCenter.className = 'nav-center';
    navCenter.getBoundingClientRect = () => ({ left: 200, right: 500, width: 300, top: 0, bottom: 32, height: 32 });

    const rightSlot = document.createElement('div');
    rightSlot.className = 'nav-right';
    const hud = document.createElement('div');

    const btnPinned = document.createElement('button');
    btnPinned.textContent = 'AUDIO';
    btnPinned.dataset.navPin = 'true';
    btnPinned.getBoundingClientRect = () => ({ left: 495, right: 540, width: 45, top: 0, bottom: 32, height: 32 });

    const btnPrio1 = document.createElement('button');
    btnPrio1.textContent = 'Scope';
    btnPrio1.dataset.navPriority = '1';
    btnPrio1.getBoundingClientRect = () => ({ left: 480, right: 510, width: 30, top: 0, bottom: 32, height: 32 });

    const btnPrio2 = document.createElement('button');
    btnPrio2.textContent = 'Perf';
    btnPrio2.dataset.navPriority = '2';
    btnPrio2.getBoundingClientRect = () => (
      btnPrio1.hidden
        ? { left: 515, right: 550, width: 35, top: 0, bottom: 32, height: 32 }
        : { left: 490, right: 525, width: 35, top: 0, bottom: 32, height: 32 }
    );

    const onScope = vi.fn();
    btnPrio1.addEventListener('click', onScope);
    hud.append(btnPrio1, btnPrio2, btnPinned);
    rightSlot.appendChild(hud);
    navbar.append(navCenter, rightSlot);
    document.body.appendChild(navbar);

    const ctrl = attachNavRightOverflow({ navbarEl: navbar, rightSlot, getLocale: () => 'en' });
    ctrl.relayout();

    expect(btnPinned.hidden).toBe(false);
    expect(btnPrio1.hidden).toBe(true);
    expect(btnPrio2.hidden).toBe(false);

    const moreBtn = hud.querySelector('.nav-overflow-btn');
    expect(moreBtn.hidden).toBe(false);
    moreBtn.click();
    const item = document.body.querySelector('.nav-overflow-menu .nav-overflow-item');
    expect(item.textContent).toBe('Scope');
    item.click();
    expect(onScope).toHaveBeenCalledTimes(1);

    ctrl.destroy();
    document.body.removeChild(navbar);
  });
});
