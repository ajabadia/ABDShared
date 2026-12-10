/**
 * ParamGesture — el cableado único entre un control arrastrable y el gesto de
 * automatización del host, con protección frente a gestos huérfanos o desbalanceados.
 * ============================================================================
 * Un arrastre de 400 px emite cientos de `onChange` —y por tanto cientos de
 * PARAM_SET—, pero para el DAW es UN gesto: sin `beginChangeGesture` /
 * `endChangeGesture` graba un punto por paso y el undo no revierte el
 * movimiento completo.
 *
 * Además, si el puntero se suelta fuera del control, la ventana pierde el foco o
 * cambia de visibilidad, `createGestureTracker` cierra automáticamente cualquier
 * gesto abierto para evitar asertos o automatizaciones colgadas en el host.
 */

/**
 * @typedef {object} ParamGestureBridge
 * @property {(index: number | string) => void} beginGesture
 * @property {(index: number | string) => void} endGesture
 */

/**
 * @typedef {object} ParamGestureHandlers
 * @property {() => void} onDragStart
 * @property {() => void} onDragEnd
 */

/**
 * Envuelve un puente de gestos garantizando emparejamiento estricto `begin`/`end`
 * y cierre automático de gestos huérfanos ante `pointerup`, `pointercancel`,
 * `blur` o `visibilitychange`.
 *
 * @param {ParamGestureBridge} bridge
 * @param {object} [options]
 * @param {boolean} [options.attachSafetyNet=true]
 * @param {Document | null} [options.doc=globalThis.document]
 * @param {Window | null} [options.win=globalThis.window]
 * @returns {{
 *   beginGesture: (id: number | string) => boolean,
 *   endGesture: (id: number | string) => boolean,
 *   endAllGestures: () => number,
 *   getOpenCount: () => number,
 *   hasOpenGesture: (id: number | string) => boolean,
 *   destroy: () => void,
 * }}
 */
export function createGestureTracker(bridge, options = {}) {
  const openGestures = new Set();
  const doc = options.doc !== undefined ? options.doc : (typeof document !== 'undefined' ? document : null);
  const win = options.win !== undefined ? options.win : (typeof window !== 'undefined' ? window : null);
  const attachSafetyNet = options.attachSafetyNet !== false;

  const beginGesture = (id) => {
    if (id === undefined || id === null || openGestures.has(id)) return false;
    openGestures.add(id);
    bridge?.beginGesture?.(id);
    return true;
  };

  const endGesture = (id) => {
    if (id === undefined || id === null || !openGestures.has(id)) return false;
    openGestures.delete(id);
    bridge?.endGesture?.(id);
    return true;
  };

  const endAllGestures = () => {
    if (openGestures.size === 0) return 0;
    const closed = openGestures.size;
    for (const id of Array.from(openGestures)) {
      openGestures.delete(id);
      bridge?.endGesture?.(id);
    }
    return closed;
  };

  let attached = false;
  const onOrphanEvent = () => {
    endAllGestures();
  };

  if (attachSafetyNet) {
    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('pointerup', onOrphanEvent, true);
      doc.addEventListener('pointercancel', onOrphanEvent, true);
      doc.addEventListener('visibilitychange', onOrphanEvent);
      attached = true;
    }
    if (win && typeof win.addEventListener === 'function') {
      win.addEventListener('blur', onOrphanEvent);
      attached = true;
    }
  }

  const destroy = () => {
    endAllGestures();
    if (!attached) return;
    attached = false;
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('pointerup', onOrphanEvent, true);
      doc.removeEventListener('pointercancel', onOrphanEvent, true);
      doc.removeEventListener('visibilitychange', onOrphanEvent);
    }
    if (win && typeof win.removeEventListener === 'function') {
      win.removeEventListener('blur', onOrphanEvent);
    }
  };

  return {
    beginGesture,
    endGesture,
    endAllGestures,
    getOpenCount: () => openGestures.size,
    hasOpenGesture: (id) => openGestures.has(id),
    destroy,
  };
}

/**
 * Devuelve los callbacks de gesto para el parámetro `index`, listos para
 * esparcir en las opciones de cualquier control arrastrable.
 *
 * @param {ParamGestureBridge} bridge
 * @param {number | string} index
 * @returns {ParamGestureHandlers}
 */
export function gestureFor(bridge, index) {
  return {
    onDragStart: () => bridge.beginGesture(index),
    onDragEnd: () => bridge.endGesture(index),
  };
}

/**
 * Gestos para un control que gobierna VARIOS parametros a la vez.
 *
 * @param {ParamGestureBridge} bridge
 * @param {readonly (number | string)[]} indices
 * @returns {ParamGestureHandlers}
 */
export function gestureForGroup(bridge, indices) {
  return {
    onDragStart: () => {
      for (const index of indices) bridge.beginGesture(index);
    },
    onDragEnd: () => {
      for (const index of indices) bridge.endGesture(index);
    },
  };
}

/**
 * Ata el puente de un sintetizador una sola vez y devuelve `gestureFor` / `gestureForGroup`.
 * Si `options.guardOrphans` es `true`, protege frente a gestos huérfanos/desbalanceados.
 *
 * @param {ParamGestureBridge} bridge
 * @param {object} [options]
 * @param {boolean} [options.guardOrphans=false]
 */
export function createParamGestures(bridge, options = {}) {
  const guardOrphans = Boolean(options?.guardOrphans);
  if (!guardOrphans) {
    return {
      gestureFor: (index) => gestureFor(bridge, index),
      gestureForGroup: (indices) => gestureForGroup(bridge, indices),
    };
  }

  const tracker = createGestureTracker(bridge, options);
  return {
    gestureFor: (index) => gestureFor(tracker, index),
    gestureForGroup: (indices) => gestureForGroup(tracker, indices),
    endAllGestures: tracker.endAllGestures,
    getOpenCount: tracker.getOpenCount,
    hasOpenGesture: tracker.hasOpenGesture,
    destroy: tracker.destroy,
  };
}
