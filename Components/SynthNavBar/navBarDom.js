import { escapeHtml } from '../../Utils/escape.js';
import { renderMenuItemHtml, resolveMenuText } from './navBarMenus.js';

const COMPACT_MENU_SVG = '<svg class="nav-menu-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/></svg>';

export function renderMenuTriggerContent(menu, locale) {
  const icon = menu?.compact ? COMPACT_MENU_SVG : '';
  return `${icon}<span>${escapeHtml(resolveMenuText(menu, 'name', locale))}</span>`;
}

export function buildBrandHtml(brand = {}) {
  const title = brand.title ? `<span class="brand-title">${escapeHtml(brand.title)}</span>` : '';
  const subtitle = brand.subtitle ? `<span class="brand-subtitle">${escapeHtml(brand.subtitle)}</span>` : '';
  const logo = brand.logoHtml || '';
  return `<div class="nav-brand">${logo}${title}${subtitle}</div>`;
}

export function buildMenusHeaderHtml(menus = [], locale) {
  return menus.map((menu) => {
    const compactCls = menu?.compact ? ' nav-menu-trigger--compact' : '';
    return `
    <button type="button" class="menu-trigger nav-menu-trigger${compactCls}" role="menuitem" aria-haspopup="true" aria-expanded="false" data-menu="${escapeHtml(menu.name)}">
      ${renderMenuTriggerContent(menu, locale)}
    </button>
  `;
  }).join('');
}

function mountRightSlot(rightContainer, rightSlot, brandPosition) {
  if (!rightContainer || !rightSlot) return;
  let node = null;
  if (typeof rightSlot === 'string') {
    node = document.createElement('div');
    node.innerHTML = rightSlot;
  } else if (typeof HTMLElement !== 'undefined' && rightSlot instanceof HTMLElement) {
    node = rightSlot;
  }
  if (!node) return;
  if (brandPosition === 'right') rightContainer.insertBefore(node, rightContainer.firstChild);
  else rightContainer.appendChild(node);
}

export function mountNavBarDom(nav) {
  const el = document.createElement('nav');
  el.className = 'navbar abd-synth-navbar';
  el.setAttribute('role', 'navigation');
  el.setAttribute('aria-label', 'Main Navigation Bar');

  const brandPosition = nav.options.brandPosition || 'left';
  el.innerHTML = `
    <div class="nav-left">
      ${brandPosition === 'left' ? buildBrandHtml(nav.options.brand) : ''}
      <div class="menu-bar nav-menu-bar" role="menubar">${buildMenusHeaderHtml(nav.options.menus || [], nav.options.locale)}</div>
      <div class="menu-dropdown nav-dropdown" role="menu" hidden></div>
    </div>
    <div class="nav-center"></div>
    <div class="nav-right">${brandPosition === 'right' ? buildBrandHtml(nav.options.brand) : ''}</div>
  `;

  nav.element = el;
  nav.menuBarEl = el.querySelector('.nav-menu-bar');
  nav.dropdownEl = el.querySelector('.nav-dropdown');

  const center = el.querySelector('.nav-center');
  if (center && nav.options.centerSlot) {
    if (typeof nav.options.centerSlot === 'string') center.innerHTML = nav.options.centerSlot;
    else if (typeof HTMLElement !== 'undefined' && nav.options.centerSlot instanceof HTMLElement) center.appendChild(nav.options.centerSlot);
  }
  mountRightSlot(el.querySelector('.nav-right'), nav.options.rightSlot, brandPosition);

  if (nav.container) nav.container.appendChild(el);
  else document.body.insertBefore(el, document.body.firstChild);
}

export function openNavDropdown(nav, menuName, triggerEl = null) {
  const activeMenus = nav._renderedMenus || nav.options.menus || [];
  const menu = activeMenus.find((m) => m.name === menuName);
  if (!menu || !nav.dropdownEl) return;
  nav.activeMenuName = menuName;
  nav.isMenuOpen = true;

  nav.menuBarEl.querySelectorAll('.nav-menu-trigger').forEach((trig) => {
    const active = trig.dataset.menu === menuName;
    trig.classList.toggle('active', active);
    trig.setAttribute('aria-expanded', String(active));
  });

  nav.dropdownEl.innerHTML = (menu.items || [])
    .map((item) => renderMenuItemHtml(item, nav.options.activeValues, nav.options.locale))
    .join('');

  nav.dropdownEl.hidden = false;
  const target = triggerEl || nav.menuBarEl.querySelector(`.nav-menu-trigger[data-menu="${menuName}"]`);
  if (target) {
    if (!target.id) target.id = `nav-trig-${String(menuName).toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}`;
    nav.dropdownEl.setAttribute('aria-labelledby', target.id);
    const trigRect = target.getBoundingClientRect();
    const parentRect = nav.element.getBoundingClientRect();
    const rawLeft = Math.max(0, trigRect.left - parentRect.left);
    const dropWidth = nav.dropdownEl.offsetWidth || 220;
    const maxLeft = parentRect.width > dropWidth + 4 ? parentRect.width - dropWidth - 4 : rawLeft;
    nav.dropdownEl.style.left = `${Math.max(0, Math.min(rawLeft, maxLeft))}px`;
  }
}

