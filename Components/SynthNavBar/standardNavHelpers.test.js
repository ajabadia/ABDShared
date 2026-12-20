import { describe, expect, it } from 'vitest';
import {
  SynthNavBar,
  buildStandardHardwareSubmenu,
  buildStandardHelpMenu,
  buildStandardViewMenu,
  renderMenuItemHtml,
} from './index.js';

describe('standardNavHelpers & ARIA/keyboard navigation', () => {
  it('buildStandardViewMenu / Help / Hardware generan la estructura canónica', () => {
    const view = buildStandardViewMenu({ toggleKeyboard: true });
    expect(view.name).toBe('View');
    expect(view.items.some((i) => i.action === 'toggleKeyboard')).toBe(true);
    const help = buildStandardHelpMenu({ aboutLabel: 'About Test', aboutLabelEs: 'Acerca de Test' });
    expect(help.items.some((i) => i.action === 'checkForUpdates')).toBe(true);
    expect(help.items.some((i) => i.action === 'about')).toBe(true);
    const hw = buildStandardHardwareSubmenu({ deviceLabel: 'MC-303', bulkEnabled: false, deviceModes: [{ label: 'MOD', action: 'm1' }] });
    expect(hw.submenu.length).toBe(3);
    expect(hw.submenu[1].disabled).toBe(true);
  });

  it('renderMenuItemHtml emite aria-checked y aria-disabled correctamente', () => {
    const checkedHtml = renderMenuItemHtml({ label: 'ES', action: 'switchLocale', value: 'es' }, { switchLocale: 'es' });
    expect(checkedHtml).toContain('role="menuitemcheckbox"');
    expect(checkedHtml).toContain('aria-checked="true"');
    const disHtml = renderMenuItemHtml({ label: 'Bulk', action: 'sendBulkDump', disabled: true });
    expect(disHtml).toContain('aria-disabled="true"');
    expect(disHtml).toContain('disabled');
  });

  it('navegación por teclado en desplegable, submenús y restauración de foco con Escape', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const nav = new SynthNavBar({
      container,
      aboutDialog: false,
      menus: [
        {
          name: 'Tools',
          items: [
            { label: 'First', action: 'a1' },
            buildStandardHardwareSubmenu({ deviceLabel: 'Synth', bulkEnabled: true }),
          ],
        },
      ],
    });
    const trig = nav.element.querySelector('.nav-menu-trigger[data-menu="Tools"]');
    trig.click();
    expect(nav.dropdownEl.getAttribute('aria-labelledby')).toBe(trig.id);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const first = nav.dropdownEl.querySelector('button[data-action="a1"]');
    expect(document.activeElement).toBe(first);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    const sub = nav.dropdownEl.querySelector('.nav-has-sub');
    expect(document.activeElement).toBe(sub);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(sub.classList.contains('is-sub-open')).toBe(true);
    expect(sub.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(sub.classList.contains('is-sub-open')).toBe(false);
    expect(document.activeElement).toBe(sub);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(nav.isMenuOpen).toBe(false);
    expect(document.activeElement).toBe(trig);

    nav.destroy();
    container.remove();
  });
});
