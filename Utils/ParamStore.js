/**
 * @file ParamStore.js
 * @brief Registro central de parámetros y controles DOM/canvas con anti-eco y puente opcional.
 */

export class ParamStore {
  #specs = new Map();
  #values = new Map();
  #controls = new Map();
  #listeners = new Map();
  #bridge = null;
  #history = null;
  #normalizeOnControl;
  #suppressHistory = false;

  constructor(options = {}) {
    this.#bridge = options.bridge ?? null;
    this.#history = options.history ?? null;
    this.#normalizeOnControl = options.normalizeOnControl !== false;

    const list = Array.isArray(options.parameters) ? options.parameters : [];
    for (const rawSpec of list) {
      if (!rawSpec || !rawSpec.id) continue;
      const min = Number.isFinite(rawSpec.min) ? Number(rawSpec.min) : 0;
      const max = Number.isFinite(rawSpec.max) ? Number(rawSpec.max) : 1;
      const spec = {
        ...rawSpec,
        id: String(rawSpec.id),
        min: Math.min(min, max),
        max: Math.max(min, max),
        default: Number.isFinite(rawSpec.default) ? Number(rawSpec.default) : Math.min(min, max),
        isDiscrete: Boolean(
          rawSpec.isDiscrete
          || rawSpec.type === 'integer'
          || rawSpec.type === 'choice'
          || rawSpec.type === 'boolean'
        ),
      };
      this.#specs.set(spec.id, spec);
      this.#values.set(spec.id, this.clamp(spec.id, spec.default));
    }
  }

  setBridge(bridge) {
    this.#bridge = bridge;
  }

  setHistory(history) {
    this.#history = history;
  }

  getSpec(paramId) {
    return this.#specs.get(paramId) ?? null;
  }

  get(paramId) {
    return this.#values.get(paramId);
  }

  getSnapshot() {
    return Object.fromEntries(this.#values);
  }

  clamp(paramId, physicalValue) {
    const num = Number(physicalValue);
    const spec = this.#specs.get(paramId);
    if (!spec) return Number.isFinite(num) ? num : 0;
    const base = Number.isFinite(num) ? num : spec.default;
    let clamped = Math.max(spec.min, Math.min(spec.max, base));
    if (spec.isDiscrete) {
      clamped = Math.max(spec.min, Math.min(spec.max, Math.round(clamped)));
    }
    return clamped;
  }

  normalize(paramId, physicalValue) {
    const spec = this.#specs.get(paramId);
    if (!spec) return Number(physicalValue);
    if (spec.max <= spec.min) return 0;
    return Math.max(0, Math.min(1, (Number(physicalValue) - spec.min) / (spec.max - spec.min)));
  }

  denormalize(paramId, normValue) {
    const spec = this.#specs.get(paramId);
    const n = Math.max(0, Math.min(1, Number(normValue ?? 0)));
    if (!spec) return n;
    return this.clamp(paramId, spec.min + n * (spec.max - spec.min));
  }

  onChange(paramId, cb) {
    if (typeof cb !== 'function') return () => {};
    if (!this.#listeners.has(paramId)) {
      this.#listeners.set(paramId, new Set());
    }
    this.#listeners.get(paramId).add(cb);
    return () => this.#listeners.get(paramId)?.delete(cb);
  }

  register(paramId, control) {
    if (!paramId || !control) return () => {};
    if (!this.#controls.has(paramId)) {
      this.#controls.set(paramId, new Set());
    }
    this.#controls.get(paramId).add(control);
    if (this.#values.has(paramId)) {
      this.applyToControl(paramId, control, this.#values.get(paramId));
    }
    return () => this.unregister(paramId, control);
  }

  unregister(paramId, control) {
    this.#controls.get(paramId)?.delete(control);
  }

  applyToControl(paramId, control, physicalValue) {
    if (!control) return;
    if (typeof control.setValue === 'function') {
      const target = this.#normalizeOnControl ? this.normalize(paramId, physicalValue) : physicalValue;
      control.setValue(target, false);
    } else if (control.tagName === 'INPUT') {
      if (control.type === 'checkbox') {
        control.checked = Boolean(physicalValue);
      } else {
        control.value = String(physicalValue);
      }
    } else if (control.tagName === 'SELECT') {
      control.value = String(Math.round(Number(physicalValue)));
    }
  }

  setParam(paramId, physicalValue, options = {}) {
    const {
      notifyBridge = true,
      sourceControl = null,
      recordHistory = true,
      coalesceKey = paramId,
      label = `Param ${paramId}`,
      nowMs,
    } = options;

    const clamped = this.clamp(paramId, physicalValue);
    const prev = this.#values.get(paramId);
    if (prev === clamped) return false;

    this.#values.set(paramId, clamped);

    const ctrls = this.#controls.get(paramId);
    if (ctrls) {
      for (const ctrl of ctrls) {
        if (ctrl !== sourceControl) {
          this.applyToControl(paramId, ctrl, clamped);
        }
      }
    }

    const listeners = this.#listeners.get(paramId);
    if (listeners) {
      for (const cb of listeners) {
        cb(clamped, paramId);
      }
    }

    if (recordHistory && !this.#suppressHistory && this.#history?.push) {
      this.#history.push(this.getSnapshot(), label, { coalesceKey, nowMs });
    }

    if (notifyBridge && this.#bridge) {
      const norm = this.normalize(paramId, clamped);
      if (typeof this.#bridge.setParameter === 'function') {
        this.#bridge.setParameter(paramId, norm);
      } else if (typeof this.#bridge.callNative === 'function') {
        void Promise.resolve(this.#bridge.callNative('setParameter', paramId, norm)).catch(() => {});
      } else if (typeof this.#bridge.send === 'function') {
        this.#bridge.send({ type: 'PARAM_SET', key: paramId, value: norm });
      }
    }
    return true;
  }

  applySnapshot(values = {}, options = {}) {
    if (!values || typeof values !== 'object') return;
    const prevSuppress = this.#suppressHistory;
    this.#suppressHistory = options.recordHistory !== true;
    try {
      for (const [paramId, val] of Object.entries(values)) {
        this.setParam(paramId, val, {
          notifyBridge: Boolean(options.notifyBridge),
          recordHistory: Boolean(options.recordHistory),
          sourceControl: null,
        });
      }
    } finally {
      this.#suppressHistory = prevSuppress;
    }
  }

  resetToDefaults(options = {}) {
    const defaults = {};
    for (const [id, spec] of this.#specs.entries()) {
      defaults[id] = spec.default;
    }
    this.applySnapshot(defaults, options);
  }

  beginGesture(paramId) {
    if (typeof this.#bridge?.beginGesture === 'function') {
      this.#bridge.beginGesture(paramId);
    } else if (typeof this.#bridge?.callNative === 'function') {
      void Promise.resolve(this.#bridge.callNative('beginParameterGesture', paramId)).catch(() => {});
    }
  }

  endGesture(paramId) {
    if (typeof this.#bridge?.endGesture === 'function') {
      this.#bridge.endGesture(paramId);
    } else if (typeof this.#bridge?.callNative === 'function') {
      void Promise.resolve(this.#bridge.callNative('endParameterGesture', paramId)).catch(() => {});
    }
  }
}

export function createParamStore(options = {}) {
  return new ParamStore(options);
}
