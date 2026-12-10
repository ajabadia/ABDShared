import { describe, expect, it, vi } from 'vitest';
import {
  SynthNavBar,
  createSynthNavBar,
  DEFAULT_NAVBAR_MENUS,
  attachNavRightOverflow,
  isItemChecked,
  renderMenuItemHtml,
} from './SynthNavBar.js';

describe('SynthNavBar Component (ABDShared)', () => {
  it('DEFAULT_NAVBAR_MENUS incluye las secciones estándar de la suite', () => {
    const names = DEFAULT_NAVBAR_MENUS.map(m => m.name);
    expect(names).toEqual(['File', 'Edit', 'View', 'Help']);
  });

  it('renderMenuItemHtml genera separadores y botones con atajos', () => {
    const sep = renderMenuItemHtml({ separator: true });
    expect(sep).toContain('class="nav-separator"');

    const itemHtml = renderMenuItemHtml({
      label: 'Save Patch',
      action: 'savePatch',
      shortcut: 'Ctrl+S',
    });
    expect(itemHtml).toContain('Save Patch');
    expect(itemHtml).toContain('data-action="savePatch"');
    expect(itemHtml).toContain('<kbd class="nav-kbd">Ctrl+S</kbd>');
  });

  it('isItemChecked evalúa correctamente valores activos o funciones', () => {
    const item = { action: 'zoom', value: 1.25 };
    expect(isItemChecked(item, { zoom: 1.25 })).toBe(true);
    expect(isItemChecked(item, { zoom: 1.0 })).toBe(false);
    expect(isItemChecked(item, (act) => act === 'zoom' ? 1.25 : null)).toBe(true);
  });

  it('instancia el navbar en el DOM con brand y menús', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const nav = createSynthNavBar({
      container,
      brand: { title: 'ABD Synth Lab', subtitle: 'Pro' },
      aboutDialog: false,
    });

    expect(nav.element).not.toBeNull();
    const titleEl = nav.element.querySelector('.brand-title');
    expect(titleEl.textContent).toBe('ABD Synth Lab');

    const triggers = nav.element.querySelectorAll('.nav-menu-trigger');
    expect(triggers.length).toBe(4);

    nav.destroy();
    document.body.removeChild(container);
  });

  it('abre dropdown al pulsar un menú y ejecuta la acción al hacer clic en un ítem', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onAction = vi.fn();
    const nav = new SynthNavBar({
      container,
      onAction,
      aboutDialog: false,
    });

    const fileTrigger = nav.element.querySelector('.nav-menu-trigger[data-menu="File"]');
    fileTrigger.click();

    expect(nav.isMenuOpen).toBe(true);
    expect(nav.dropdownEl.hidden).toBe(false);

    const resetBtn = nav.dropdownEl.querySelector('button[data-action="resetPatch"]');
    expect(resetBtn).not.toBeNull();
    resetBtn.click();

    expect(onAction).toHaveBeenCalledWith('resetPatch', undefined, expect.anything());
    expect(nav.isMenuOpen).toBe(false);
    expect(nav.dropdownEl.hidden).toBe(true);

    nav.destroy();
    document.body.removeChild(container);
  });

  it('soporta setLocale() y actualiza textos y triggers dinámicamente', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const nav = new SynthNavBar({
      container,
      locale: 'en',
      aboutDialog: false,
    });

    const fileTrigger = nav.element.querySelector('.nav-menu-trigger[data-menu="File"]');
    expect(fileTrigger.textContent.trim()).toBe('File');

    nav.setLocale('es');
    expect(fileTrigger.textContent.trim()).toBe('Archivo');

    fileTrigger.click();
    const item = nav.dropdownEl.querySelector('button[data-action="initBank"]');
    expect(item.textContent).toContain('Iniciar Banco');

    nav.setLocale('en');
    expect(fileTrigger.textContent.trim()).toBe('File');
    const itemEn = nav.dropdownEl.querySelector('button[data-action="initBank"]');
    expect(itemEn.textContent).toContain('Init Bank');

    nav.destroy();
    document.body.removeChild(container);
  });

  it('colapsa los menús a un disparador compacto cuando el ancho es menor que compactMenuBreakpoint', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const onAction = vi.fn();

    const nav = createSynthNavBar({
      container,
      locale: 'es',
      compactMenuBreakpoint: 2000,
      onAction,
      aboutDialog: false,
    });

    expect(nav.element.classList.contains('abd-synth-navbar--compact')).toBe(true);
    const triggers = nav.element.querySelectorAll('.nav-menu-trigger');
    expect(triggers.length).toBe(1);
    expect(triggers[0].classList.contains('nav-menu-trigger--compact')).toBe(true);
    expect(triggers[0].textContent.trim()).toBe('Menú');

    triggers[0].click();
    const groups = nav.dropdownEl.querySelectorAll(':scope > .nav-has-sub');
    expect(groups.length).toBe(4);
    const resetBtn = nav.dropdownEl.querySelector('button[data-action="resetPatch"]');
    expect(resetBtn).not.toBeNull();
    resetBtn.click();
    expect(onAction).toHaveBeenCalledWith('resetPatch', undefined, expect.anything());

    nav.destroy();
    document.body.removeChild(container);
  });

  it('attachNavRightOverflow oculta elementos sobrantes, abre .nav-overflow-menu y delega clics', () => {
    const navbar = document.createElement('nav');
    navbar.className = 'navbar';
    const rightSlot = document.createElement('div');
    rightSlot.className = 'nav-right';
    const hud = document.createElement('div');
    const btnAudio = document.createElement('button');
    btnAudio.textContent = 'Audio ON';
    btnAudio.dataset.navPriority = '2';
    const btnTheme = document.createElement('button');
    btnTheme.textContent = 'Claro';
    btnTheme.dataset.navPriority = '1';
    const onTheme = vi.fn();
    btnTheme.addEventListener('click', onTheme);
    hud.append(btnAudio, btnTheme);
    rightSlot.appendChild(hud);
    navbar.appendChild(rightSlot);
    document.body.appendChild(navbar);

    Object.defineProperty(hud, 'clientWidth', { configurable: true, get: () => 120 });
    Object.defineProperty(hud, 'scrollWidth', { configurable: true, get: () => (btnTheme.hidden ? 100 : 220) });

    const ctrl = attachNavRightOverflow({ navbarEl: navbar, rightSlot, getLocale: () => 'es' });
    ctrl.relayout();

    const moreBtn = hud.querySelector('.nav-overflow-btn');
    expect(moreBtn).not.toBeNull();
    expect(moreBtn.hidden).toBe(false);
    expect(btnTheme.hidden).toBe(true);
    expect(btnAudio.hidden).toBe(false);

    moreBtn.click();
    const menu = document.body.querySelector('.nav-overflow-menu');
    expect(menu).not.toBeNull();
    const item = menu.querySelector('.nav-overflow-item');
    expect(item.textContent).toBe('Claro');
    item.click();
    expect(onTheme).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.nav-overflow-menu')).toBeNull();

    moreBtn.click();
    expect(document.body.querySelector('.nav-overflow-menu')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.body.querySelector('.nav-overflow-menu')).toBeNull();

    ctrl.destroy();
    document.body.removeChild(navbar);
  });
});
