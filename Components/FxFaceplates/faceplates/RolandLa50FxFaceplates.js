/**
 * ABDShared -- Components/FxFaceplates/faceplates/RolandLa50FxFaceplates.js
 * Bespoke 19'' Faceplates for Roland LA-50 / MT-32 / CM-32L Rack Effects sobre UnitFxShell + UnitKit.
 * Base declarativa compartida por los 21 algoritmos de RolandLa50, RolandJvGs, Ms2000, Neuron y BoutiqueClones.
 * Strict line limit: < 200 lines. 0 overrides (skin 'ms2000'), 0 #hex/rgb.
 */

import { UnitFxShell, mountKitSegmented } from '../../UnitKit/index.js';

const LOW_HZ = [63, 75, 88, 105, 125, 150, 175, 210, 250, 300, 350, 420, 500, 600, 700, 1000];
const HIGH_HZ = [250, 300, 350, 420, 500, 600, 700, 840, 1000, 1200, 1400, 1700, 2000, 2400, 2800, 3400, 4000, 4800, 5600, 6700, 8000, 8400];
const Q_VALS = ['0.3', '0.5', '0.7', '1.0', '1.4', '2.0', '3.0', '4.2', '6.0'];
const fmtPct = (v) => `${Math.round(v * 100)}%`;
const fmtDb = (v) => `${v >= 0.5 ? '+' : ''}${Math.round((v - 0.5) * 24)} dB`;

const ROLAND_FX_SPECS = {
  roland_boss_reverb: {
    cls: 'abd-roland-boss-reverb-faceplate',
    skin: 'pg1000',
    banner: 'ROLAND LA-50 BOSS REVERB (MB87136)',
    sub: '32-PROGRAM HARDWARE DSP',
    image: 'assets/fx/models/roland_boss_reverb.webp',
    modeKey: 'program',
    modes: [['03 HALL', 2 / 31], ['08 ROOM', 7 / 31], ['17 BRIGHT', 16 / 31], ['26 REV GATE', 25 / 31]],
    outputTopology: true,
    knobs: [
      ['program', 'PROGRAM 1-32', 0.065, (v) => String(Math.round(v * 31) + 1).padStart(2, '0')],
      ['level', 'WET LEVEL', 0.85, fmtPct],
      ['mix', 'DRY / WET', 0.5, fmtPct],
    ],
  },
  roland_mt32_reverb: {
    cls: 'abd-roland-mt32-reverb-faceplate',
    skin: 'pg1000',
    banner: 'ROLAND MT-32 / CM-32L BOSS REVERB',
    sub: 'LA-MIDI CHIP MATRIX',
    image: 'assets/fx/models/roland_mt32_reverb.webp',
    modeKey: 'revMode',
    modes: [['ROOM', 0.0], ['HALL', 0.34], ['PLATE', 0.67], ['TAP DELAY', 1.0]],
    chipToggle: true,
    knobs: [
      ['revMode', 'MODE', 0.0, (v) => ['ROOM', 'HALL', 'PLATE', 'TAP DELAY'][Math.min(3, Math.floor(v * 3.99))]],
      ['time', 'REV TIME', 0.5, (v) => `${Math.round(1 + v * 7)}/8`],
      ['chipMode', 'CHIP', 1.0, (v) => (v >= 0.5 ? 'MT-32' : 'CM-32L')],
      ['level', 'WET LEVEL', 0.85, fmtPct],
      ['mix', 'DRY / WET', 0.45, fmtPct],
    ],
  },
  roland_multi_chorus: {
    cls: 'abd-roland-multi-chorus-faceplate',
    skin: 'pg1000',
    banner: 'ROLAND LA-50 BBD MULTI-CHORUS',
    sub: '8-MODE ANALOG BBD LINE',
    image: 'assets/fx/models/roland_multi_chorus.webp',
    modeKey: 'chorusMode',
    modes: ['CHR 1', 'CHR 2', 'CHR 3', 'CHR 4', 'FB CHR', 'FLG 1', 'FLG 2', 'TREM'].map((lbl, i) => [lbl, i / 7]),
    knobs: [
      ['rate', 'LFO RATE', 0.42, (v) => `${Math.round(v * 100)}`],
      ['depth', 'MOD DEPTH', 0.68, fmtPct],
      ['mix', 'DRY / WET', 0.65, fmtPct],
    ],
  },
  roland_tone_eq: {
    cls: 'abd-roland-tone-eq-faceplate',
    skin: 'pg1000',
    banner: 'ROLAND LA-50 PARAMETRIC TONE EQ',
    sub: '2-BAND SHELF + HIGH PEAK',
    image: 'assets/fx/models/roland_tone_eq.webp',
    knobs: [
      ['lowGain', 'LOW GAIN', 0.5, fmtDb],
      ['lowFreq', 'LOW FREQ', 0.27, (v) => `${LOW_HZ[Math.min(15, Math.round(v * 15))]} Hz`],
      ['highGain', 'HIGH GAIN', 0.5, fmtDb],
      ['highFreq', 'HIGH FREQ', 0.57, (v) => `${HIGH_HZ[Math.min(21, Math.round(v * 21))]} Hz`],
      ['highQ', 'HIGH Q', 0.25, (v) => Q_VALS[Math.min(8, Math.round(v * 8))]],
      ['mix', 'DRY / WET', 1.0, fmtPct],
    ],
  },
};

