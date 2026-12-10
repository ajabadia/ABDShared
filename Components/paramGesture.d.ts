/**
 * El puente es lo único que aporta cada sintetizador: su canal hacia el host.
 */
export interface ParamGestureBridge {
  beginGesture(index: number | string): void;
  endGesture(index: number | string): void;
}

/** Callbacks que espera cualquier control arrastrable de la familia. */
export interface ParamGestureHandlers {
  onDragStart: () => void;
  onDragEnd: () => void;
}

export interface GestureTrackerOptions {
  attachSafetyNet?: boolean;
  doc?: Document | null;
  win?: Window | null;
}

export interface GestureTracker {
  beginGesture(id: number | string): boolean;
  endGesture(id: number | string): boolean;
  endAllGestures(): number;
  getOpenCount(): number;
  hasOpenGesture(id: number | string): boolean;
  destroy(): void;
}

/** Envuelve el puente asegurando balance begin/end y cierre ante pointerup/blur/visibilitychange. */
export function createGestureTracker(
  bridge: ParamGestureBridge,
  options?: GestureTrackerOptions,
): GestureTracker;

/** Gesto de un único parámetro. */
export function gestureFor(bridge: ParamGestureBridge, index: number | string): ParamGestureHandlers;

/** Gesto conjunto: abre y cierra todos los parámetros del control. */
export function gestureForGroup(
  bridge: ParamGestureBridge,
  indices: readonly (number | string)[],
): ParamGestureHandlers;

export interface ParamGestures {
  gestureFor(index: number | string): ParamGestureHandlers;
  gestureForGroup(indices: readonly (number | string)[]): ParamGestureHandlers;
  endAllGestures?: () => number;
  getOpenCount?: () => number;
  hasOpenGesture?: (id: number | string) => boolean;
  destroy?: () => void;
}

export interface CreateParamGesturesOptions extends GestureTrackerOptions {
  guardOrphans?: boolean;
}

/** Ata el puente una vez y devuelve `gestureFor` / `gestureForGroup` ya ligados. */
export function createParamGestures(
  bridge: ParamGestureBridge,
  options?: CreateParamGesturesOptions,
): ParamGestures;
