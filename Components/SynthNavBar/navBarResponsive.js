/** @file navBarResponsive.js -- Compact menu collapse & right-slot overflow menu for SynthNavBar. */
import { resolveNavBarLocale } from './navBarMenus.js';

export function buildCompactMenus(menus = []) {
  return [{
    name: 'Menu', nameEs: 'Menú', compact: true,
    items: (menus || []).map((m) => ({
      label: m.name, labelEs: m.nameEs, labelEn: m.nameEn, i18nKey: m.i18nKey, submenu: m.items || [],
    })),
  }];
}

function orderCandidates(list) {
  return list.map((el, idx) => {
    const raw = el.dataset?.navPriority;
    const hasPrio = raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
    return { el, idx, hasPrio, prio: hasPrio ? Number(raw) : 0 };
  }).sort((a, b) => (a.hasPrio !== b.hasPrio ? (a.hasPrio ? -1 : 1) : (a.hasPrio ? a.prio - b.prio || b.idx - a.idx : b.idx - a.idx)))
    .map((e) => e.el);
}

function resolveItemsContainer(rightSlot) {
  const ch = Array.from(rightSlot.children).filter((c) => !c.classList.contains('nav-brand') && !c.classList.contains('nav-overflow-btn'));
  return ch.length === 1 && ch[0].tagName === 'DIV' && !ch[0].matches('[role="button"]') && ch[0].children.length > 0 ? ch[0] : rightSlot;
}

function buildOverflowEntry(srcEl, onPick) {
  if (srcEl.tagName === 'BUTTON' || srcEl.getAttribute('role') === 'button') {
    const mi = document.createElement('button');
    mi.type = 'button'; mi.className = 'nav-overflow-item'; mi.setAttribute('role', 'menuitem');
    mi.textContent = srcEl.textContent?.trim() || srcEl.getAttribute('aria-label') || srcEl.title || '';
    if (srcEl.classList.contains('is-active') || srcEl.getAttribute('aria-pressed') === 'true') mi.classList.add('is-active');
    if (srcEl.disabled || srcEl.getAttribute('aria-disabled') === 'true') mi.disabled = true;
    mi.addEventListener('click', () => onPick(srcEl));
    return mi;
  }
  const st = document.createElement('div');
  st.className = 'nav-overflow-status';
  st.textContent = srcEl.textContent?.trim() || '';
  return st;
}

