/**
 * @file ModulationRings.js
 * @brief Anillos SVG de modulación en tiempo real para knobs rotatorios (sin colores hardcoded).
 */

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function degToRad(deg) {
  return ((deg - 90) * Math.PI) / 180;
}

/**
 * Calcula el path SVG del arco de modulación alrededor de un parámetro normalizado.
 */
export function renderModulationArcSvg(baseNorm, modDelta, options = {}) {
  const radius = Number(options.radius ?? 20);
  const strokeWidth = Number(options.strokeWidth ?? 2.5);
  const startDeg = Number(options.startDeg ?? -135);
  const endDeg = Number(options.endDeg ?? 135);
  const cx = Number(options.cx ?? radius + strokeWidth);
  const cy = Number(options.cy ?? radius + strokeWidth);

  const delta = Number(modDelta);
  if (!Number.isFinite(delta) || Math.abs(delta) < 1e-4) {
    return { d: '', polarity: 'none', startDeg, endDeg, strokeVar: '' };
  }

  const base = clamp01(baseNorm);
  const target = clamp01(base + delta);
  if (Math.abs(target - base) < 1e-4) {
    return { d: '', polarity: 'none', startDeg, endDeg, strokeVar: '' };
  }

  const span = endDeg - startDeg;
  const a0 = startDeg + base * span;
  const a1 = startDeg + target * span;
  const minA = Math.min(a0, a1);
  const maxA = Math.max(a0, a1);
  const sweepDeg = maxA - minA;

  const p0x = cx + radius * Math.cos(degToRad(minA));
  const p0y = cy + radius * Math.sin(degToRad(minA));
  const p1x = cx + radius * Math.cos(degToRad(maxA));
  const p1y = cy + radius * Math.sin(degToRad(maxA));
  const largeArc = sweepDeg > 180 ? 1 : 0;

  const polarity = target >= base ? 'pos' : 'neg';
  const strokeVar = polarity === 'pos'
    ? 'var(--abd-mod-pos, var(--accent))'
    : 'var(--abd-mod-neg, var(--danger))';

  return {
    d: `M ${p0x.toFixed(2)} ${p0y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${p1x.toFixed(2)} ${p1y.toFixed(2)}`,
    polarity,
    startDeg: minA,
    endDeg: maxA,
    strokeVar,
  };
}

/**
 * Controlador de actualización incremental con diffing por parámetro (epsilon 1e-4).
 */
export function createModulationRingsController(options = {}) {
  const resolveElement = typeof options.resolveElement === 'function' ? options.resolveElement : null;
  const ringOptions = {
    radius: options.radius ?? 20,
    strokeWidth: options.strokeWidth ?? 2.5,
    startDeg: options.startDeg ?? -135,
    endDeg: options.endDeg ?? 135,
  };

  const registry = new Map();
  const lastState = new Map();

  const updateEl = (id, pathEl, baseNorm, modDelta) => {
    const prev = lastState.get(id);
    const b = clamp01(baseNorm);
    const m = Number(modDelta) || 0;
    if (prev && Math.abs(prev.b - b) < 1e-4 && Math.abs(prev.m - m) < 1e-4) {
      return false;
    }
    lastState.set(id, { b, m });

    const arc = renderModulationArcSvg(b, m, ringOptions);
    pathEl.setAttribute('d', arc.d);
    pathEl.setAttribute('data-polarity', arc.polarity);
    if (arc.strokeVar) {
      pathEl.setAttribute('stroke', arc.strokeVar);
    } else {
      pathEl.removeAttribute('stroke');
    }
    return true;
  };

  return {
    register(paramId, svgPathEl) {
      if (paramId && svgPathEl) registry.set(String(paramId), svgPathEl);
    },
    unregister(paramId) {
      const key = String(paramId);
      registry.delete(key);
      lastState.delete(key);
    },
    applyFrame(modMap = {}) {
      let updated = 0;
      const entries = modMap instanceof Map ? modMap.entries() : Object.entries(modMap);
      for (const [id, entry] of entries) {
        const key = String(id);
        const pathEl = registry.get(key) || resolveElement?.(key);
        if (!pathEl) continue;
        const base = typeof entry === 'object' && entry !== null ? entry.base ?? 0 : 0;
        const delta = typeof entry === 'object' && entry !== null ? entry.delta ?? 0 : Number(entry);
        if (updateEl(key, pathEl, base, delta)) updated += 1;
      }
      return updated;
    },
    clear() {
      for (const [id, pathEl] of registry.entries()) {
        updateEl(id, pathEl, 0, 0);
      }
      lastState.clear();
    },
    destroy() {
      registry.clear();
      lastState.clear();
    },
  };
}
