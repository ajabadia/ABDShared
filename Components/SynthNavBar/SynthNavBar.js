/**
 * @file SynthNavBar.js
 * @brief Barra de navegación superior universal (Menu Bar + Header HUD) para la suite ABDSynths.
 */

import { AboutDialog, createAboutDialog } from '../AboutDialog/index.js';
import {
  DEFAULT_NAVBAR_MENUS,
  getDefaultNavbarMenus,
  isItemChecked,
  renderMenuItemHtml,
  SysExIcon,
} from './navBarMenus.js';
import {
  buildMenusHeaderHtml,
  closeNavDropdown,
  findShortcutMatch,
  handleDropdownKeyDown,
  isInputTarget,
  mountNavBarDom,
  openNavDropdown,
  renderMenuTriggerContent,
  wireMenuTriggers,
} from './navBarDom.js';
import { attachNavResponsive, attachNavRightOverflow } from './navBarResponsive.js';

export {
  attachNavRightOverflow, DEFAULT_NAVBAR_MENUS, getDefaultNavbarMenus, isItemChecked, renderMenuItemHtml, SysExIcon,
};

export class SynthNavBar {
  constructor(options = {}) {
    this.options = {
      menus: DEFAULT_NAVBAR_MENUS,
      brand: { title: 'ABD Synth', subtitle: '' },
      actions: {},
      activeValues: {},
      enableGlobalShortcuts: true,
      ...options,
    };

    this.container = typeof this.options.container === 'string'
      ? document.querySelector(this.options.container)
      : this.options.container;

    this.element = null;
    this.menuBarEl = null;
    this.dropdownEl = null;
    this.activeMenuName = null;
    this.isMenuOpen = false;
    this.aboutDialog = null;
    this._sourceMenus = this.options.menus;
    this._renderedMenus = this.options.menus;
    this._responsive = null;

    this._boundOnClickOutside = (e) => {
      if (this.element && !this.element.contains(e.target)) this.closeDropdown();
    };
    this._boundOnKeyDown = this._onKeyDown.bind(this);

    this._initAboutDialog();
    mountNavBarDom(this);
    this._wireEvents();
    this._responsive = attachNavResponsive(this);
  }

  _initAboutDialog() {
    if (this.options.aboutDialog instanceof AboutDialog) {
      this.aboutDialog = this.options.aboutDialog;
    } else if (this.options.aboutDialog !== false) {
      const cfg = typeof this.options.aboutDialog === 'object' ? this.options.aboutDialog : {};
      this.aboutDialog = createAboutDialog({
        appName: this.options.brand?.title || 'ABD Synth',
        subtitle: this.options.brand?.subtitle || '',
        locale: this.options.locale,
        theme: this.options.theme,
        mode: this.options.mode,
        ...cfg,
      });
    }
  }

  setLocale(locale) {
    if (locale === 'es' || locale === 'en') this.options.locale = locale;
    else delete this.options.locale;

    const activeMenus = this._renderedMenus || this.options.menus || [];
    this.menuBarEl?.querySelectorAll('.nav-menu-trigger').forEach((trig) => {
      const menu = activeMenus.find((m) => m.name === trig.dataset.menu);
      if (menu) trig.innerHTML = renderMenuTriggerContent(menu, this.options.locale);
    });
    if (this.isMenuOpen && this.activeMenuName) this.openDropdown(this.activeMenuName);
    if (typeof this.aboutDialog?.setLocale === 'function') {
      this.aboutDialog.setLocale(this.options.locale);
    }
    this._responsive?.update(false);
  }

  _wireEvents() {
    this._wireMenuTriggers();
    const parseVal = (raw) => (raw !== undefined && raw !== '' ? (/^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw) : undefined);
    this.dropdownEl?.addEventListener('click', (e) => {
      const itemBtn = e.target.closest('button.nav-item');
      if (itemBtn) {
        if (itemBtn.disabled) return;
        this.triggerAction(itemBtn.dataset.action, parseVal(itemBtn.dataset.value), e, itemBtn);
        this.closeDropdown();
        return;
      }
      const sub = e.target.closest('.nav-has-sub');
      if (sub) {
        if (sub.getAttribute('aria-disabled') === 'true') return;
        e.stopPropagation();
        const open = !sub.classList.contains('is-sub-open');
        this.dropdownEl.querySelectorAll('.nav-has-sub.is-sub-open').forEach((el) => { el.classList.remove('is-sub-open'); el.setAttribute('aria-expanded', 'false'); });
        sub.classList.toggle('is-sub-open', open);
        sub.setAttribute('aria-expanded', String(open));
      }
    });
    document.addEventListener('click', this._boundOnClickOutside);
    document.addEventListener('keydown', this._boundOnKeyDown);
  }

  _onKeyDown(e) {
    if (e.key === 'Escape') {
      if (this.isMenuOpen) { e.preventDefault(); this.closeDropdown(true); }
      return;
    }
    if (this.isMenuOpen && handleDropdownKeyDown(this, e)) return;
    if (this.options.enableGlobalShortcuts && !isInputTarget(e.target)) {
      const matched = findShortcutMatch(this.options.menus, e);
      if (matched) {
        e.preventDefault();
        this.triggerAction(matched.action, matched.value, e);
      }
    }
  }

  openDropdown(menuName, triggerEl = null) {
    openNavDropdown(this, menuName, triggerEl);
  }

  closeDropdown(restoreFocus = false) {
    closeNavDropdown(this, restoreFocus);
  }

  triggerAction(action, value = undefined, event = null, triggerEl = null) {
    if (!action) return;
    if (action === 'about' && this.aboutDialog) {
      this.aboutDialog.open(triggerEl);
    } else if (action === 'checkForUpdates' && this.aboutDialog) {
      this.aboutDialog.open(triggerEl);
      this.aboutDialog.checkForUpdates();
    } else if (action === 'audioMidiSettings') {
      globalThis.__ABD_BRIDGE__?.openAudioMidiSettings?.();
    }
    if (typeof this.options.actions[action] === 'function') this.options.actions[action](value, event);
    if (typeof this.options.onAction === 'function') this.options.onAction(action, value, event);
  }

  setActiveValues(newValues) {
    this.options.activeValues = newValues;
    if (this.isMenuOpen && this.activeMenuName) this.openDropdown(this.activeMenuName);
  }

  _renderMenus(menus) {
    this._renderedMenus = Array.isArray(menus) ? menus : [];
    if (this.menuBarEl) {
      this.menuBarEl.innerHTML = buildMenusHeaderHtml(this._renderedMenus, this.options.locale);
      this._wireMenuTriggers();
    }
  }

  setMenus(newMenus) {
    if (!Array.isArray(newMenus)) return;
    this.options.menus = newMenus;
    this._sourceMenus = newMenus;
    if (this._responsive && this.options.responsive !== false) this._responsive.update(true);
    else this._renderMenus(newMenus);
    if (this.isMenuOpen && this.activeMenuName) this.openDropdown(this.activeMenuName);
  }

  _wireMenuTriggers() {
    wireMenuTriggers(this);
  }

  destroy() {
    this._responsive?.destroy();
    document.removeEventListener('click', this._boundOnClickOutside);
    document.removeEventListener('keydown', this._boundOnKeyDown);
    this.aboutDialog?.destroy();
    if (this.element && this.element.parentNode) this.element.parentNode.removeChild(this.element);
  }
}

export function createSynthNavBar(options) {
  return new SynthNavBar(options);
}