/** Interactive UnitFxShell controller shared across the 21 declarative rack FX faceplates. */
export class RolandLa50FxFaceplate {
  constructor(container, bridge, options = {}) {
    const desc = bridge?.getDescriptor?.() || {};
    this.algoId = options.algoId || desc.algoId || 'roland_boss_reverb';
    const spec = options.spec || ROLAND_FX_SPECS[this.algoId] || ROLAND_FX_SPECS.roland_boss_reverb;

    const shellOpts = spec.skin === 'pg1000'
      ? {
          ...options,
          skin: 'pg1000',
          controlMap: { continuous: 'fader', choice: 'segmented', discrete: 'segmented', select: 'segmented' },
          faderSizes: { sm: 54, md: 64, lg: 86 },
        }
      : options;
    const visMount = (spec.chipToggle || spec.outputTopology) ? (visHost, sh) => {
      const row = document.createElement('div');
      row.className = 'abd-kit-row';
      visHost.appendChild(row);
      const onVis = (k, v) => sh.scope.setParamVisual(k, v);
      if (spec.chipToggle) {
        mountKitSegmented(row, sh.scope, bridge, {
          key: 'chipMode', label: 'CHIP', variant: 'led', defaultValue: 1,
          choices: [{ label: 'CM-32L', value: 0 }, { label: 'MT-32', value: 1 }],
        }, { locale: sh.locale, context: sh.context, onParamInput: onVis });
      }
      if (spec.outputTopology) {
        mountKitSegmented(row, sh.scope, bridge, {
          key: 'outputMode', label: 'OUTPUT MODE', variant: 'led', defaultValue: 0,
          choices: [
            { label: 'U+L -> REV', value: 0 },
            { label: 'U -> REV', value: 1 / 3 },
            { label: 'L -> REV', value: 2 / 3 },
            { label: 'REV ONLY', value: 1 },
          ],
        }, { locale: sh.locale, context: sh.context, onParamInput: onVis });
      }
    } : undefined;

    this.shell = new UnitFxShell(container, bridge, {
      algoId: this.algoId,
      className: `abd-fx-chassis-shell ${spec.cls}`,
      title: spec.banner,
      subtitle: spec.sub,
      modeKey: spec.modeKey,
      modes: spec.modes,
      knobSize: 'md',
      onParamInput: (k, v, sh) => sh.scope.setParamVisual(k, v),
      params: (spec.knobs || []).map(([key, label, defaultValue, format]) => ({
        key, label, min: 0, max: 1, defaultValue, format, size: 'md',
      })),
      mountVisual: visMount,
    }, shellOpts);

    this.el = this.shell.el;
    if (spec.skin) this.el.dataset.kitSkin = spec.skin;
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setParamVisual(key, value) { this.shell.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export const createRolandBossReverbFaceplate = (c, b, o) => new RolandLa50FxFaceplate(c, b, { ...o, algoId: 'roland_boss_reverb' });
export const createRolandMt32ReverbFaceplate = (c, b, o) => new RolandLa50FxFaceplate(c, b, { ...o, algoId: 'roland_mt32_reverb' });
export const createRolandMultiChorusFaceplate = (c, b, o) => new RolandLa50FxFaceplate(c, b, { ...o, algoId: 'roland_multi_chorus' });
export const createRolandToneEqFaceplate = (c, b, o) => new RolandLa50FxFaceplate(c, b, { ...o, algoId: 'roland_tone_eq' });
