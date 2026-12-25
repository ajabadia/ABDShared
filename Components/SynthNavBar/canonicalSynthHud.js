/**
 * ABDShared — Components/SynthNavBar/canonicalSynthHud.js
 * Universal right-slot HUD for every standalone synth SynthNavBar.
 * Strictly < 200 lines. Zero emojis.
 */

import { CompactStereoVu } from '../Controls/compactStereoVu.js';
import { createMidiActivityLed } from '../Controls/MidiActivityLed.js';
import { createKitStatusPill } from '../UnitKit/unitKitCards.js';
import { NAV_REDO_SVG, NAV_UNDO_SVG } from './standardNavHelpers.js';

const HUD_TEXT = Object.freeze({
  en: {
    hwScan: 'Scan', voices: 'Voices', midi: 'MIDI', route: 'MIDI Route',
    audioIdle: 'Off', audioReady: 'Audio ON', light: 'Light', dark: 'Dark',
    undo: 'Undo', redo: 'Redo', hwTitle: 'Detect hardware',
  },
  es: {
    hwScan: 'Buscar', voices: 'Voces', midi: 'MIDI', route: 'Ruta MIDI',
    audioIdle: 'Off', audioReady: 'Audio ON', light: 'Claro', dark: 'Oscuro',
    undo: 'Deshacer', redo: 'Rehacer', hwTitle: 'Detectar hardware',
  },
});

const normRoute = (m) => {
  const s = String(m || 'int').toLowerCase();
  if (s === 'a+b' || s === 'both') return 'both';
  if (s === 'ext') return 'ext';
  return 'int';
};

export function createCanonicalSynthHud({
  polarity = 'dark',
  locale = 'es',
  deviceShortName = 'HW',
  maxVoices = 16,
  classPrefix = 'abd',
  showMidiButton = true,
  callbacks = {},
} = {}) {
  let curLang = locale === 'en' ? 'en' : 'es';
  let curPol = polarity === 'light' ? 'light' : 'dark';
  const txt = () => HUD_TEXT[curLang];

  const el = document.createElement('div');
  el.className = `${classPrefix}-nav-hud`;

  const makeClickablePill = (label, value, dataEl, prio, onClick) => {
    const p = createKitStatusPill(el, { label, value, hasLed: true, lit: false });
    p.pillEl.classList.add(`${classPrefix}-clickable-pill`);
    p.pillEl.setAttribute('role', 'button');
    p.pillEl.setAttribute('tabindex', '0');
    p.pillEl.dataset.el = dataEl;
    p.pillEl.dataset.navPriority = String(prio);
    p.pillEl.addEventListener('click', onClick);
    p.pillEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
    });
    return p;
  };

  const hwPill = makeClickablePill('HW', txt().hwScan, 'hw-scan', 5, () => callbacks.onScanHardware?.());
  hwPill.pillEl.title = txt().hwTitle;

  const audioPill = makeClickablePill('WASM', txt().audioIdle, 'audio-enable', 6, () => callbacks.onInitAudio?.());
  audioPill.pillEl.classList.add(`${classPrefix}-audio-pill`);

  const voicesPill = createKitStatusPill(el, { label: txt().voices, value: `0/${maxVoices}`, hasLed: false, lit: true });
  voicesPill.pillEl.dataset.navPriority = '1';

  const vuHost = document.createElement('div');
  vuHost.className = `${classPrefix}-hud-vu`;
  vuHost.dataset.navPriority = '4';
  el.appendChild(vuHost);
  const vuMeter = new CompactStereoVu(vuHost, { showModal: true, title: 'Stereo VU' });

  const midiLed = createMidiActivityLed(el, { label: txt().midi, holdMs: 90, ariaLabel: txt().midi });
  midiLed.element.dataset.navPriority = '2';

  const routeGroup = document.createElement('div');
  routeGroup.className = `${classPrefix}-route-group`;
  routeGroup.setAttribute('role', 'group');
  routeGroup.setAttribute('aria-label', txt().route);
  routeGroup.dataset.navPriority = '3';
  const routeBtns = {};
  for (const mode of ['int', 'ext', 'both']) {
    const rb = document.createElement('button');
    rb.type = 'button';
    rb.className = `${classPrefix}-route-btn`;
    rb.textContent = mode === 'int' ? 'INT' : (mode === 'ext' ? 'EXT' : 'A+B');
    rb.setAttribute('aria-pressed', mode === 'int' ? 'true' : 'false');
    rb.addEventListener('click', () => callbacks.onRouteMode?.(mode));
    routeBtns[mode] = rb;
    routeGroup.appendChild(rb);
  }
  el.appendChild(routeGroup);

  const mkBtn = (dataEl, prio, html, aria, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'abd-engine-btn';
    b.dataset.el = dataEl;
    b.dataset.navPriority = String(prio);
    b.innerHTML = html;
    b.setAttribute('aria-label', aria);
    b.title = aria;
    b.addEventListener('click', onClick);
    el.appendChild(b);
    return b;
  };

  const undoBtn = mkBtn('undo-btn', 7, NAV_UNDO_SVG, txt().undo, () => callbacks.onUndo?.());
  undoBtn.disabled = true;
  const redoBtn = mkBtn('redo-btn', 7, NAV_REDO_SVG, txt().redo, () => callbacks.onRedo?.());
  redoBtn.disabled = true;
  const midiBtn = showMidiButton ? mkBtn('audio-midi-btn', 5, 'MIDI', 'Audio & MIDI', () => callbacks.onOpenAudioMidi?.()) : null;
  const themeBtn = mkBtn('theme-toggle', 8, curPol === 'dark' ? txt().light : txt().dark, 'Theme', () => callbacks.onToggleTheme?.());
  const langBtn = mkBtn('locale-toggle', 9, curLang.toUpperCase(), 'Language', () => callbacks.onToggleLocale?.());

  return {
    el, vuMeter, voicesPill, midiLed,
    setRouteMode(mode) {
      const n = normRoute(mode);
      for (const [k, btn] of Object.entries(routeBtns)) btn.setAttribute('aria-pressed', k === n ? 'true' : 'false');
    },
    setHardwareStatus(st = {}) {
      hwPill.setLit(Boolean(st.connected));
      hwPill.setValue(st.scanning ? '...' : (st.connected ? (st.portName || deviceShortName).slice(0, 12) : txt().hwScan));
    },
    setHistoryStatus(st = {}) { undoBtn.disabled = !st.canUndo; redoBtn.disabled = !st.canRedo; },
    pulseMidi(dir = 'tx') { midiLed.pulse?.(dir); },
    setAudioStatus(status, detail) {
      const ready = status === 'ready' || status === 'running';
      audioPill.setLit(ready);
      audioPill.setValue(ready ? (detail || txt().audioReady) : txt().audioIdle);
    },
    setPolarity(pol) {
      curPol = pol === 'light' ? 'light' : 'dark';
      themeBtn.textContent = curPol === 'dark' ? txt().light : txt().dark;
    },
    setLocale(loc) {
      curLang = loc === 'en' ? 'en' : 'es';
      langBtn.textContent = curLang.toUpperCase();
      voicesPill.setLabel?.(txt().voices);
      themeBtn.textContent = curPol === 'dark' ? txt().light : txt().dark;
      if (midiBtn) midiBtn.title = 'Audio & MIDI';
      undoBtn.setAttribute('aria-label', txt().undo);
      redoBtn.setAttribute('aria-label', txt().redo);
    },
    destroy() { vuMeter.destroy?.(); midiLed.destroy?.(); el.remove(); },
  };
}
