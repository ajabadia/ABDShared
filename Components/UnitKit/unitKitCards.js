/**
 * ABDShared — Components/UnitKit/unitKitCards.js
 * Canonical DOM builders for cards, sub-cards, sub-tabs, telemetry pills & theme-safe LCDs.
 * Shared across Synth Engine panels and FX Faceplates. Strictly < 200 lines.
 */

let kitDomUid = 0;

export function createKitCard(host, options = {}) {
  const cardEl = document.createElement('section');
  cardEl.className = `abd-kit-card${options.className ? ` ${options.className}` : ''}`;
  if (options.id) cardEl.dataset.sec = String(options.id);

  let headEl = null;
  let titleEl = null;
  let actionsEl = null;
  const actions = Array.isArray(options.actions) ? options.actions : [];

  if (options.title || options.hasHeaderActions || actions.length > 0 || options.collapsible) {
    headEl = document.createElement('div');
    headEl.className = 'abd-kit-card-head';
    titleEl = document.createElement('h4');
    titleEl.className = 'abd-kit-card-title';
    titleEl.textContent = options.title || '';
    actionsEl = document.createElement('div');
    actionsEl.className = 'abd-kit-card-actions';
    headEl.append(titleEl, actionsEl);
    cardEl.appendChild(headEl);
  }

  const bodyEl = document.createElement('div');
  bodyEl.className = options.bodyClassName || 'abd-kit-controls';
  if (options.slotsId) bodyEl.dataset.slots = String(options.slotsId);
  cardEl.appendChild(bodyEl);

  let collapsed = Boolean(options.collapsed);
  let collapseBtn = null;
  function setCollapsed(next) {
    collapsed = Boolean(next);
    bodyEl.hidden = collapsed;
    cardEl.classList.toggle('is-collapsed', collapsed);
    if (collapseBtn) {
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
      collapseBtn.textContent = collapsed ? '▸' : '▾';
    }
  }

  const api = {
    cardEl, headEl, titleEl, actionsEl, bodyEl, setCollapsed, isCollapsed: () => collapsed,
    setTitle(text) { if (titleEl) titleEl.textContent = text; },
  };
  for (const act of actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-xs btn-outline';
    if (act.id) btn.dataset.action = String(act.id);
    btn.textContent = act.label || '';
    btn.title = act.title || act.label || '';
    btn.addEventListener('click', (e) => act.onClick?.(e, api));
    actionsEl?.appendChild(btn);
  }
  if (options.collapsible) {
    collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'btn btn-xs btn-outline abd-kit-card-collapse';
    collapseBtn.addEventListener('click', () => setCollapsed(!collapsed));
    actionsEl?.appendChild(collapseBtn);
    setCollapsed(collapsed);
  }

  if (host) host.appendChild(cardEl);
  return api;
}

export function createKitSubCard(host, options = {}) {
  const subCardEl = document.createElement('div');
  subCardEl.className = `abd-kit-subcard${options.className ? ` ${options.className}` : ''}`;
  if (options.id) subCardEl.dataset.subsec = String(options.id);

  let titleEl = null;
  if (options.title) {
    titleEl = document.createElement('h5');
    titleEl.className = 'abd-kit-subcard-title';
    titleEl.textContent = options.title;
    subCardEl.appendChild(titleEl);
  }

  const bodyEl = document.createElement('div');
  bodyEl.className = options.bodyClassName || 'abd-kit-controls';
  if (options.slotsId) bodyEl.dataset.slots = String(options.slotsId);
  subCardEl.appendChild(bodyEl);

  if (host) host.appendChild(subCardEl);
  return { subCardEl, titleEl, bodyEl };
}

export function createKitSubTabs(host, options = {}) {
  const uid = `abd-ksub-${++kitDomUid}`;
  const barEl = document.createElement('div');
  barEl.className = 'abd-kit-subtabs';
  barEl.setAttribute('role', 'tablist');
  if (options.ariaLabel) barEl.setAttribute('aria-label', options.ariaLabel);

  const tabs = options.tabs || [];
  let activeId = options.activeId ?? tabs[0]?.id ?? '';
  const buttons = tabs.map((t, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'abd-kit-subtab';
    btn.id = `${uid}-${t.id}`;
    btn.dataset.subtab = String(t.id);
    btn.setAttribute('role', 'tab');
    const sel = t.id === activeId || (idx === 0 && !activeId);
    btn.setAttribute('aria-selected', sel ? 'true' : 'false');
    btn.tabIndex = sel ? 0 : -1;
    btn.textContent = t.label;
    btn.addEventListener('click', () => select(t.id, false));
    barEl.appendChild(btn);
    return { id: t.id, btn };
  });

  function select(nextId, moveFocus = false) {
    activeId = nextId;
    for (const item of buttons) {
      const sel = item.id === activeId;
      item.btn.setAttribute('aria-selected', sel ? 'true' : 'false');
      item.btn.tabIndex = sel ? 0 : -1;
      if (sel && moveFocus) item.btn.focus();
    }
    options.onChange?.(activeId);
  }

  barEl.addEventListener('keydown', (e) => {
    const cur = buttons.findIndex((x) => x.btn === document.activeElement);
    if (cur < 0 || buttons.length === 0) return;
    const map = {
      ArrowRight: (cur + 1) % buttons.length,
      ArrowLeft: (cur - 1 + buttons.length) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    select(buttons[map[e.key]].id, true);
  });

  if (host) host.appendChild(barEl);
  return { barEl, select, getActiveId: () => activeId };
}

export function createKitStatusPill(host, options = {}) {
  const pillEl = document.createElement('span');
  pillEl.className = 'abd-kit-pill';
  pillEl.dataset.lit = options.lit ? 'true' : 'false';
  if (options.hasLed !== false) {
    const led = document.createElement('span');
    led.className = 'abd-kit-led';
    led.setAttribute('aria-hidden', 'true');
    pillEl.appendChild(led);
  }
  const lblEl = document.createElement('span');
  lblEl.textContent = options.label || '';
  pillEl.appendChild(lblEl);

  let valEl = null;
  if (options.value !== undefined) {
    valEl = document.createElement('span');
    valEl.className = 'abd-kit-pill-val';
    valEl.textContent = String(options.value);
    pillEl.appendChild(valEl);
  }
  if (host) host.appendChild(pillEl);
  return {
    pillEl,
    setValue(text) { if (valEl) valEl.textContent = String(text); },
    setLit(lit) { pillEl.dataset.lit = lit ? 'true' : 'false'; },
  };
}

export function createKitLcdStrip(host, options = {}) {
  const lcdEl = document.createElement('div');
  lcdEl.className = 'abd-kit-lcd';
  const lines = (options.lines?.length ? options.lines : ['', '']).map((txt, idx) => {
    const el = document.createElement('div');
    el.className = `abd-kit-lcd-line${idx > 0 ? ' abd-kit-lcd-line--sub' : ''}`;
    el.textContent = txt;
    lcdEl.appendChild(el);
    return el;
  });
  if (host) host.appendChild(lcdEl);
  return {
    lcdEl,
    setLine(index, text) { if (lines[index]) lines[index].textContent = String(text ?? ''); },
  };
}
