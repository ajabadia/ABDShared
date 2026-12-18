import { panic } from './keyboardPanic.js';
import { toggleSustain, toggleSostenuto, toggleSoftPedal } from './keyboardPedals.js';
import { toggleHold } from './keyboardHold.js';
import { toggleRetrig } from './keyboardRetrig.js';
import { setCollapsed, toggleCollapse } from './keyboardCollapse.js';

export function createActionControls(ctx) {
  const { cfg, container } = ctx;
  const autoActionBtns = [];

  // Panic button
  if (cfg.enablePanic) {
    if (ctx.panicBtnId) {
      const panicBtn = document.getElementById(ctx.panicBtnId);
      if (panicBtn) panicBtn.addEventListener('click', () => panic(ctx));
    } else {
      const autoPanic = document.createElement('div');
      autoPanic.className = 'kbd-panic-btn';
      autoPanic.setAttribute('role', 'button');
      autoPanic.setAttribute('tabindex', '0');
      autoPanic.setAttribute('aria-label', 'All Notes Off — Panic (Ctrl+Q)');
      autoPanic.setAttribute('title', 'Panic: All Notes Off (Ctrl+Q)');
      autoPanic.innerHTML = `<span class="kbd-panic-led"></span><span class="kbd-panic-label">ALL <br>OFF</span>`;
      autoPanic.addEventListener('click', () => panic(ctx));
      autoPanic.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); panic(ctx); } });
      autoActionBtns.push(autoPanic);
    }
  }

  // Sustain button
  if (ctx.sustainBtnId) {
    const sustainBtn = document.getElementById(ctx.sustainBtnId);
    if (sustainBtn) sustainBtn.addEventListener('click', () => toggleSustain(ctx));
  } else if (cfg.enableSustain) {
    const autoSustain = document.createElement('div');
    autoSustain.className = 'kbd-sustain-btn';
    autoSustain.setAttribute('role', 'button');
    autoSustain.setAttribute('tabindex', '0');
    autoSustain.setAttribute('aria-label', 'Sustain Pedal On/Off (Ctrl+Space)');
    autoSustain.setAttribute('title', 'Sustain Pedal: Toggle Hold (Ctrl+Space)');
    autoSustain.innerHTML = `<span class="kbd-sustain-led"></span><span class="kbd-sustain-label">SUST</span>`;
    autoSustain.addEventListener('click', () => toggleSustain(ctx));
    autoSustain.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSustain(ctx); } });
    autoActionBtns.push(autoSustain);
  }

  // Hold / Latch button (UX2.4)
  if (ctx.holdBtnId) {
    const holdBtn = document.getElementById(ctx.holdBtnId);
    if (holdBtn) holdBtn.addEventListener('click', () => toggleHold(ctx));
  } else if (cfg.enableHold) {
    const autoHold = document.createElement('div');
    autoHold.className = 'kbd-hold-btn';
    autoHold.setAttribute('role', 'button');
    autoHold.setAttribute('tabindex', '0');
    autoHold.setAttribute('aria-pressed', 'false');
    autoHold.setAttribute('aria-label', 'Hold / Latch Notes On/Off (Ctrl+H or Shift+Click key)');
    autoHold.setAttribute('title', 'Hold / Latch: Pin clicked notes for hands-free editing (Ctrl+H or Shift+Click key)');
    autoHold.innerHTML = `<span class="kbd-hold-led"></span><span class="kbd-hold-label">HOLD</span>`;
    autoHold.addEventListener('click', () => toggleHold(ctx));
    autoHold.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleHold(ctx); } });
    autoActionBtns.push(autoHold);
  }

  // Retrig / Auto-Repeat button (UX2.4)
  if (ctx.retrigBtnId) {
    const retrigBtn = document.getElementById(ctx.retrigBtnId);
    if (retrigBtn) retrigBtn.addEventListener('click', () => toggleRetrig(ctx));
  } else if (cfg.enableRetrig) {
    const autoRetrig = document.createElement('div');
    autoRetrig.className = 'kbd-retrig-btn';
    autoRetrig.setAttribute('role', 'button');
    autoRetrig.setAttribute('tabindex', '0');
    autoRetrig.setAttribute('aria-pressed', 'false');
    autoRetrig.setAttribute('aria-label', 'Retrigger Active Notes On/Off (Alt+R)');
    autoRetrig.setAttribute('title', 'Retrig: Periodically re-trigger held/latched notes while editing envelopes (Alt+R)');
    autoRetrig.innerHTML = `<span class="kbd-retrig-led"></span><span class="kbd-retrig-label">RETRIG</span>`;
    autoRetrig.addEventListener('click', () => toggleRetrig(ctx));
    autoRetrig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRetrig(ctx); } });
    autoActionBtns.push(autoRetrig);
  }

  // Sostenuto button (CC#66)
  if (ctx.sostenutoBtnId) {
    const sostBtn = document.getElementById(ctx.sostenutoBtnId);
    if (sostBtn) sostBtn.addEventListener('click', () => toggleSostenuto(ctx));
  } else if (cfg.enableSostenuto) {
    const autoSost = document.createElement('div');
    autoSost.className = 'kbd-sostenuto-btn';
    autoSost.setAttribute('role', 'button');
    autoSost.setAttribute('tabindex', '0');
    autoSost.setAttribute('aria-label', 'Sostenuto Pedal On/Off (CC#66)');
    autoSost.setAttribute('title', 'Sostenuto Pedal: Hold Active Notes (CC#66)');
    autoSost.innerHTML = `<span class="kbd-sostenuto-led"></span><span class="kbd-sostenuto-label">SOST</span>`;
    autoSost.addEventListener('click', () => toggleSostenuto(ctx));
    autoSost.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSostenuto(ctx); } });
    autoActionBtns.push(autoSost);
  }

  // Soft pedal button (CC#67)
  if (ctx.softPedalBtnId) {
    const softBtn = document.getElementById(ctx.softPedalBtnId);
    if (softBtn) softBtn.addEventListener('click', () => toggleSoftPedal(ctx));
  } else if (cfg.enableSoftPedal) {
    const autoSoft = document.createElement('div');
    autoSoft.className = 'kbd-soft-btn';
    autoSoft.setAttribute('role', 'button');
    autoSoft.setAttribute('tabindex', '0');
    autoSoft.setAttribute('aria-label', 'Soft Pedal On/Off (CC#67)');
    autoSoft.setAttribute('title', 'Soft Pedal: Attenuate Velocity (CC#67)');
    autoSoft.innerHTML = `<span class="kbd-soft-led"></span><span class="kbd-soft-label">SOFT</span>`;
    autoSoft.addEventListener('click', () => toggleSoftPedal(ctx));
    autoSoft.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSoftPedal(ctx); } });
    autoActionBtns.push(autoSoft);
  }

  let actionTray = null;
  if (autoActionBtns.length > 0) {
    actionTray = document.createElement('div');
    actionTray.className = 'kbd-action-controls';
    actionTray.dataset.count = String(autoActionBtns.length);
    actionTray.append(...autoActionBtns);
    container.appendChild(actionTray);
  }

  // Collapse button
  if (cfg.enableCollapse) {
    const chevron = document.createElement('div');
    chevron.className = 'kbd-collapse-btn';
    chevron.setAttribute('role', 'button');
    chevron.setAttribute('tabindex', '0');
    chevron.setAttribute('aria-label', 'Collapse keyboard');
    chevron.setAttribute('title', 'Collapse/Expand keyboard');
    chevron.innerHTML = `<span class="kbd-collapse-chevron">▾</span>`;
    chevron.addEventListener('click', (e) => { e.stopPropagation(); toggleCollapse(ctx); });
    chevron.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleCollapse(ctx); } });
    if (actionTray) {
      actionTray.classList.add('has-collapse');
      actionTray.appendChild(chevron);
    } else {
      container.appendChild(chevron);
    }
    if (cfg.collapsed) setCollapsed(ctx, true);
  }
}