export function closeNavDropdown(nav, restoreFocus = false) {
  if (!nav.isMenuOpen) return;
  const prevName = nav.activeMenuName;
  nav.isMenuOpen = false;
  nav.activeMenuName = null;
  if (nav.dropdownEl) {
    nav.dropdownEl.hidden = true;
    nav.dropdownEl.removeAttribute('aria-labelledby');
  }
  nav.menuBarEl?.querySelectorAll('.nav-menu-trigger').forEach((trig) => {
    trig.classList.remove('active');
    trig.setAttribute('aria-expanded', 'false');
  });
  if (restoreFocus && prevName) {
    nav.menuBarEl?.querySelector(`.nav-menu-trigger[data-menu="${prevName}"]`)?.focus?.();
  }
}

export function wireMenuTriggers(nav) {
  nav.menuBarEl?.querySelectorAll('.nav-menu-trigger').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const menuName = trigger.dataset.menu;
      if (nav.isMenuOpen && nav.activeMenuName === menuName) nav.closeDropdown();
      else nav.openDropdown(menuName, trigger);
    });
    trigger.addEventListener('mouseenter', () => {
      if (nav.isMenuOpen && nav.activeMenuName !== trigger.dataset.menu) {
        nav.openDropdown(trigger.dataset.menu, trigger);
      }
    });
  });
}

export function isInputTarget(el) {
  if (!el) return false;
  const tag = el.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || el.getAttribute?.('role') === 'textbox';
}

export function handleDropdownKeyDown(nav, e) {
  const scope = document.activeElement?.closest('.nav-submenu') || nav.dropdownEl;
  const items = Array.from(scope?.querySelectorAll(':scope > .nav-item:not(:disabled):not([aria-disabled="true"])') || []);
  if (!items.length) return false;
  const idx = items.indexOf(document.activeElement);
  const sub = document.activeElement?.closest?.('.nav-has-sub');
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(idx + 1) % items.length].focus(); return true; }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(idx - 1 + items.length) % items.length].focus(); return true; }
  if (e.key === 'Home') { e.preventDefault(); items[0].focus(); return true; }
  if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); return true; }
  if (e.key === 'ArrowRight' && sub && !sub.hasAttribute('aria-disabled')) {
    e.preventDefault(); sub.classList.add('is-sub-open'); sub.setAttribute('aria-expanded', 'true');
    sub.querySelector('.nav-submenu > .nav-item:not(:disabled):not([aria-disabled="true"])')?.focus?.(); return true;
  }
  if (e.key === 'ArrowLeft' && scope !== nav.dropdownEl) {
    const parentSub = scope.closest('.nav-has-sub');
    if (parentSub) { e.preventDefault(); parentSub.classList.remove('is-sub-open'); parentSub.setAttribute('aria-expanded', 'false'); parentSub.focus(); return true; }
  }
  if ((e.key === 'Enter' || e.key === ' ') && sub === document.activeElement && !sub.hasAttribute('aria-disabled')) {
    e.preventDefault(); const open = !sub.classList.contains('is-sub-open');
    sub.classList.toggle('is-sub-open', open); sub.setAttribute('aria-expanded', String(open)); return true;
  }
  return false;
}

export function findShortcutMatch(menus, e) {
  const key = e.key.toUpperCase();
  const ctrl = e.ctrlKey || e.metaKey;
  for (const menu of menus || []) {
    for (const item of menu.items || []) {
      if (!item.shortcut || !item.action) continue;
      const parts = item.shortcut.toUpperCase().split('+').map((p) => p.trim());
      if (
        ctrl === (parts.includes('CTRL') || parts.includes('CMD')) &&
        e.shiftKey === parts.includes('SHIFT') &&
        e.altKey === parts.includes('ALT') &&
        key === parts[parts.length - 1]
      ) {
        return item;
      }
    }
  }
  return null;
}
