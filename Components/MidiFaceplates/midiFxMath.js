/**
 * ABDShared -- Components/MidiFaceplates/midiFxMath.js
 * Pure deterministic MIDI FX math matching ABDShared/Code/SynthCore/MidiEffects/*.h.
 * Strictly < 180 lines. Zero DOM dependencies.
 */

export const DEFAULT_MIDI_FX_STATE = Object.freeze({
  bypassed: false,
  chaseSwitch: 0, chaseMode: 0, chaseTime: 35, chaseLevel: 50,
  strumSwitch: 0, strumDir: 0, strumSpread: 24, strumDecay: -10,
  humanSwitch: 0, humanTiming: 8, humanVel: 8,
  velSwitch: 0, velCurve: 0, velMin: 1, velMax: 127, velFixed: 100,
  scaleSwitch: 0, scaleRoot: 0, scaleType: 1, harmInterval: 0, harmLevel: 80,
  repeatSwitch: 0, repeatRate: 2, repeatGate: 65,
});

export const MIDI_FX_PRESETS = {
  chase: [
    { chaseSwitch: 0, chaseMode: 0, chaseTime: 35, chaseLevel: 0 },
    { chaseSwitch: 1, chaseMode: 1, chaseTime: 6, chaseLevel: 72 },
    { chaseSwitch: 1, chaseMode: 2, chaseTime: 16, chaseLevel: 65 },
    { chaseSwitch: 1, chaseMode: 0, chaseTime: 41, chaseLevel: 55 },
  ],
  strummer: [
    { strumSwitch: 0, strumDir: 0, strumSpread: 24, strumDecay: -10 },
    { strumSwitch: 1, strumDir: 0, strumSpread: 18, strumDecay: -12 },
    { strumSwitch: 1, strumDir: 1, strumSpread: 32, strumDecay: -20 },
    { strumSwitch: 1, strumDir: 2, strumSpread: 45, strumDecay: 15 },
  ],
  humanizer: [
    { humanSwitch: 0, humanTiming: 8, humanVel: 8 },
    { humanSwitch: 1, humanTiming: 5, humanVel: 6 },
    { humanSwitch: 1, humanTiming: 12, humanVel: 14 },
    { humanSwitch: 1, humanTiming: 22, humanVel: 20 },
  ],
  velocity: [
    { velSwitch: 0, velCurve: 0, velMin: 1, velMax: 127, velFixed: 100 },
    { velSwitch: 1, velCurve: 1, velMin: 30, velMax: 118, velFixed: 100 },
    { velSwitch: 1, velCurve: 3, velMin: 20, velMax: 127, velFixed: 100 },
    { velSwitch: 1, velCurve: 4, velMin: 1, velMax: 127, velFixed: 110 },
  ],
  scale_harm: [
    { scaleSwitch: 0, scaleRoot: 0, scaleType: 0, harmInterval: 0, harmLevel: 80 },
    { scaleSwitch: 1, scaleRoot: 0, scaleType: 1, harmInterval: 1, harmLevel: 72 },
    { scaleSwitch: 1, scaleRoot: 9, scaleType: 2, harmInterval: 2, harmLevel: 68 },
    { scaleSwitch: 1, scaleRoot: 0, scaleType: 7, harmInterval: 3, harmLevel: 60 },
  ],
  note_repeat: [
    { repeatSwitch: 0, repeatRate: 2, repeatGate: 65 },
    { repeatSwitch: 1, repeatRate: 0, repeatGate: 75 },
    { repeatSwitch: 1, repeatRate: 2, repeatGate: 60 },
    { repeatSwitch: 1, repeatRate: 4, repeatGate: 45 },
  ],
};

const SCALE_MASKS = [0x0fff, 0x0ab5, 0x05ad, 0x06ad, 0x05ab, 0x06b5, 0x0295, 0x04a9];
const inScale = (n, root, mask) => (mask & (1 << ((((n - root) % 12) + 12) % 12))) !== 0;

export function shapeVelocity01(vel01, st) {
  const v = Math.max(0, Math.min(1, Number(vel01) || 0));
  if (!Number(st.velSwitch)) return v;
  const lo = Math.max(1, Math.min(127, Number(st.velMin) || 1));
  const hi = Math.max(1, Math.min(127, Number(st.velMax) || 127));
  const min01 = Math.min(lo, hi) / 127;
  const max01 = Math.max(lo, hi) / 127;
  const curve = Math.round(Number(st.velCurve) || 0);
  if (curve === 4) {
    const fixed01 = Math.max(1, Math.min(127, Number(st.velFixed) || 100)) / 127;
    return Math.max(min01, Math.min(max01, fixed01));
  }
  const shaped = curve === 1 ? Math.sqrt(v) : curve === 2 ? v * v : curve === 3 ? v * v * (3 - 2 * v) : v;
  return Math.max(min01, Math.min(max01, min01 + shaped * (max01 - min01)));
}

export function quantizeAndHarmonizeNote(inNote, vel01, st) {
  const key = Math.max(0, Math.min(127, Math.round(inNote)));
  if (!Number(st.scaleSwitch)) return [{ note: key, vel: vel01 }];
  const root = ((Math.round(Number(st.scaleRoot) || 0) % 12) + 12) % 12;
  const scaleIdx = Math.max(0, Math.min(7, Math.round(Number(st.scaleType) || 0)));
  const mask = SCALE_MASKS[scaleIdx];
  let snapped = key;
  if (scaleIdx !== 0) {
    for (let d = 0; d <= 11; ++d) {
      if (key + d <= 127 && inScale(key + d, root, mask)) { snapped = key + d; break; }
      if (key - d >= 0 && inScale(key - d, root, mask)) { snapped = key - d; break; }
    }
  }
  const out = [{ note: snapped, vel: vel01 }];
  const harm = Math.round(Number(st.harmInterval) || 0);
  const hLevel = Math.max(0, Math.min(1, (Number(st.harmLevel) || 80) / 100));
  if (harm <= 0 || hLevel <= 0.001) return out;
  let hNote = -1;
  if (harm === 3) hNote = snapped + 12 <= 127 ? snapped + 12 : -1;
  else if (harm === 4) hNote = snapped - 12 >= 0 ? snapped - 12 : -1;
  else if (scaleIdx === 0) {
    const semi = harm === 1 ? 4 : 7;
    hNote = snapped + semi <= 127 ? snapped + semi : -1;
  } else {
    const targetSteps = harm === 1 ? 2 : 4;
    let count = 0;
    for (let n = snapped + 1; n <= 127; ++n) {
      if (inScale(n, root, mask) && ++count === targetSteps) { hNote = n; break; }
    }
  }
  if (hNote >= 0 && hNote !== snapped) out.push({ note: hNote, vel: Math.max(0.01, Math.min(1, vel01 * hLevel)) });
  return out;
}

export function repeatIntervalMs(rateIdx, bpm = 120) {
  const subdiv = [2, 3, 4, 6, 8][Math.max(0, Math.min(4, Math.round(Number(rateIdx) || 2)))] || 4;
  return (60000 / Math.max(20, Math.min(300, Number(bpm) || 120))) / subdiv;
}

export function chaseDelayMs(chaseTimeVal) {
  return Math.round(20 + Math.max(0, Math.min(100, Number(chaseTimeVal) || 35)) * 9.8);
}

export function nextXorshift32(seed) {
  let x = (seed >>> 0) || 0x6d2b79f5;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17; x >>>= 0;
  x ^= x << 5; x >>>= 0;
  return x || 0x6d2b79f5;
}
