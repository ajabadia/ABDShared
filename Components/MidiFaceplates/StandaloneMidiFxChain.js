/**
 * ABDShared -- Components/MidiFaceplates/StandaloneMidiFxChain.js
 * Multi-part WebUI MIDI FX runtime chain + MidiFaceplateBridge factory.
 * Automatically delegates Chase parameters to native engine (e.g. La50SoundEngine) when isNativeChasePart() is true.
 * Strictly < 200 lines.
 */

import {
  DEFAULT_MIDI_FX_STATE, MIDI_FX_PRESETS, chaseDelayMs, nextXorshift32,
  quantizeAndHarmonizeNote, repeatIntervalMs, shapeVelocity01,
} from './midiFxMath.js';

const CHASE_KEYS = new Set(['chaseSwitch', 'chaseMode', 'chaseTime', 'chaseLevel']);

export function createStandaloneMidiFxChain(options = {}) {
  const partCount = Math.max(1, Number(options.partCount) || 1);
  let bpm = Math.max(20, Math.min(300, Number(options.bpm) || 120));
  const states = Array.from({ length: partCount }, () => ({ ...DEFAULT_MIDI_FX_STATE }));
  const scaleActive = Array.from({ length: partCount }, () => new Map());
  const delayMap = Array.from({ length: partCount }, () => new Map());
  const repeatTimers = Array.from({ length: partCount }, () => new Map());
  const clusterMeta = Array.from({ length: partCount }, () => ({ ts: 0, idx: 0 }));
  const pendingTimers = new Set();
  const listeners = new Set();
  let rng = 0x6d2b79f5;

  const isNativeChase = (p) => Boolean(options.isNativeChasePart?.(p));
  const getPartState = (p) => states[Math.max(0, Math.min(partCount - 1, p))] || states[0];

  const schedule = (ms, fn) => {
    const id = setTimeout(() => { pendingTimers.delete(id); fn(); }, Math.max(1, Math.round(ms)));
    pendingTimers.add(id);
    return id;
  };

  const emitDown = (p, note, vel, st, skipHuman = false) => {
    let hDelay = 0, outVel = vel;
    if (!skipHuman && Number(st.humanSwitch)) {
      rng = nextXorshift32(rng);
      const u1 = (rng & 0xffffff) / 0x1000000;
      rng = nextXorshift32(rng);
      const u2 = ((rng & 0xffffff) / 0x1000000) * 2 - 1;
      hDelay = Math.round(u1 * Math.max(0, Math.min(25, Number(st.humanTiming) || 0)));
      outVel = Math.max(0.01, Math.min(1, vel + u2 * (Math.max(0, Math.min(25, Number(st.humanVel) || 0)) / 127)));
    }
    if (hDelay > 0) {
      delayMap[p].set(note, Math.max(delayMap[p].get(note) || 0, hDelay));
      schedule(hDelay, () => options.emitNoteOn?.(p, note, outVel));
    } else options.emitNoteOn?.(p, note, outVel);

    if (!isNativeChase(p) && Number(st.chaseSwitch) && Number(st.chaseLevel) > 0) {
      const dMs = chaseDelayMs(st.chaseTime);
      const lv = Math.max(0, Math.min(1, Number(st.chaseLevel) / 100));
      const v1 = Math.max(0.01, Math.min(1, outVel * lv));
      schedule(dMs + hDelay, () => options.emitNoteOn?.(p, note, v1));
      if (Math.round(Number(st.chaseMode)) === 2) {
        schedule(dMs * 2 + hDelay, () => options.emitNoteOn?.(p, note, Math.max(0.01, v1 * lv)));
      }
    }
  };

  const emitUp = (p, note, st) => {
    const d = delayMap[p].get(note) || 0;
    delayMap[p].delete(note);
    if (d > 0) schedule(d, () => options.emitNoteOff?.(p, note));
    else options.emitNoteOff?.(p, note);
    if (!isNativeChase(p) && Number(st.chaseSwitch) && Number(st.chaseLevel) > 0) {
      const dMs = chaseDelayMs(st.chaseTime);
      schedule(dMs + d, () => options.emitNoteOff?.(p, note));
      if (Math.round(Number(st.chaseMode)) === 2) schedule(dMs * 2 + d, () => options.emitNoteOff?.(p, note));
    }
  };

  const stopRepeat = (p, note, st) => {
    const rec = repeatTimers[p].get(note);
    if (!rec) return false;
    clearInterval(rec.iv);
    clearTimeout(rec.gateTo);
    repeatTimers[p].delete(note);
    if (rec.sounding) emitUp(p, note, st);
    return true;
  };

  function noteOn(partIdx, midiNote, velocity01 = 0.85) {
    const p = Math.max(0, Math.min(partCount - 1, Number(partIdx) || 0));
    const st = getPartState(p);
    if (st.bypassed) { options.emitNoteOn?.(p, midiNote, velocity01); return; }
    const pairs = quantizeAndHarmonizeNote(midiNote, shapeVelocity01(velocity01, st), st);
    scaleActive[p].set(midiNote, pairs.map((x) => x.note));
    const now = Date.now();
    const cm = clusterMeta[p];
    if (now - cm.ts > 20) cm.idx = 0;
    cm.ts = now;
    pairs.forEach(({ note, vel }) => {
      let strumDelay = 0, outVel = vel;
      if (Number(st.strumSwitch)) {
        const idx = cm.idx++;
        strumDelay = idx * Math.max(5, Math.min(80, Number(st.strumSpread) || 24));
        outVel = Math.max(0.15, Math.min(1, vel * (1 + (Number(st.strumDecay) || 0) * 0.0025 * idx)));
      }
      const fire = () => {
        if (Number(st.repeatSwitch)) {
          stopRepeat(p, note, st);
          const stepMs = repeatIntervalMs(st.repeatRate, bpm);
          const gateMs = Math.max(12, Math.round(stepMs * Math.max(0.15, Math.min(0.95, (Number(st.repeatGate) || 65) / 100))));
          const rec = { iv: null, gateTo: null, sounding: true };
          emitDown(p, note, outVel, st);
          rec.gateTo = setTimeout(() => { if (rec.sounding) { rec.sounding = false; emitUp(p, note, st); } }, gateMs);
          rec.iv = setInterval(() => {
            if (rec.sounding) emitUp(p, note, st);
            rec.sounding = true;
            emitDown(p, note, outVel, st);
            clearTimeout(rec.gateTo);
            rec.gateTo = setTimeout(() => { if (rec.sounding) { rec.sounding = false; emitUp(p, note, st); } }, gateMs);
          }, Math.max(20, Math.round(stepMs)));
          repeatTimers[p].set(note, rec);
        } else emitDown(p, note, outVel, st);
      };
      if (strumDelay > 0) {
        delayMap[p].set(note, strumDelay);
        schedule(strumDelay, fire);
      } else fire();
    });
  }

  function noteOff(partIdx, midiNote) {
    const p = Math.max(0, Math.min(partCount - 1, Number(partIdx) || 0));
    const st = getPartState(p);
    const mapped = scaleActive[p].get(midiNote) || [midiNote];
    scaleActive[p].delete(midiNote);
    mapped.forEach((n) => { if (!stopRepeat(p, n, st)) emitUp(p, n, st); });
  }

  function getParam(partIdx, key) {
    const p = Math.max(0, Math.min(partCount - 1, Number(partIdx) || 0));
    if (CHASE_KEYS.has(key) && isNativeChase(p)) {
      const ext = options.getForwardedChaseParam?.(p, key);
      if (ext !== undefined && Number.isFinite(Number(ext))) return Number(ext);
    }
    return getPartState(p)[key];
  }

  function setParam(partIdx, key, value) {
    const p = Math.max(0, Math.min(partCount - 1, Number(partIdx) || 0));
    const st = getPartState(p);
    st[key] = value;
    if (CHASE_KEYS.has(key) && isNativeChase(p)) options.onForwardChaseParam?.(p, key, value);
    options.onParamChange?.(p, key, value);
    listeners.forEach((fn) => fn(p, key, value));
  }

  function getState(partIdx) {
    const p = Math.max(0, Math.min(partCount - 1, Number(partIdx) || 0));
    const base = { ...getPartState(p) };
    if (isNativeChase(p)) {
      for (const k of CHASE_KEYS) {
        const ext = options.getForwardedChaseParam?.(p, k);
        if (ext !== undefined && Number.isFinite(Number(ext))) base[k] = Number(ext);
      }
    }
    return base;
  }

  function createModalBridge(initialPart = 0) {
    let activePart = Math.max(0, Math.min(partCount - 1, initialPart));
    return {
      getPartIndex: () => activePart,
      setPartIndex: (idx) => { activePart = Math.max(0, Math.min(partCount - 1, Number(idx) || 0)); },
      isBypassed: () => Boolean(getPartState(activePart).bypassed),
      setBypass: (b) => { setParam(activePart, 'bypassed', Boolean(b)); },
      getState: () => getState(activePart),
      getParam: (k) => getParam(activePart, k),
      setParam: (k, v) => setParam(activePart, k, v),
      loadPreset: (idx, algoId = 'chase') => {
        const list = MIDI_FX_PRESETS[algoId] || [];
        const p = list[Math.max(0, Math.min(list.length - 1, Number(idx) || 0))];
        if (p) Object.entries(p).forEach(([k, v]) => setParam(activePart, k, v));
      },
      subscribe: (cb) => {
        const wrapped = (p, k, v) => { if (p === activePart) cb(k, v); };
        listeners.add(wrapped);
        return () => listeners.delete(wrapped);
      },
    };
  }

  return {
    noteOn, noteOff, getParam, setParam, getState, createModalBridge,
    setBpm: (next) => { bpm = Math.max(20, Math.min(300, Number(next) || 120)); },
    destroy: () => {
      pendingTimers.forEach((id) => clearTimeout(id));
      pendingTimers.clear();
      repeatTimers.forEach((m) => { m.forEach((r) => { clearInterval(r.iv); clearTimeout(r.gateTo); }); m.clear(); });
      listeners.clear();
    },
  };
}
