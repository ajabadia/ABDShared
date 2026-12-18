/**
 * ABDShared — Components/UnitKit/unitKitMetrology.js
 * Shared metrology widgets (`mountKitVoiceLeds`, `mountKitTrafficCounters`) and
 * XSS-safe `bindDisplayBusToLcd` renderer (`compact` | `oled`).
 * Strictly < 130 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { formatDisplayLines } from '../LcdDisplay/displayStateBus.js';

export function mountKitVoiceLeds(host, options = {}) {
  const count = Math.max(1, Math.min(32, Number(options.count) || 12));
  const ledClass = options.ledClass || 'abyssmind-voice-led';
  const onToggle = options.onToggleVoice;
  const wrap = document.createElement('div');
  wrap.className = options.className || 'abyssmind-voice-leds';
  wrap.setAttribute('aria-label', options.ariaLabel || 'Voice activity');

  if (options.label) {
    const lbl = document.createElement('span');
    lbl.className = 'abd-kit-label';
    lbl.textContent = options.label;
    wrap.appendChild(lbl);
  }

  const leds = [];
  for (let i = 0; i < count; i++) {
    const led = document.createElement('span');
    led.className = ledClass;
    led.dataset.el = `voice-led-${i}`;
    led.textContent = String(i + 1);
    led.style.cursor = 'pointer';
    led.setAttribute('role', 'button');
    led.setAttribute('aria-pressed', 'false');
    led.addEventListener('click', () => { if (onToggle) onToggle(i); });
    wrap.appendChild(led);
    leds.push(led);
  }
  if (host) host.appendChild(wrap);

  const setStates = (states = []) => {
    for (let i = 0; i < leds.length; i++) {
      const on = Boolean(states[i]);
      leds[i].classList.toggle('is-active', on);
      leds[i].classList.toggle('is-killed', !on);
      leds[i].setAttribute('aria-pressed', String(on));
    }
  };
  const setMask = (mask) => {
    const m = Math.max(0, Math.min(255, Number(mask) || 0));
    setStates(Array.from({ length: count }, (_, i) => Boolean(m & (1 << i))));
  };
  return {
    el: wrap,
    leds,
    setStates,
    setMask,
    clear: () => setStates([]),
    destroy: () => wrap.remove(),
  };
}

export function mountKitTrafficCounters(host, options = {}) {
  const showNrpn = options.showNrpn !== false;
  const wrap = document.createElement('div');
  wrap.className = options.className || 'abd-kit-traffic';

  const makeCounter = (id, tag, unit) => {
    const item = document.createElement('span');
    item.className = 'abd-kit-traffic-item';
    const kEl = document.createElement('span');
    kEl.className = 'abd-kit-traffic-key';
    kEl.textContent = `${tag}: `;
    const vEl = document.createElement('span');
    vEl.dataset.counter = id;
    vEl.textContent = '0';
    item.append(kEl, vEl);
    if (unit) item.append(document.createTextNode(unit));
    wrap.appendChild(item);
    return vEl;
  };

  const txEl = makeCounter('tx', 'TX', 'B');
  const rxEl = makeCounter('rx', 'RX', 'B');
  const nrpnEl = showNrpn ? makeCounter('nrpn', 'NRPN', '') : null;
  if (host) host.appendChild(wrap);

  const update = ({ txBytes, rxBytes, nrpnCount } = {}) => {
    if (txBytes !== undefined) txEl.textContent = String(Math.max(0, Math.round(Number(txBytes) || 0)));
    if (rxBytes !== undefined) rxEl.textContent = String(Math.max(0, Math.round(Number(rxBytes) || 0)));
    if (nrpnEl && nrpnCount !== undefined) nrpnEl.textContent = String(Math.max(0, Math.round(Number(nrpnCount) || 0)));
  };
  return {
    el: wrap,
    update,
    reset: () => update({ txBytes: 0, rxBytes: 0, nrpnCount: 0 }),
    destroy: () => wrap.remove(),
  };
}

export function bindDisplayBusToLcd(bus, targetEl, options = {}) {
  const variant = options.variant === 'oled' ? 'oled' : 'compact';
  if (!bus || !targetEl) return () => {};

  const renderOled = (lines) => {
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
  };

  return bus.subscribe((state) => {
    targetEl.dataset.displayKind = state.kind;
    const lines = formatDisplayLines(state);
    if (variant === 'oled') renderOled(lines);
    else targetEl.textContent = lines.compact;
  });
}
