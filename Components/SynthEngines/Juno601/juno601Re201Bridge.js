/**
 * ABDShared — Components/SynthEngines/Juno601/juno601Re201Bridge.js
 * Thin bridge adapter mapping shared Re201Faceplate keys <-> JUNiO-601 delay* keys.
 * Strictly < 70 lines.
 */

export const JUNO601_RE201_KEY_MAP = Object.freeze({
  rate: 'delayRepeatRate',
  intensity: 'delayIntensity',
  echoVol: 'delayEchoVol',
  bass: 'delayBass',
  treble: 'delayTreble',
  reverbVol: 'delayReverbVol',
  revType: 'delayReverbType',
  wowFlutter: 'delayWowFlutter',
  revDecay: 'delayReverbDecay',
  isolator: 'delayEchoIsolator',
  mode: 'delaySetting',
  syncEnabled: 'delaySyncEnabled',
  syncDivision: 'delaySyncDivision',
});

const REVERSE_MAP = Object.freeze(
  Object.fromEntries(Object.entries(JUNO601_RE201_KEY_MAP).map(([reKey, junoKey]) => [junoKey, reKey]))
);

export function toRe201Key(junoKey) {
  return REVERSE_MAP[junoKey] || null;
}

export function createJuno601Re201Bridge(rawBridge) {
  const mapKey = (key) => JUNO601_RE201_KEY_MAP[key] || key;
  return {
    getParam(key) {
      const targetKey = mapKey(key);
      const val = rawBridge?.getParam?.(targetKey);
      if (key === 'revType' && typeof val === 'number' && val > 1) return Math.min(1, val / 2);
      return val;
    },
    setParam(key, value) {
      const targetKey = mapKey(key);
      let out = value;
      if (key === 'revType' && typeof value === 'number' && value <= 1) {
        out = Math.min(2, Math.max(0, Math.round(value * 2)));
      }
      rawBridge?.setParam?.(targetKey, out);
    },
    getState() {
      const src = rawBridge?.getState?.() || {};
      const mapped = {};
      for (const [reKey, junoKey] of Object.entries(JUNO601_RE201_KEY_MAP)) {
        if (src[junoKey] !== undefined) {
          mapped[reKey] = reKey === 'revType' && src[junoKey] > 1 ? Math.min(1, src[junoKey] / 2) : src[junoKey];
        }
      }
      if (src.bpm !== undefined) mapped.bpm = src.bpm;
      return mapped;
    },
    beginGesture(key) { rawBridge?.beginGesture?.(mapKey(key)); },
    endGesture(key) { rawBridge?.endGesture?.(mapKey(key)); },
  };
}