export function attachNavRightOverflow({ navbarEl, rightSlot, items = null, label = 'More', labelEs = 'Más', getLocale = null } = {}) {
  const noop = { relayout: () => {}, closeMenu: () => {}, destroy: () => {} };
  if (!navbarEl || !rightSlot) return noop;
  const container = resolveItemsContainer(rightSlot);
  const moreBtn = document.createElement('button');
  moreBtn.type = 'button'; moreBtn.className = 'nav-overflow-btn'; moreBtn.textContent = '...';
  moreBtn.setAttribute('aria-haspopup', 'menu'); moreBtn.setAttribute('aria-expanded', 'false'); moreBtn.hidden = true;
  container.appendChild(moreBtn);

  const syncMoreTitle = () => {
    const txt = resolveNavBarLocale(typeof getLocale === 'function' ? getLocale() : undefined) === 'es' ? labelEs : label;
    moreBtn.title = txt; moreBtn.setAttribute('aria-label', txt);
  };
  const getManagedItems = () => (Array.isArray(items)
    ? items.filter((el) => el && el !== moreBtn)
    : Array.from(container.children).filter((c) => !c.classList.contains('nav-brand') && c !== moreBtn && c.dataset?.navPin !== 'true'));

  let menu = null;
  const closeMenu = () => {
    if (!menu) return;
    menu.remove(); menu = null; moreBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true); document.removeEventListener('keydown', onEsc);
  };
  const onOutside = (e) => { if (menu && !menu.contains(e.target) && e.target !== moreBtn) closeMenu(); };
  const onEsc = (e) => { if (e.key === 'Escape') closeMenu(); };

  const openMenu = () => {
    if (menu) { closeMenu(); return; }
    const hiddenItems = getManagedItems().filter((el) => el.hidden);
    if (!hiddenItems.length) return;
    menu = document.createElement('div'); menu.className = 'nav-overflow-menu'; menu.setAttribute('role', 'menu');
    hiddenItems.forEach((srcEl) => menu.appendChild(buildOverflowEntry(srcEl, (s) => { closeMenu(); s.click(); })));
    document.body.appendChild(menu); moreBtn.setAttribute('aria-expanded', 'true');
    const r = moreBtn.getBoundingClientRect(); const mr = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(r.right - mr.width, Math.max(8, window.innerWidth - mr.width - 8)))}px`;
    menu.style.top = `${r.bottom + 4}px`;
    document.addEventListener('pointerdown', onOutside, true); document.addEventListener('keydown', onEsc);
  };
  moreBtn.addEventListener('click', (e) => { e.stopPropagation(); openMenu(); });

  const nav = navbarEl.classList?.contains('navbar') ? navbarEl : (navbarEl.querySelector?.('.navbar') || navbarEl);
  const navLeft = nav?.querySelector?.('.nav-left');
  const navCenter = nav?.querySelector?.('.nav-center');
  const navRight = rightSlot.classList?.contains('nav-right') ? rightSlot : (nav?.querySelector?.('.nav-right') || rightSlot);
  const overflows = () => {
    if (container.scrollWidth > container.clientWidth + 1 || (navRight && navRight.scrollWidth > navRight.clientWidth + 1)) return true;
    if (nav && nav.scrollWidth > nav.clientWidth + 2) return true;
    const vis = Array.from(container.children).filter((c) => !c.hidden);
    const firstVis = vis[0] || navRight?.firstElementChild;
    const lastVis = vis[vis.length - 1] || navRight?.lastElementChild;
    const cRect = container.getBoundingClientRect();
    const rRect = navRight?.getBoundingClientRect();
    if (firstVis) {
      const fRect = firstVis.getBoundingClientRect();
      if (cRect.width > 0 && fRect.width > 0 && fRect.left < cRect.left - 1) return true;
      if (rRect && rRect.width > 0 && fRect.width > 0 && fRect.left < rRect.left - 1) return true;
      if (navLeft) {
        const lRect = navLeft.getBoundingClientRect();
        if (lRect.width > 0 && fRect.width > 0 && fRect.left < lRect.right + 6) return true;
      }
      if (navCenter) {
        const ncRect = navCenter.getBoundingClientRect();
        if (ncRect.width > 0 && fRect.width > 0 && fRect.left < ncRect.right + 6) return true;
      }
    }
    if (lastVis && rRect && rRect.width > 0) {
      const laRect = lastVis.getBoundingClientRect();
      if (laRect.width > 0 && laRect.right > rRect.right + 1) return true;
    }
    return false;
  };

  let rafPending = false;
  const relayout = () => {
    closeMenu(); syncMoreTitle();
    const managed = getManagedItems();
    managed.forEach((el) => { el.hidden = false; }); moreBtn.hidden = true;
    if (!managed.length || !overflows()) return;
    moreBtn.hidden = false;
    let hiddenCount = 0;
    for (const candidate of orderCandidates(managed)) {
      if (!overflows()) break;
      candidate.hidden = true; hiddenCount += 1;
    }
    if (hiddenCount === 0) moreBtn.hidden = true;
  };
  const scheduleRelayout = () => {
    if (rafPending || typeof requestAnimationFrame !== 'function') return;
    rafPending = true; requestAnimationFrame(() => { rafPending = false; relayout(); });
  };

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRelayout) : null;
  ro?.observe(nav); ro?.observe(rightSlot); if (container !== rightSlot) ro?.observe(container);
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(scheduleRelayout) : null;
  mo?.observe(container, { childList: true }); window.addEventListener('resize', relayout); scheduleRelayout();

  return { relayout, closeMenu, destroy: () => { closeMenu(); ro?.disconnect(); mo?.disconnect(); window.removeEventListener('resize', relayout); moreBtn.remove(); } };
}

export function attachNavResponsive(nav) {
  if (!nav || nav.options.responsive === false || !nav.element) return { update: () => {}, destroy: () => {} };
  nav.element.classList.add('abd-synth-navbar--responsive');
  const compactBp = Number(nav.options.compactMenuBreakpoint ?? 860);
  const navRight = nav.element.querySelector('.nav-right');
  const rightOverflow = nav.options.rightSlot && nav.options.overflowRightSlot !== false
    ? attachNavRightOverflow({ navbarEl: nav.element, rightSlot: navRight, getLocale: () => nav.options.locale })
    : null;

  let isCompact = false;
  const update = (force = false) => {
    const sourceMenus = nav._sourceMenus || nav.options.menus || [];
    const width = nav.element.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const nextCompact = width < compactBp && sourceMenus.length > 1;
    if (force || nextCompact !== isCompact) {
      isCompact = nextCompact;
      nav.element.classList.toggle('abd-synth-navbar--compact', isCompact);
      nav.closeDropdown?.();
      nav._renderMenus(isCompact ? buildCompactMenus(sourceMenus) : sourceMenus);
    }
    rightOverflow?.relayout();
  };

  const onResize = () => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => update(false));
    else update(false);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  ro?.observe(nav.element); window.addEventListener('resize', onResize);
  update(false);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => update(false));

  return { update, destroy: () => { ro?.disconnect(); window.removeEventListener('resize', onResize); rightOverflow?.destroy(); } };
}
