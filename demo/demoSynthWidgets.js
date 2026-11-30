/**
 * Demo bootstrap: synth-specific widgets (XYPad, EnvelopePad, LcdPanel,
 * EffectLEDButton, PeakLED, SevenSegmentDisplay, SilverFilmstripKnob, Wheel,
 * TapeEchoVisual, ModMatrix, Drawer).
 */

import {
  EffectLEDButton,
  EnvelopePad,
  ModMatrix,
  PeakLED,
  SevenSegmentDisplay,
  SilverFilmstripKnob,
  TapeEchoVisual,
  Wheel,
  XYPad,
  createDrawer,
  createEnvelopeCurve,
  createLcdPanel,
} from '../Components/index.js';

const SPRITES = '../Assets/assets/junio/';

function mount(id, build) {
  const host = document.getElementById(id);
  if (host != null) build(host);
}

mount('demo-xypads', (host) => {
  const log = document.createElement('div');
  log.className = 'demo-label';
  const mirror = new XYPad(host, { width: 160, height: 160, label: 'MORPH' });
  new XYPad(host, {
    width: 190,
    height: 190,
    label: 'MAIN',
    onDragStart: () => { log.textContent = 'drag start'; },
    onDragEnd: () => { log.textContent += ' -> end'; },
    onChange: (value) => {
      log.textContent = `X ${value.x.toFixed(2)} · Y ${value.y.toFixed(2)}`;
      mirror.setValue(value);
    },
  });
  host.appendChild(log);
});

mount('demo-envelopes', (host) => {
  const log = document.createElement('div');
  log.className = 'demo-label';
  const pad = new EnvelopePad(host, { label: 'ENV' });
  pad.wrapper.style.width = '220px';
  pad.wrapper.style.height = '110px';
  pad.options.onChange = (v) => {
    log.textContent = `A ${v.attack.toFixed(2)} · D ${v.decay.toFixed(2)} · S ${v.sustain.toFixed(2)} · R ${v.release.toFixed(2)}`;
  };
  let phase = 0;
  setInterval(() => {
    phase += 0.08;
    pad.setLevel(Math.abs(Math.sin(phase)) * (1 - pad.getValue().sustain) + 0.05);
  }, 60);
  host.appendChild(log);
});

mount('demo-envelopes-view', (host) => {
  const curve = createEnvelopeCurve({
    controls: [{ id: 'envAttack' }, { id: 'envDecay' }, { id: 'envSustain' }, { id: 'envRelease' }],
    label: 'AMP ENV',
    title: 'Vista ADSR de lectura',
  });
  curve.element.style.width = '220px';
  curve.element.style.height = '110px';
  host.appendChild(curve.element);
  let phase = 0;
  setInterval(() => {
    phase += 0.05;
    curve.setLevel(Math.abs(Math.sin(phase)) * 0.7 + 0.1);
  }, 60);
});

mount('demo-lcd', (host) => {
  const values = { masterLevel: 0.75, midiChannel: 1, reverbMix: 0.3 };
  const lcd = createLcdPanel(host, {
    menu: [
      { label: 'GLOBAL', sub: [{ label: 'MASTER VOL', paramId: 'masterLevel' }, { label: 'MIDI CH', paramId: 'midiChannel' }] },
      { label: 'EFFECTS', sub: [{ label: 'REVERB MIX', paramId: 'reverbMix' }] },
      { label: 'PANIC', type: 'action' },
    ],
    idle: () => ['DEMO SUITE', 'LISTO'],
    editValue: (item) => String(values[item.paramId] ?? ''),
    hooks: {
      onEdit: (paramId, dir) => {
        values[paramId] = Math.min(1, Math.max(0, (values[paramId] ?? 0) + dir * 0.05));
        lcd.screen.preview(1, String(values[paramId]), { durationMs: 600 });
      },
      onAction: () => lcd.screen.message('panic', '¡PANIC!', { priority: 1, durationMs: 1200 }),
    },
  });
  window.__demoLcd = lcd;
});

