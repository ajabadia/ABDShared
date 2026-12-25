/**
 * ABDShared — demo/galleryApp.js
 * Interactive UnitKit v3 + 20-Theme + Canonical SynthNavBar showcase.
 * Strictly < 200 lines.
 */

import { THEME_FAMILIES, getThemeFamily } from '../Components/Theme/themeCatalog.js';
import {
  buildCanonicalSynthMenus,
  createCanonicalSynthHud,
  createSynthNavBar,
} from '../Components/SynthNavBar/index.js';
import {
  CHASSIS_CHEEKS,
  CHASSIS_SURFACES,
  CONTROL_VARIANTS,
  UnitBindingScope,
  mountUnitKitV3Surface,
} from '../Components/UnitKit/index.js';

const cddSpec = await fetch('../Contracts/roland_d50_parameter_spec.json').then((r) => r.json());
const state = {
  u_structure: 0,
  bendRange: 2,
  portaTime: 20,
  reverbBalance: 40,
  totalVolume: 85,
};

const bridge = {
  getParam: (k) => state[k] ?? 0,
  setParam: (k, v) => { state[k] = v; },
  setModMatrixSlot: () => {},
};

const hud = createCanonicalSynthHud({ polarity: 'dark', locale: 'es', deviceShortName: 'GALLERY', maxVoices: 16 });
createSynthNavBar({
  container: document.getElementById('gallery-navbar'),
  brand: { title: 'UnitKit v3 Gallery', subtitle: '20 Temas · CDD v2.0' },
  menus: buildCanonicalSynthMenus({ productName: 'UnitKit v3 Gallery' }),
  rightSlot: hud.el,
  locale: 'es',
});

const famSel = document.getElementById('gal-family');
const polSel = document.getElementById('gal-polarity');
const surfSel = document.getElementById('gal-surface');
const cheekSel = document.getElementById('gal-cheeks');
const varSel = document.getElementById('gal-variant');
const stage = document.getElementById('gallery-stage');

for (const f of THEME_FAMILIES) famSel.add(new Option(f.label, f.family));
for (const s of CHASSIS_SURFACES) surfSel.add(new Option(s, s));
for (const c of CHASSIS_CHEEKS) cheekSel.add(new Option(c, c));
for (const v of CONTROL_VARIANTS) varSel.add(new Option(v, v));

const applyTheme = () => {
  const fam = getThemeFamily(famSel.value) || THEME_FAMILIES[0];
  const id = polSel.value === 'light' ? fam.lightId : fam.darkId;
  document.documentElement.setAttribute('data-theme', id);
  document.body.setAttribute('data-theme', id);
  hud.setPolarity(polSel.value);
};

let mountedSurface = null;
const scope = new UnitBindingScope(bridge);

const renderSurface = () => {
  mountedSurface?.destroy();
  const variant = varSel.value || 'ms2000';
  mountedSurface = mountUnitKitV3Surface(stage, scope, bridge, {
    productId: 'UnitKitGallery',
    chassis: { surface: surfSel.value || 'anodized-dark', cheeks: cheekSel.value || 'wood-walnut' },
    uiDefaults: { variant, size: 'md' },
    blocks: [
      {
        id: 'wg',
        order: 1,
        title: 'Wave Generator (CDD v2.0)',
        subgroups: [{ id: 'osc', frame: 'silkscreen', controls: [
          { paramId: 'bendRange', size: 'lg' },
          { paramId: 'u_structure', kind: 'select' },
        ] }],
      },
      {
        id: 'tvf',
        order: 2,
        title: 'TVF Filter & Amp',
        basic: [
          { paramId: 'portaTime', size: 'lg' },
          { paramId: 'reverbBalance', size: 'md' },
          { paramId: 'totalVolume', kind: 'fader' },
        ],
      },
      {
        id: 'visuals',
        order: 3,
        title: 'Unified Visual Elements',
        basic: [
          { id: 'gal_lcd', label: 'Display', kind: 'lcd', lines: ['UNITKIT V3', variant.toUpperCase()] },
          { id: 'gal_vu', label: 'Output VU', kind: 'vu' },
          { id: 'gal_led', label: 'Peak', kind: 'led', defaultValue: 1 },
          { id: 'gal_adsr', label: 'Envelope', kind: 'adsr' },
          { id: 'gal_xy', label: 'Vector XY', kind: 'xy-pad' },
        ],
      },
    ],
  }, { locale: 'es', cddSpec });
  scope.sync();
};

famSel.addEventListener('change', applyTheme);
polSel.addEventListener('change', applyTheme);
surfSel.addEventListener('change', () => mountedSurface?.setChassis({ surface: surfSel.value }));
cheekSel.addEventListener('change', () => mountedSurface?.setChassis({ cheeks: cheekSel.value }));
varSel.addEventListener('change', renderSurface);

famSel.value = 'ms2000';
surfSel.value = 'anodized-dark';
cheekSel.value = 'wood-walnut';
applyTheme();
renderSurface();
