/**
 * @file rackZoom.js
 * @brief Controlador de zoom/pan centrado en cursor y fit-to-bounds para racks modulares.
 */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Crea un controlador de transformación 2D (escala y traslación) para un canvas de rack.
 */
export function createRackZoomController(options = {}) {
  const minScale = Math.max(0.1, Number(options.minScale ?? 0.35));
  const maxScale = Math.max(minScale, Number(options.maxScale ?? 2.0));
  const step = Math.max(0.01, Number(options.step ?? 0.1));
  const onChange = typeof options.onChange === 'function' ? options.onChange : null;

  let state = {
    scale: clamp(Number(options.initialScale ?? 1), minScale, maxScale),
    x: Number(options.initialX ?? 0),
    y: Number(options.initialY ?? 0),
  };

  const notify = () => {
    onChange?.({ ...state });
  };

  const getState = () => ({ ...state });

  const setTransform = (next = {}) => {
    state = {
      scale: clamp(Number(next.scale ?? state.scale), minScale, maxScale),
      x: Number.isFinite(Number(next.x)) ? Number(next.x) : state.x,
      y: Number.isFinite(Number(next.y)) ? Number(next.y) : state.y,
    };
    notify();
    return getState();
  };

  const screenToWorld = (sx, sy) => ({
    x: (Number(sx) - state.x) / state.scale,
    y: (Number(sy) - state.y) / state.scale,
  });

  const worldToScreen = (wx, wy) => ({
    x: Number(wx) * state.scale + state.x,
    y: Number(wy) * state.scale + state.y,
  });

  const zoomAtPoint = (nextScale, cursorX = 0, cursorY = 0) => {
    const clampedScale = clamp(Number(nextScale), minScale, maxScale);
    const worldPt = screenToWorld(cursorX, cursorY);
    state = {
      scale: clampedScale,
      x: Number(cursorX) - worldPt.x * clampedScale,
      y: Number(cursorY) - worldPt.y * clampedScale,
    };
    notify();
    return getState();
  };

  const zoomBy = (deltaFactor, cursorX = 0, cursorY = 0) => {
    const dir = Number(deltaFactor) >= 0 ? 1 : -1;
    const factor = Math.abs(Number(deltaFactor)) > 0 && Math.abs(Number(deltaFactor)) !== 1
      ? Number(deltaFactor)
      : (1 + dir * step);
    return zoomAtPoint(state.scale * factor, cursorX, cursorY);
  };

  const panBy = (dx, dy) => setTransform({
    scale: state.scale,
    x: state.x + Number(dx || 0),
    y: state.y + Number(dy || 0),
  });

  const fitToBounds = (contentRect, viewportRect, padding = 24) => {
    const cw = Math.max(1, Number(contentRect?.width ?? 1));
    const ch = Math.max(1, Number(contentRect?.height ?? 1));
    const cx = Number(contentRect?.x ?? 0);
    const cy = Number(contentRect?.y ?? 0);
    const vw = Math.max(1, Number(viewportRect?.width ?? 1));
    const vh = Math.max(1, Number(viewportRect?.height ?? 1));
    const pad = Math.max(0, Number(padding));

    const availW = Math.max(1, vw - pad * 2);
    const availH = Math.max(1, vh - pad * 2);
    const nextScale = clamp(Math.min(availW / cw, availH / ch), minScale, maxScale);
    const nextX = (vw - cw * nextScale) * 0.5 - cx * nextScale;
    const nextY = (vh - ch * nextScale) * 0.5 - cy * nextScale;
    return setTransform({ scale: nextScale, x: nextX, y: nextY });
  };

  const reset = () => setTransform({
    scale: clamp(Number(options.initialScale ?? 1), minScale, maxScale),
    x: Number(options.initialX ?? 0),
    y: Number(options.initialY ?? 0),
  });

  const bindViewport = (el) => {
    if (!el || typeof el.addEventListener !== 'function') return () => {};
    const onWheel = (ev) => {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault?.();
      const rect = el.getBoundingClientRect?.() || { left: 0, top: 0 };
      const cx = (ev.clientX ?? 0) - rect.left;
      const cy = (ev.clientY ?? 0) - rect.top;
      const factor = (ev.deltaY ?? 0) < 0 ? (1 + step) : (1 / (1 + step));
      zoomBy(factor, cx, cy);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  };

  return {
    getState,
    setTransform,
    zoomAtPoint,
    zoomBy,
    panBy,
    fitToBounds,
    reset,
    screenToWorld,
    worldToScreen,
    bindViewport,
  };
}
