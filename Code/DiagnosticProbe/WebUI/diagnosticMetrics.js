/**
 * @file diagnosticMetrics.js
 * @brief Métricas de señal (dBFS, RMS, DC offset, no-finitos) para DiagnosticProbeModal.
 */

export const DIAGNOSTICS_PROTOCOL_VERSION = 1;

export function linearToDbfs(value) {
  const abs = Math.abs(Number(value ?? 0));
  if (!Number.isFinite(abs) || abs <= 1e-9) return -180;
  return 20 * Math.log10(abs);
}

export function analyzeAudioBufferMetrics(left = [], right = left) {
  const len = Math.min(left?.length ?? 0, right?.length ?? 0);
  if (len <= 0) {
    return {
      protocolVersion: DIAGNOSTICS_PROTOCOL_VERSION,
      sampleCount: 0,
      peakL: 0,
      peakR: 0,
      peakDb: -180,
      rmsL: 0,
      rmsR: 0,
      dcOffset: 0,
      nonFiniteCount: 0,
      isSilent: true,
    };
  }

  let peakL = 0;
  let peakR = 0;
  let sumSqL = 0;
  let sumSqR = 0;
  let sumAll = 0;
  let nonFiniteCount = 0;
  let validSamples = 0;

  for (let i = 0; i < len; ++i) {
    const l = Number(left[i]);
    const r = Number(right[i]);
    if (!Number.isFinite(l) || !Number.isFinite(r)) {
      nonFiniteCount += 1;
      continue;
    }
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peakL) peakL = al;
    if (ar > peakR) peakR = ar;
    sumSqL += l * l;
    sumSqR += r * r;
    sumAll += (l + r) * 0.5;
    validSamples += 1;
  }

  const denom = Math.max(1, validSamples);
  const rmsL = Math.sqrt(sumSqL / denom);
  const rmsR = Math.sqrt(sumSqR / denom);
  const peakMax = Math.max(peakL, peakR);
  const peakDb = linearToDbfs(peakMax);

  return {
    protocolVersion: DIAGNOSTICS_PROTOCOL_VERSION,
    sampleCount: len,
    peakL,
    peakR,
    peakDb,
    rmsL,
    rmsR,
    dcOffset: sumAll / denom,
    nonFiniteCount,
    isSilent: peakDb <= -96,
  };
}

export function formatDiagnosticReport(metrics) {
  const m = metrics || analyzeAudioBufferMetrics([], []);
  return JSON.stringify({
    version: m.protocolVersion ?? DIAGNOSTICS_PROTOCOL_VERSION,
    peakDb: Number((m.peakDb ?? -180).toFixed(2)),
    rmsL: Number((m.rmsL ?? 0).toFixed(6)),
    rmsR: Number((m.rmsR ?? 0).toFixed(6)),
    dcOffset: Number((m.dcOffset ?? 0).toFixed(6)),
    nonFiniteCount: m.nonFiniteCount ?? 0,
    isSilent: Boolean(m.isSilent),
  });
}
