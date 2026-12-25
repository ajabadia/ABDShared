/**
 * ABDShared -- Components/MidiMonitor/midiMonitorSemantics.js
 * Stateful 14-bit NRPN/RPN tracker and aseptic parameter_spec semantic resolver.
 * Strictly < 180 lines. Zero DOM dependencies.
 */

const GM_RPN_NAMES = {
  0: 'Pitch Bend Range',
  1: 'Fine Tuning',
  2: 'Coarse Tuning',
  3: 'Tuning Program',
  4: 'Tuning Bank',
  5: 'Mod Depth Range',
};

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

function formatNum(v) {
  const abs = Math.abs(v);
  if (abs >= 100) return String(Math.round(v));
  if (abs >= 10) return String(Math.round(v * 10) / 10);
  return String(Math.round(v * 100) / 100);
}

export function formatDomainValue(param, rawVal, maxWire = 127) {
  if (!param) return String(rawVal);
  if (Array.isArray(param.choices) && param.choices.length) {
    const idx = Math.max(0, Math.min(param.choices.length - 1, Math.round(Number(rawVal) || 0)));
    return String(param.choices[idx]);
  }
  if (param.type === 'boolean') return Number(rawVal) > 0 ? 'ON' : 'OFF';

  const wMin = Number.isFinite(param.min) ? param.min : 0;
  const wMax = Number.isFinite(param.max) && param.max > wMin ? param.max : maxWire;
  const t = clamp01((Number(rawVal) - wMin) / Math.max(1e-9, wMax - wMin));
  const dMin = Number.isFinite(param.domainMin) ? param.domainMin : wMin;
  const dMax = Number.isFinite(param.domainMax) ? param.domainMax : wMax;

  let val = dMin + t * (dMax - dMin);
  if (param.curve === 'Exp') {
    if (Number.isFinite(param.curveP0) && Number.isFinite(param.curveP1)) {
      val = param.curveP0 * Math.exp(param.curveP1 * t);
    } else if (dMin > 0 && dMax > dMin) {
      val = dMin * Math.pow(dMax / dMin, t);
    }
  }
  const unit = String(param.unit || '');
  if (unit === 'Hz' && Math.abs(val) >= 1000) return `${formatNum(val / 1000)} kHz`;
  if (!unit || unit === 'normalized' || unit === 'enum' || unit === 'velocity') return formatNum(val);
  return `${formatNum(val)} ${unit}`;
}

export function createNrpnRpnTracker() {
  const chState = Array.from({ length: 16 }, () => ({
    mode: null, msb: 0, lsb: 0, dataMsb: 0, dataLsb: 0, hasLsb: false,
  }));

  const buildResult = (st, ch) => {
    const param14 = (st.msb << 7) | st.lsb;
    const value14 = (st.dataMsb << 7) | (st.hasLsb ? st.dataLsb : 0);
    return {
      kind: st.mode,
      ch,
      param14,
      msb: st.msb,
      lsb: st.lsb,
      value7: st.dataMsb,
      value14,
      hasLsb: st.hasLsb,
      rpnName: st.mode === 'RPN' ? (GM_RPN_NAMES[param14] || null) : null,
    };
  };

  return {
    reset() {
      for (const st of chState) {
        st.mode = null; st.msb = 0; st.lsb = 0; st.dataMsb = 0; st.dataLsb = 0; st.hasLsb = false;
      }
    },
    processCc(ch, cc, val) {
      const idx = (Number(ch) | 0) - 1;
      if (idx < 0 || idx > 15) return null;
      const st = chState[idx];
      const v = val & 0x7f;
      if (cc === 99) { st.mode = 'NRPN'; st.msb = v; st.hasLsb = false; return null; }
      if (cc === 98) { st.mode = 'NRPN'; st.lsb = v; st.hasLsb = false; return null; }
      if (cc === 101) { st.mode = 'RPN'; st.msb = v; st.hasLsb = false; if (st.msb === 127 && st.lsb === 127) st.mode = null; return null; }
      if (cc === 100) { st.mode = 'RPN'; st.lsb = v; st.hasLsb = false; if (st.msb === 127 && st.lsb === 127) st.mode = null; return null; }
      if (!st.mode) return null;
      if (cc === 6) { st.dataMsb = v; st.dataLsb = 0; st.hasLsb = false; return buildResult(st, idx + 1); }
      if (cc === 38) { st.dataLsb = v; st.hasLsb = true; return buildResult(st, idx + 1); }
      if (cc === 96 || cc === 97) {
        const cur = ((st.dataMsb << 7) | st.dataLsb) + (cc === 96 ? 1 : -1);
        const next = Math.max(0, Math.min(16383, cur));
        st.dataMsb = (next >> 7) & 0x7f;
        st.dataLsb = next & 0x7f;
        st.hasLsb = true;
        return buildResult(st, idx + 1);
      }
      return null;
    },
  };
}

