/**
 * Live UnitKit Showcase in ABDShared/demo/demo.html:
 * Demonstrates the unified 'ms2000' knob sizes (xs/sm/md/lg), declarative card,
 * segmented selector, select, toggle, and light-safe .abd-kit-lcd strip.
 */

import {
  UnitBindingScope,
  createKitCard,
  createKitLcdStrip,
  mountKitSpecCell,
  resolveUnitContext,
} from '../Components/UnitKit/index.js';

const host = document.getElementById('demo-unitkit-host');

if (host) {
  const context = resolveUnitContext('demo_unitkit_showcase');
  const state = {
    cutoff: 2400,
    resonance: 42,
    envAmt: -18,
    fine: 7,
    wave: 0,
    filterType: 1,
    glide: 0,
  };

  const surface = document.createElement('div');
  surface.className = 'abd-kit-surface';
  surface.dataset.engine = 'demo_unitkit_showcase';
  host.appendChild(surface);

  const lcd = createKitLcdStrip(surface, {
    lines: ['UNITKIT // SKIN: MS2000 (0 OVERRIDES)', 'CUTOFF: 2400 Hz | RESO: 42%'],
  });

  const bridge = {
    readParams: () => ({ ...state }),
    setParam: (k, v) => {
      state[k] = v;
      lcd.setLine(1, `${k.toUpperCase()}: ${Math.round(v * 100) / 100}`);
    },
  };

  const scope = new UnitBindingScope(bridge);
  const card = createKitCard(surface, { id: 'showcase-voice', title: 'UnitKit · 4 Knob Sizes & Standard Controls' });

  const specs = [
    { key: 'cutoff', label: 'Cutoff (lg 48)', min: 20, max: 20000, log: true, unit: 'Hz', size: 'lg', defaultValue: 2400 },
    { key: 'resonance', label: 'Reso (md 38)', min: 0, max: 100, intStep: true, unit: '%', size: 'md', defaultValue: 42 },
    { key: 'envAmt', label: 'Env Mod (sm 34)', min: -100, max: 100, intStep: true, bipolar: true, signed: true, size: 'sm', defaultValue: -18 },
    { key: 'fine', label: 'Fine (xs 28)', min: -50, max: 50, intStep: true, bipolar: true, signed: true, unit: 'ct', size: 'xs', defaultValue: 7 },
    { key: 'wave', label: 'Wave', kind: 'segmented', choices: ['SAW', 'SQR', 'TRI'], defaultValue: 0 },
    { key: 'filterType', label: 'Filter Model', kind: 'select', choices: ['24dB Ladder', 'ZDF 4-Pole', 'Diode 303', 'Juno IR3109', 'CEM3320'], defaultValue: 1 },
    { key: 'glide', label: 'Glide', kind: 'toggle', defaultValue: 0 },
  ];

  for (const spec of specs) {
    mountKitSpecCell(card.bodyEl, scope, bridge, spec, { context, locale: 'es' });
  }
  scope.sync();
}