mount('demo-led-buttons', (host) => {
  for (const color of ['orange', 'yellow', 'beige', 'patch-blue', 'grey', 'red']) {
    new EffectLEDButton(host, { color, label: color, value: color === 'orange' });
  }
  new EffectLEDButton(host, { color: 'red', size: 'tiny', label: 'tiny' });
  new EffectLEDButton(host, { color: 'orange', momentary: true, label: 'PANIC' });
});

mount('demo-peak-leds', (host) => {
  const sprite = new PeakLED(host, { spriteUrl: `${SPRITES}re201_peak_led.png` });
  const css = new PeakLED(host, { useSprite: false });
  let phase = 0;
  setInterval(() => {
    phase = (phase + 0.06) % (Math.PI * 2);
    const hot = Math.sin(phase);
    if (hot > 0.6) { sprite.trigger(); css.trigger(); }
    else if (hot > 0.2) { sprite.setState(true); css.setState(true); }
    else { sprite.setState(false); css.setState(false); }
  }, 80);
});

mount('demo-seven-seg', (host) => {
  const bpm = new SevenSegmentDisplay(host, { digits: 3, value: '120', fontSize: '28px' });
  new SevenSegmentDisplay(host, { digits: 6, value: '000128', fontSize: '20px' });
  let value = 0;
  setInterval(() => {
    value = (value + 1) % 1000;
    bpm.setValue(String(value).padStart(3, '0'));
  }, 200);
});

mount('demo-silver-knobs', (host) => {
  const log = document.createElement('div');
  log.className = 'demo-label';
  new SilverFilmstripKnob(host, { variant: 'preset', value: 0.3, label: 'preset (12)', spriteUrl: `${SPRITES}silver_re201_preset.png`, onChange: (v) => { log.textContent = `preset ${Math.round(v * 11) + 1} / 12`; } });
  new SilverFilmstripKnob(host, { variant: 'normal', value: 0.6, label: 'normal (31)', spriteUrl: `${SPRITES}silver_re201_normal.png`, onChange: (v) => { log.textContent = `normal ${Math.round(v * 30) + 1} / 31`; } });
  host.appendChild(log);
});

mount('demo-wheels', (host) => {
  new Wheel(host, { type: 'pitch', spriteUrl: '../Assets/assets/bender.png' });
  new Wheel(host, { type: 'mod', spriteUrl: '../Assets/assets/bender.png' });
});

mount('demo-tape', (host) => {
  const tape = new TapeEchoVisual(host, { width: 240, height: 92 });
  tape.setBPM(124);
  tape.setSyncEnabled(true);
  tape.setSyncDivision(2);
  tape.setHeadActive(0, true);
  tape.setHeadActive(2, true);
  let phase = 0;
  setInterval(() => {
    phase = (phase + 0.11) % (Math.PI * 2);
    if (Math.sin(phase) > 0.75) tape.triggerPeak();
  }, 90);
});

mount('demo-mod-matrix', async (host) => {
  const status = document.getElementById('demo-mod-matrix-status');
  const say = (t) => { if (status) status.textContent = t; };
  try {
    const res = await fetch('../Contracts/neuronik_modulation_matrix.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contract = await res.json();
    const matrix = new ModMatrix(host, { contract, onAnnounce: say });
    matrix.paint([{ source: 1, destination: 4, amount: 0.6 }, { source: 2, destination: 0, amount: 0.35 }]);
    say(`${matrix.slotCount} huecos · ${contract.sources.length} fuentes · ${contract.destinations.length} destinos`);
  } catch (err) {
    say(`Sirve la demo por HTTP para leer contratos (${err.message}).`);
  }
});

const drawerOpen = document.getElementById('demo-drawer-open');
const drawerLog = document.getElementById('demo-drawer-log');
if (drawerOpen) {
  const drawer = createDrawer({
    id: 'demo-drawer',
    title: 'RUTAS',
    badge: '4 RUTAS',
    onOpen: () => { if (drawerLog) drawerLog.textContent = 'abierto'; },
    onClose: () => { if (drawerLog) drawerLog.textContent = 'cerrado'; },
  });
  const line = document.createElement('p');
  line.style.padding = '16px';
  line.textContent = 'Cajón lateral compartido con trampa de foco accesible.';
  drawer.body.appendChild(line);
  drawerOpen.addEventListener('click', () => drawer.toggle());
}
