/**
 * @file rackSelection.js
 * @brief Geometría de intersección (AABB + Liang-Barsky) y controlador de selección múltiple en rack.
 */

function normalizeRect(r) {
  const x = Number(r?.x ?? 0);
  const y = Number(r?.y ?? 0);
  const w = Number(r?.width ?? 0);
  const h = Number(r?.height ?? 0);
  return {
    x1: Math.min(x, x + w),
    y1: Math.min(y, y + h),
    x2: Math.max(x, x + w),
    y2: Math.max(y, y + h),
  };
}

/**
 * Comprueba intersección entre dos rectángulos { x, y, width, height }.
 */
export function rectIntersectsRect(a, b) {
  const ra = normalizeRect(a);
  const rb = normalizeRect(b);
  return ra.x1 <= rb.x2 && ra.x2 >= rb.x1 && ra.y1 <= rb.y2 && ra.y2 >= rb.y1;
}

/**
 * Intersección exacta segmento-rectángulo mediante el algoritmo de Liang-Barsky.
 */
export function segmentIntersectsRect(x1, y1, x2, y2, rect) {
  const r = normalizeRect(rect);
  const dx = Number(x2) - Number(x1);
  const dy = Number(y2) - Number(y1);
  let t0 = 0;
  let t1 = 1;

  const clip = (p, q) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };

  return (
    clip(-dx, Number(x1) - r.x1) &&
    clip(dx, r.x2 - Number(x1)) &&
    clip(-dy, Number(y1) - r.y1) &&
    clip(dy, r.y2 - Number(y1))
  );
}

/**
 * Comprueba si una polilínea de puntos { x, y } cruza o queda dentro de `rect`.
 */
export function polylineIntersectsRect(points = [], rect) {
  if (!Array.isArray(points) || points.length === 0) return false;
  if (points.length === 1) {
    return segmentIntersectsRect(points[0].x, points[0].y, points[0].x, points[0].y, rect);
  }
  for (let i = 0; i < points.length - 1; i += 1) {
    if (segmentIntersectsRect(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, rect)) {
      return true;
    }
  }
  return false;
}

/**
 * Controlador de selección múltiple (módulos y cables) por lazo rectangular o toggle.
 */
export function createRackSelectionController(options = {}) {
  const onSelectionChange = typeof options.onSelectionChange === 'function' ? options.onSelectionChange : null;
  const selectedModules = new Set();
  const selectedCables = new Set();

  const snapshot = () => ({
    modules: Array.from(selectedModules),
    cables: Array.from(selectedCables),
  });

  const emit = () => {
    onSelectionChange?.(snapshot());
  };

  return {
    getSelection: snapshot,
    clear() {
      if (selectedModules.size === 0 && selectedCables.size === 0) return snapshot();
      selectedModules.clear();
      selectedCables.clear();
      emit();
      return snapshot();
    },
    toggleModule(id) {
      const key = String(id);
      if (selectedModules.has(key)) selectedModules.delete(key);
      else selectedModules.add(key);
      emit();
      return snapshot();
    },
    toggleCable(id) {
      const key = String(id);
      if (selectedCables.has(key)) selectedCables.delete(key);
      else selectedCables.add(key);
      emit();
      return snapshot();
    },
    selectInRect(rect, { modules = [], cables = [], additive = false } = {}) {
      if (!additive) {
        selectedModules.clear();
        selectedCables.clear();
      }
      for (const m of modules) {
        if (m?.id != null && rectIntersectsRect(m, rect)) {
          selectedModules.add(String(m.id));
        }
      }
      for (const c of cables) {
        if (c?.id != null && polylineIntersectsRect(c.points || [], rect)) {
          selectedCables.add(String(c.id));
        }
      }
      emit();
      return snapshot();
    },
  };
}
