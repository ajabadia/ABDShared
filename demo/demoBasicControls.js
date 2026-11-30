/**
 * Demo bootstrap: basic shared controls across skins (Knob, Slider, Toggle,
 * Switch, Select, Segmented, NumberBox).
 */

import {
  Knob,
  NumberBox,
  Segmented,
  Select,
  Slider,
  Switch,
  Toggle,
  WAVEFORM_GLYPHS,
  WAVEFORM_NAMES,
} from '../Components/index.js';

const SKINS = ['vector', 'ms2000', 'junio'];
const WAVES = ['Sawtooth', 'Square', 'Sine', 'Triangle'];

function mount(id, build) {
  const host = document.getElementById(id);
  if (host != null) build(host);
}

mount('demo-knobs', (host) => {
  for (const skin of SKINS) {
    const cell = document.createElement('div');
    cell.className = 'demo-knob-cell';
    cell.dataset.skin = skin;
    host.appendChild(cell);
    new Knob(cell, {
      skin,
      size: 72,
      value: 0.4 + Math.random() * 0.4,
      label: skin,
      spriteUrl: '../Assets/assets/junio/knob.png',
    });
  }
});

mount('demo-sliders', (host) => {
  const horizontal = document.createElement('div');
  horizontal.className = 'demo-slider-row';
  new Slider(horizontal, { skin: 'vector', value: 0.6, label: 'vector' });
  new Slider(horizontal, { skin: 'ms2000', value: 0.3, label: 'ms2000' });
  host.appendChild(horizontal);

  const vertical = document.createElement('div');
  vertical.className = 'demo-slider-row';
  new Slider(vertical, { skin: 'vector', orientation: 'vertical', value: 0.7 });
  new Slider(vertical, { skin: 'ms2000', orientation: 'vertical', value: 0.45 });
  new Slider(vertical, { skin: 'junio', orientation: 'vertical', value: 0.55, label: 'junio' });
  host.appendChild(vertical);
});

mount('demo-toggles', (host) => {
  for (const skin of SKINS) {
    new Toggle(host, { skin, label: skin.toUpperCase(), value: skin === 'vector' });
  }
  new Toggle(host, { skin: 'ms2000', label: 'PANIC', momentary: true });
});

mount('demo-toggles-junio', (host) => {
  for (const colorName of ['orange', 'red', 'blue', 'grey', 'white', 'yellow']) {
    new Toggle(host, { skin: 'junio', colorName, value: colorName === 'orange' });
  }
});

mount('demo-hardware-switches', (host) => {
  new Switch(host, { label: 'DISTORTION', value: false, size: 50 });
  new Switch(host, { label: 'SYNC', value: true, size: 50 });
  new Switch(host, { label: 'RING MOD', value: false, size: 44 });
  new Switch(host, { label: 'ANALOG', value: true, size: 56 });
});

mount('demo-selects', (host) => {
  for (const skin of SKINS) {
    new Select(host, { skin, label: skin, options: WAVES, value: 1 });
  }
});

mount('demo-selects-gated', (host) => {
  const log = document.createElement('div');
  log.className = 'demo-label';
  const gated = new Select(host, {
    label: 'DESTINATION',
    value: 3,
    disabled: [2, 3],
    options: [
      'Off',
      'LFO 1',
      { label: 'Pitch Quantize', note: 'Requires the Neurotik engine' },
      { label: 'Spectral Blur', note: 'Requires the Neurotik engine' },
      'Filter Cutoff',
    ],
    onChange: (index) => { log.textContent = `index ${index}`; },
  });
  new Toggle(host, {
    skin: 'ms2000',
    label: 'ENGINE',
    value: false,
    onChange: (isOn) => {
      gated.setDisabled(isOn ? [] : [2, 3]);
      log.textContent = `${isOn ? 'Neurotik' : 'NEURONiK'} · divergent=${gated.isDivergent()}`;
    },
  });
  log.textContent = `NEURONiK · divergent=${gated.isDivergent()}`;
  host.appendChild(log);
});

mount('demo-knobs-bipolar', (host) => {
  const log = document.getElementById('demo-bipolar-log');
  const signed = (v) => `${v > 0.5 ? '+' : ''}${Math.round((v - 0.5) * 200)}`;
  for (const [value, name] of [[0, '-1'], [0.25, '-0.5'], [0.5, '0'], [0.75, '+0.5'], [1, '+1']]) {
    const cell = document.createElement('div');
    cell.className = 'demo-knob-cell';
    host.appendChild(cell);
    new Knob(cell, {
      size: 64,
      value,
      bipolar: true,
      label: name,
      format: signed,
      onChange: (v) => { if (log) log.textContent = `arrastrado a ${signed(v)}`; },
    });
  }
});

const WAVE_OPTIONS = WAVEFORM_NAMES.map((name, index) => ({
  label: name,
  glyph: WAVEFORM_GLYPHS[index],
}));

mount('demo-wave-rows', (host) => new Segmented(host, { options: WAVE_OPTIONS, value: 0, label: 'LFO 1 Wave' }));
mount('demo-wave-led', (host) => new Segmented(host, { options: WAVE_OPTIONS, variant: 'led', value: 2, label: 'LFO 1 Wave' }));
mount('demo-wave-select', (host) => new Select(host, { options: WAVEFORM_NAMES, value: 0, label: 'LFO 1 Wave' }));
mount('demo-wave-gated', (host) => new Segmented(host, { options: WAVE_OPTIONS, variant: 'led', value: 0, disabled: [5], label: 'S&H gated' }));

mount('demo-nb-bpm', (host) => new NumberBox(host, { value: 120, min: 20, max: 400, label: 'Master BPM', unit: 'bpm' }));
mount('demo-nb-channel', (host) => new NumberBox(host, { value: 1, min: 1, max: 16, label: 'MIDI Channel' }));
mount('demo-nb-float', (host) => new NumberBox(host, { value: 0.5, min: 0, max: 1, step: 0.05, integer: false, label: 'Amount' }));
mount('demo-nb-gated', (host) => new NumberBox(host, { value: 7, min: 0, max: 16, label: 'Disabled', disabled: true }));
