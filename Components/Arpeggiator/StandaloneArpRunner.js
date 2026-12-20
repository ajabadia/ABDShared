/**
 * ABDShared — Components/Arpeggiator/StandaloneArpRunner.js
 * Lightweight JS arpeggiator clock for standalone synths using GrooveArpeggiatorModal.
 * Strictly < 95 lines.
 */

export function createStandaloneArpRunner(bridge, options = {}) {
  const held = [];
  const bpm = Math.max(40, Math.min(260, Number(options.bpm) || 120));
  const state = {
    enabled: false,
    motif: 0,
    octaves: 1,
    rate: '1/16',
    gate: 50,
    swing: 50,
    steps: Array.from({ length: 32 }, (_, i) => ({ active: i === 0, vel: 100 })),
  };
  let timer = null;
  let gateTimer = null;
  let stepIdx = 0;
  let activeNote = -1;

  const rateMs = () => {
    const scale = 120 / bpm;
    const base = { '1/2': 1000, '1/4': 500, '1/8 D': 375, '1/8': 250, '1/8 S': 250, '1/8 T': 167, '1/16': 125, '1/16 S': 125, '1/16 T': 83, '1/32': 62 };
    return Math.max(25, Math.round((base[state.rate] || 125) * scale));
  };

  const buildPool = () => {
    const sorted = [...held].sort((a, b) => a - b);
    if (!sorted.length) return [];
    const out = [];
    for (let oct = 0; oct < Math.max(1, Math.min(3, state.octaves | 0)); oct++) {
      for (const n of sorted) {
        const nn = n + oct * 12;
        if (nn <= 127) out.push(nn);
      }
    }
    if (state.motif === 1) return out.reverse();
    if (state.motif === 2 && out.length > 2) return [...out, ...out.slice(1, -1).reverse()];
    return out;
  };

  const releaseActive = () => {
    if (gateTimer) { clearTimeout(gateTimer); gateTimer = null; }
    if (activeNote >= 0) { bridge?.noteOff?.(activeNote); activeNote = -1; }
  };

  const tick = () => {
    const pool = buildPool();
    if (!pool.length) { releaseActive(); return; }
    const st = state.steps[stepIdx % state.steps.length];
    if (!st || st.active !== false) {
      const note = state.motif === 3
        ? pool[Math.floor(Math.random() * pool.length)]
        : pool[stepIdx % pool.length];
      releaseActive();
      const vel = Math.max(0.1, Math.min(1, (st?.vel ?? 100) / 127));
      bridge?.noteOn?.(note, vel);
      activeNote = note;
      const ms = rateMs();
      gateTimer = setTimeout(releaseActive, Math.max(20, Math.round(ms * Math.max(0.1, Math.min(0.95, state.gate / 100)))));
    }
    stepIdx = (stepIdx + 1) % Math.max(1, pool.length);
  };

  const syncClock = () => {
    if (timer) { clearInterval(timer); timer = null; }
    if (!state.enabled || !held.length) { releaseActive(); stepIdx = 0; return; }
    tick();
    timer = setInterval(tick, rateMs());
  };

  return {
    setParam(k, v) {
      if (k in state) state[k] = v;
      if (k === 'enabled' || k === 'rate') syncClock();
    },
    setStep(idx, step) {
      if (idx >= 0 && idx < state.steps.length && step) state.steps[idx] = { ...state.steps[idx], ...step };
    },
    handleNote(note, isDown) {
      const idx = held.indexOf(note);
      if (isDown) { if (idx < 0) held.push(note); }
      else if (idx >= 0) held.splice(idx, 1);
      if (!state.enabled) return false;
      syncClock();
      return true;
    },
    stop() { held.length = 0; if (timer) { clearInterval(timer); timer = null; } releaseActive(); },
    destroy() { this.stop(); },
  };
}
