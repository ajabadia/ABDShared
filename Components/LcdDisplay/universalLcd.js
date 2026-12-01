/**
 * ABDShared — Components/LcdDisplay/universalLcd.js
 * Canonical Universal LCD Component unifying 4 suite form factors (`strip`, `character`,
 * `oled`, `seven-segment`) on top of `DisplayStateBus` (`P0..P4` arbitration & anti-echo).
 * Strictly < 165 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createLcdPanel } from './LcdPanel.js';
import { createLcdScreen } from './LcdScreen.js';
import { SevenSegmentDisplay } from './SevenSegmentDisplay.js';
import { createDisplayStateBus, formatDisplayLines } from './displayStateBus.js';

function renderOledDom(targetEl, lines) {
  targetEl.replaceChildren();
  if (lines.top) {
    const top = document.createElement('span');
    top.className = 'lcd-label';
    top.textContent = lines.top;
    targetEl.append(top, document.createElement('br'));
  }
  const mid = document.createElement('strong');
  mid.textContent = lines.mid;
  targetEl.appendChild(mid);
  if (lines.bot) {
    const bot = document.createElement('span');
    bot.className = 'lcd-val lcd-value';
    bot.textContent = lines.bot;
    targetEl.append(document.createElement('br'), bot);
  }
}

export function mountUniversalLcd(container, options = {}) {
  const variant = options.variant || 'strip';
  const ownsBus = !options.bus;
  const bus = options.bus || createDisplayStateBus(options);
  const idleLines = [options.idleTitle || 'INITIAL PATCH', options.idleSubtitle || ''];
  const digits = Math.max(1, Number(options.digits) || 3);
  const idleCode = String(options.idleCode || 'P01');

  let root = null;
  let unsub = () => {};
  let destroyInner = () => {};
  let lineEls = [];

  if (variant === 'strip') {
    const lineCount = options.lines === 1 ? 1 : (options.lines === 2 ? 2 : (options.inPlace ? 1 : 2));
    root = options.inPlace && container ? container : document.createElement('div');
    if (!options.inPlace) {
      root.className = `abd-kit-lcd${options.className ? ` ${options.className}` : ''}`;
      container?.appendChild(root);
    }
    if (lineCount === 1 && options.inPlace) {
      unsub = bus.subscribe((st) => {
        root.dataset.displayKind = st.kind;
        root.textContent = formatDisplayLines(st).compact;
      });
    } else {
      lineEls = Array.from({ length: lineCount }, (_, idx) => {
        const l = document.createElement('div');
        l.className = `abd-kit-lcd-line${idx > 0 ? ' abd-kit-lcd-line--sub' : ''}`;
        root.appendChild(l);
        return l;
      });
      unsub = bus.subscribe((st) => {
        root.dataset.displayKind = st.kind;
        const fmt = formatDisplayLines(st);
        if (lineEls[0]) lineEls[0].textContent = lineCount === 1 ? fmt.compact : fmt.line1;
        if (lineEls[1]) lineEls[1].textContent = fmt.line2;
      });
    }
    destroyInner = () => { if (!options.inPlace) root.remove(); else lineEls.forEach((l) => l.remove()); };
  } else if (variant === 'character') {
    const hasMenu = Array.isArray(options.menu) && options.menu.length > 0;
    if (hasMenu) {
      const panel = createLcdPanel(container, {
        ...options,
        idle: () => { const f = formatDisplayLines(bus.getState()); return [f.line1, f.line2]; },
        onIdleLinesChange: () => bus.syncMenuState(panel.machine.snapshot()),
      });
      root = panel.screen.root;
      const syncMenu = () => {
        const snap = panel.machine.snapshot();
        const ev = snap.state === 'edit' && options.editValue ? String(options.editValue(snap.editing) ?? '') : '';
        bus.syncMenuState(snap, ev);
      };
      for (const btn of Object.values(panel.buttons)) btn.addEventListener('pointerdown', () => queueMicrotask(syncMenu));
      unsub = bus.subscribe((st) => {
        root.dataset.displayKind = st.kind;
        if (st.kind === 'menu') return;
        const f = formatDisplayLines(st);
        panel.screen.setLine(0, f.line1);
        panel.screen.setLine(1, f.line2);
      });
      destroyInner = () => panel.destroy();
    } else {
      const screen = createLcdScreen(container, options);
      root = screen.root;
      unsub = bus.subscribe((st) => {
        root.dataset.displayKind = st.kind;
        const f = formatDisplayLines(st);
        screen.setLine(0, f.line1);
        screen.setLine(1, f.line2);
      });
      destroyInner = () => screen.destroy();
    }
  } else if (variant === 'oled') {
    root = options.inPlace && container ? container : document.createElement('div');
    if (!options.inPlace) {
      root.className = `abd-kit-lcd abd-lcd-oled${options.className ? ` ${options.className}` : ''}`;
      container?.appendChild(root);
    }
    unsub = bus.subscribe((st) => {
      root.dataset.displayKind = st.kind;
      renderOledDom(root, formatDisplayLines(st));
    });
    destroyInner = () => { if (!options.inPlace) root.remove(); else root.replaceChildren(); };
  } else if (variant === 'seven-segment') {
    const seg = new SevenSegmentDisplay(container, {
      digits,
      color: options.color || 'var(--abd-kit-accent, currentColor)',
      fontSize: options.fontSize || '24px',
      value: idleCode,
    });
    root = seg.wrapper;
    unsub = bus.subscribe((st) => {
      root.dataset.displayKind = st.kind;
      const f = formatDisplayLines(st);
      const raw = st.kind === 'idle' ? (options.getIdleCode?.(st) || idleCode) : (f.seg || idleCode);
      seg.setValue(String(raw).slice(-digits));
    });
    destroyInner = () => seg.destroy();
  }

  return {
    variant,
    bus,
    el: root,
    setLine(index, text) {
      if (index === 0) idleLines[0] = String(text ?? '');
      else idleLines[1] = String(text ?? '');
      bus.setIdleLines(idleLines);
    },
    destroy() {
      unsub();
      destroyInner();
      if (ownsBus) bus.destroy();
    },
  };
}
