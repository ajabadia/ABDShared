/**
 * ABDShared — Components/UnitKit/unitKitHardwareControls.js
 * Canonical hardware-styled fader (.v-slider + .handle) and compact button toggle
 * for UnitKit consumers (e.g. DeepMind 12 / Juno / MS2000 faceplates).
 * Strictly < 180 lines. Zero hardcoded colors.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

export class HardwareFader {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('HardwareFader: container not found');
    this.options = {
      value: 0, defaultValue: 0, length: 100, handleHeight: 16,
      onChange: null, onDragStart: null, onDragEnd: null, ...options,
    };
    this.value = clamp01(this.options.value);
    this.dragging = false;
    this.lastClientY = 0;

    this.el = document.createElement('div');
    this.el.className = 'v-slider abd-hw-fader';
    this.el.setAttribute('role', 'slider');
    this.el.setAttribute('tabindex', '0');
    this.el.setAttribute('aria-valuemin', '0');
    this.el.setAttribute('aria-valuemax', '1');
    if (Number.isFinite(this.options.length) && this.options.length > 0) {
      this.el.style.setProperty('--slider-height', `${this.options.length}px`);
    }

    const track = document.createElement('div');
    track.className = 'track';
    this.handle = document.createElement('div');
    this.handle.className = 'handle';
    this.el.append(track, this.handle);
    this.container.appendChild(this.el);

    this._onPointerDown = (e) => this.handlePointerDown(e);
    this._onPointerMove = (e) => this.handlePointerMove(e);
    this._onPointerUp = (e) => this.handlePointerUp(e);
    this._onDblClick = () => this.resetToDefault();
    this._onKeyDown = (e) => this.handleKeyDown(e);
    this.el.addEventListener('pointerdown', this._onPointerDown);
    this.el.addEventListener('pointermove', this._onPointerMove);
    this.el.addEventListener('pointerup', this._onPointerUp);
    this.el.addEventListener('pointercancel', this._onPointerUp);
    this.el.addEventListener('dblclick', this._onDblClick);
    this.el.addEventListener('keydown', this._onKeyDown);

    this.render();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => { if (this.el.isConnected) this.render(); });
    }
  }

  getTrackMetrics() {
    const rect = this.el.getBoundingClientRect();
    const localHeight = this.el.clientHeight || this.el.offsetHeight || Number(this.options.length) || 100;
    const screenHeight = rect.height > 0 ? rect.height : localHeight;
    return { rect, localHeight, screenHeight };
  }

  applyValue(next, emit = true) {
    const clamped = clamp01(next);
    const changed = Math.abs(clamped - this.value) > 1e-5;
    this.value = clamped;
    this.render();
    if (emit && changed) this.options.onChange?.(this.value);
  }

  valueFromClientY(clientY) {
    const { rect, localHeight, screenHeight } = this.getTrackMetrics();
    const scale = screenHeight / Math.max(1, localHeight);
    const scaledHandle = this.options.handleHeight * scale;
    const usable = Math.max(1, screenHeight - scaledHandle);
    return clamp01(1 - ((clientY - rect.top - (scaledHandle * 0.5)) / usable));
  }

  handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    this.dragging = true;
    this.lastClientY = e.clientY;
    try { if (e.pointerId !== undefined) this.el.setPointerCapture?.(e.pointerId); } catch { /* noop */ }
    this.el.focus?.({ preventScroll: true });
    this.options.onDragStart?.();
    if (!e.shiftKey) this.applyValue(this.valueFromClientY(e.clientY), true);
  }

  handlePointerMove(e) {
    if (!this.dragging) return;
    if (e.shiftKey) {
      const { screenHeight } = this.getTrackMetrics();
      const deltaY = this.lastClientY - e.clientY;
      this.lastClientY = e.clientY;
      this.applyValue(this.value + (deltaY / Math.max(40, screenHeight)) * 0.2, true);
    } else {
      this.lastClientY = e.clientY;
      this.applyValue(this.valueFromClientY(e.clientY), true);
    }
  }

  handlePointerUp(e) {
    if (!this.dragging) return;
    this.dragging = false;
    try { if (e.pointerId !== undefined) this.el.releasePointerCapture?.(e.pointerId); } catch { /* noop */ }
    this.options.onDragEnd?.();
  }

  resetToDefault() {
    this.options.onDragStart?.();
    this.applyValue(clamp01(this.options.defaultValue), true);
    this.options.onDragEnd?.();
  }

  handleKeyDown(e) {
    const step = e.shiftKey ? 0.005 : 0.02;
    const keyMap = { ArrowUp: this.value + step, ArrowRight: this.value + step, ArrowDown: this.value - step, ArrowLeft: this.value - step, Home: 0, End: 1 };
    if (!(e.key in keyMap)) return;
    e.preventDefault();
    this.applyValue(keyMap[e.key], true);
  }

  render() {
    const { localHeight } = this.getTrackMetrics();
    const travel = Math.max(1, localHeight - this.options.handleHeight);
    this.handle.style.top = `${(1 - this.value) * travel}px`;
    this.el.setAttribute('aria-valuenow', this.value.toFixed(3));
  }

  setValue(v) {
    this.value = clamp01(Number(v));
    this.render();
  }

  setValueSilent(v) { this.setValue(v); }

  destroy() {
    this.el.removeEventListener('pointerdown', this._onPointerDown);
    this.el.removeEventListener('pointermove', this._onPointerMove);
    this.el.removeEventListener('pointerup', this._onPointerUp);
    this.el.removeEventListener('pointercancel', this._onPointerUp);
    this.el.removeEventListener('dblclick', this._onDblClick);
    this.el.removeEventListener('keydown', this._onKeyDown);
    this.el.remove();
  }
}

export class HardwareButtonToggle {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('HardwareButtonToggle: container not found');
    this.options = { label: '', activeLabel: '', inactiveLabel: '', value: false, onChange: null, ...options };
    this.checked = Boolean(this.options.value);

    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'btn btn-outline abd-hw-toggle-btn';
    this.container.appendChild(this.btn);
    this._onClick = () => {
      this.checked = !this.checked;
      this.render();
      this.options.onChange?.(this.checked);
    };
    this.btn.addEventListener('click', this._onClick);
    this.render();
  }

  render() {
    const base = String(this.options.label || '').trim();
    this.btn.textContent = this.checked
      ? (this.options.activeLabel || (base ? `${base} ON` : 'ON'))
      : (this.options.inactiveLabel || (base ? `${base} OFF` : 'OFF'));
    this.btn.classList.toggle('active', this.checked);
    this.btn.classList.toggle('is-active', this.checked);
    this.btn.setAttribute('aria-pressed', this.checked ? 'true' : 'false');
  }

  setValue(v) {
    this.checked = Boolean(v);
    this.render();
  }

  setValueSilent(v) { this.setValue(v); }

  destroy() {
    this.btn.removeEventListener('click', this._onClick);
    this.btn.remove();
  }
}
