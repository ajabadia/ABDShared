import { createLcdPanel } from '../LcdDisplay/index.js';
import { formatDisplayLines } from '../UnitKit/index.js';

export function mountCanonicalTopLcdBar(hostEl, bridge, {
  badge = 'SYNTH',
  displayBus = null,
  t = (k) => k,
  buildMenu,
  onAction,
  classPrefix = 'abd',
  widthChars = 18,
  defaultPresetName = 'Init Patch',
} = {}) {
  if (!hostEl) return null;
  const bar = document.createElement('div');
  bar.className = `${classPrefix}-top-lcd-bar abd-top-lcd-bar`;
  const leftSlot = document.createElement('div');
  leftSlot.className = `${classPrefix}-lcd-left`;
  const lcdHost = document.createElement('div');
  lcdHost.className = `${classPrefix}-lcd-console`;
  lcdHost.setAttribute('aria-live', 'polite');
  const actionsStack = document.createElement('div');
  actionsStack.className = `${classPrefix}-lcd-actions-stack`;
  const centerGroup = document.createElement('div');
  centerGroup.className = `${classPrefix}-lcd-center`;
  centerGroup.append(lcdHost, actionsStack);
  const navGroup = document.createElement('div');
  navGroup.className = `${classPrefix}-lcd-ops`;
  bar.append(leftSlot, centerGroup, navGroup);
  hostEl.appendChild(bar);

  const menuModel = buildMenu ? buildMenu(bridge) : [
    { label: 'PATCHES', sub: (bridge.listFactoryPresets?.() || []).map((n, i) => ({ label: n.slice(0, widthChars), type: 'action', paramId: `PRESET:${i}` })) },
    { label: 'PANIC (ALL OFF)', type: 'action', paramId: 'PANIC' },
  ];
  let lastCount = (bridge.listFactoryPresets?.() || []).length;
  const syncMenuPresets = () => {
    const cur = bridge.listFactoryPresets?.() || [];
    if (cur.length !== lastCount && menuModel[0]) {
      lastCount = cur.length;
      menuModel[0].sub = cur.map((name, idx) => ({ label: name.slice(0, widthChars), type: 'action', paramId: `PRESET:${idx}` }));
    }
  };

  let busState = null;
  const lcd = createLcdPanel(lcdHost, {
    menu: menuModel,
    lines: 2,
    widthChars,
    idle: () => {
      if (busState && busState.kind !== 'idle') {
        const lines = formatDisplayLines(busState);
        return [String(lines.top || lines.mid || '').slice(0, widthChars), String(lines.bot || lines.mid || '').slice(0, widthChars)];
      }
      const cur = bridge.listFactoryPresets?.() || [];
      const idx = bridge.getPresetIndex?.() ?? 0;
      const total = Math.max(1, cur.length);
      return [
        `${badge} P${String(idx + 1).padStart(3, '0')}/${String(total).padStart(3, '0')}`,
        (bridge.getPresetName?.() || defaultPresetName).slice(0, widthChars),
      ];
    },
    editValue: (item) => String(Math.round((bridge.getParam?.(item?.paramId) ?? 0) * 100) / 100),
    hooks: {
      onEdit: (paramId, delta) => {
        const cur = Number(bridge.getParam?.(paramId) ?? 0);
        const step = paramId.toLowerCase().includes('cutoff') ? 250 : 0.05;
        bridge.setParam?.(paramId, cur + delta * step);
        lcd.repaint?.();
      },
      onAction: (item) => {
        const pid = String(item?.paramId || item || '');
        if (pid === 'PANIC') bridge.allNotesOff?.();
        else if (pid.startsWith('PRESET:')) void bridge.loadFactoryPreset?.(Number(pid.split(':')[1]) || 0);
      },
    },
  });

  const stepPreset = (delta) => {
    const cur = bridge.listFactoryPresets?.() || [];
    if (!cur.length) return;
    void bridge.loadFactoryPreset?.(((bridge.getPresetIndex?.() ?? 0) + delta + cur.length) % cur.length);
    lcd.repaint?.();
  };
  const mkBtn = (label, aria, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'abd-engine-btn';
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    b.addEventListener('click', onClick);
    return b;
  };

  const btnPrev = mkBtn('<', t('lcd.prev'), () => stepPreset(-1));
  const btnNext = mkBtn('>', t('lcd.next'), () => stepPreset(1));
  const btnInit = mkBtn(t('lcd.init'), t('navbar.initPatch'), () => onAction?.('initPatch'));
  const btnFx = mkBtn(t('lcd.fx'), 'FX Rack', () => onAction?.('tabFx'));
  const btnBank = mkBtn(t('lcd.bank'), t('navbar.bankManager'), () => onAction?.('openUnifiedBankManager'));
  const btnPanic = mkBtn(t('lcd.panic'), t('navbar.panic'), () => onAction?.('panic'));
  const btnRnd = mkBtn(t('lcd.rnd'), t('navbar.randomize'), () => onAction?.('randomize'));
  navGroup.append(btnPrev, btnNext, btnInit, btnFx, btnBank, btnPanic, btnRnd);

  const unsubBus = displayBus?.subscribe?.((st) => { busState = st; lcd.repaint?.(); }) || null;
  return {
    el: bar,
    mountTelemetry: ({ gateEl, compareBtn } = {}) => {
      if (gateEl) leftSlot.appendChild(gateEl);
      if (compareBtn) actionsStack.appendChild(compareBtn);
    },
    sync: () => { syncMenuPresets(); lcd.repaint?.(); },
    setLocale: () => {
      btnPrev.setAttribute('aria-label', t('lcd.prev'));
      btnNext.setAttribute('aria-label', t('lcd.next'));
      btnInit.textContent = t('lcd.init');
      btnFx.textContent = t('lcd.fx');
      btnBank.textContent = t('lcd.bank');
      btnPanic.textContent = t('lcd.panic');
      btnRnd.textContent = t('lcd.rnd');
    },
    destroy: () => { unsubBus?.(); lcd.destroy?.(); bar.remove(); },
  };
}
