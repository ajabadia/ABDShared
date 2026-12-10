/**
 * @file msegCurve.js
 * @brief Matemática pura de envolventes multietapa (MSEG): normalización, curvatura y bucles.
 */

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function clampCurve(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1, Math.min(1, n));
}

/**
 * Ordena, sanea y normaliza una lista de nodos MSEG garantizando al menos 2 puntos.
 */
export function normalizeMsegNodes(nodes = []) {
  const raw = Array.isArray(nodes) ? nodes : [];
  if (raw.length < 2) {
    return [
      { x: 0, y: 0, curve: 0, mode: 'curve' },
      { x: 0.25, y: 1, curve: 0, mode: 'curve' },
      { x: 1, y: 0, curve: 0, mode: 'curve' },
    ];
  }
  const cleaned = raw
    .map((n) => ({
      x: clamp01(n?.x ?? 0),
      y: clamp01(n?.y ?? 0),
      curve: clampCurve(n?.curve ?? 0),
      mode: n?.mode === 'step' ? 'step' : 'curve',
    }))
    .sort((a, b) => a.x - b.x);
  cleaned[0].x = 0;
  cleaned[cleaned.length - 1].x = 1;
  return cleaned;
}

/**
 * Evalúa la altura MSEG en una coordenada normalizada x ∈ [0, 1].
 */
export function evaluateMseg(nodes, xNorm) {
  const list = normalizeMsegNodes(nodes);
  const x = clamp01(xNorm);
  if (x <= list[0].x) return list[0].y;
  if (x >= list[list.length - 1].x) return list[list.length - 1].y;

  for (let i = 0; i < list.length - 1; i += 1) {
    const a = list[i];
    const b = list[i + 1];
    if (x >= a.x && x <= b.x) {
      const span = b.x - a.x;
      if (span <= 1e-7) return b.y;
      if (a.mode === 'step') return a.y;
      const t = (x - a.x) / span;
      const k = clampCurve(a.curve);
      const shaped = k === 0 ? t : Math.pow(t, Math.pow(4, k));
      return a.y + (b.y - a.y) * shaped;
    }
  }
  return list[list.length - 1].y;
}

/**
 * Muestrea la envolvente completa en una polilínea de puntos { x, y } ∈ [0, 1].
 */
export function sampleMsegPolyline(nodes, steps = 64) {
  const list = normalizeMsegNodes(nodes);
  const count = Math.max(2, Math.round(Number(steps) || 64));
  const out = [];
  for (let i = 0; i <= count; i += 1) {
    const x = i / count;
    out.push({ x, y: evaluateMseg(list, x) });
  }
  return out;
}

/**
 * Valida índices de bucle [loopStart, loopEnd] sobre un array de nodos normalizado.
 */
export function validateMsegLoop(nodes, loopStart, loopEnd) {
  const list = normalizeMsegNodes(nodes);
  const start = Math.round(Number(loopStart));
  const end = Math.round(Number(loopEnd));
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { valid: false, reason: 'non_finite' };
  }
  if (start < 0 || end >= list.length || start >= end) {
    return { valid: false, reason: 'out_of_bounds_or_inverted' };
  }
  return { valid: true, start, end };
}