export function createMidiSemanticResolver(specOrParams = null) {
  const ccMap = new Map();
  const nrpnMap = new Map();
  const sysexAddrMap = new Map();
  const byId = new Map();

  const params = Array.isArray(specOrParams)
    ? specOrParams
    : (Array.isArray(specOrParams?.parameters) ? specOrParams.parameters : []);

  for (const p of params) {
    if (!p || !p.id) continue;
    byId.set(p.id, p);
    const cc = Number.isFinite(p.cc) ? p.cc : (Number.isFinite(p.ccNumber) ? p.ccNumber : null);
    if (cc !== null && !ccMap.has(cc)) ccMap.set(cc, p);
    if (Number.isFinite(p.nrpnMsb) && Number.isFinite(p.nrpnLsb)) {
      const addr14 = ((p.nrpnMsb & 0x7f) << 7) | (p.nrpnLsb & 0x7f);
      if (!nrpnMap.has(addr14)) nrpnMap.set(addr14, p);
    }
  }

  const addrs = specOrParams?.wireTopology?.sysex?.paramAddresses;
  if (addrs && typeof addrs === 'object') {
    for (const [paramId, arr] of Object.entries(addrs)) {
      if (Array.isArray(arr) && arr.length >= 3) {
        sysexAddrMap.set(arr.slice(0, 3).join(','), { paramId, param: byId.get(paramId) || null });
      }
    }
  }

  return {
    resolveCc(cc, val7) {
      const p = ccMap.get(cc & 0x7f);
      if (!p) return null;
      return { paramId: p.id, name: p.name || p.shortName || p.id, formatted: formatDomainValue(p, val7, 127) };
    },
    resolveNrpn(param14, value14, hasLsb, value7) {
      const p = nrpnMap.get(param14 & 0x3fff);
      if (!p) return null;
      const use7 = !hasLsb || (Number.isFinite(p.max) && p.max <= 127);
      const formatted = formatDomainValue(p, use7 ? value7 : value14, use7 ? 127 : 16383);
      return { paramId: p.id, name: p.name || p.shortName || p.id, formatted };
    },
    resolveSysEx(bytes) {
      if (!bytes || bytes.length < 10 || bytes[0] !== 0xf0 || bytes[1] !== 0x41) return null;
      for (let i = 4; i <= 5 && i + 4 < bytes.length; i += 1) {
        if (bytes[i] !== 0x12) continue;
        const key = `${bytes[i + 1]},${bytes[i + 2]},${bytes[i + 3]}`;
        const hit = sysexAddrMap.get(key);
        if (hit) {
          const val = bytes[i + 4] & 0x7f;
          return {
            paramId: hit.paramId,
            name: hit.param?.name || hit.paramId,
            formatted: hit.param ? formatDomainValue(hit.param, val, 127) : String(val),
          };
        }
      }
      return null;
    },
  };
}
