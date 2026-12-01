/**
 * ABDShared — ControlSequencer/controlSequencerCanvas.js
 * Interactive 16/32-step bipolar canvas editor with configurable stepRange & length mask.
 * Strictly < 130 lines. 0 hardcoded hex/rgb/rgba colors.
 */

const cssVar = (cs, name, fb = 'currentColor') => cs?.getPropertyValue?.(name)?.trim() || fb;

export class ControlSequencerCanvas {
  constructor(container, options = {}) {
    this.container = container;
    this.onStepChange = options.onStepChange ?? null;
    this.maxSteps = options.maxSteps || 32;
    this.stepRange = options.stepRange || { min: -128, max: 127, step: 1 };
    this.steps = Array.from({ length: this.maxSteps }, () => 0);
    this.length = Math.min(16, this.maxSteps);
    this.activeStep = -1;
    this.dragging = false;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'abd-seq-canvas';
    this.container?.appendChild(this.canvas);

    this._onDown = (e) => { this.dragging = true; this.#pick(e); };
    this._onMove = (e) => { if (this.dragging) this.#pick(e); };
    this._onUp = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerdown', this._onDown);
    this.canvas.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
  }

  #pick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.logicalW || 640;
    const h = rect.height || this.logicalH || 130;
    const x = Math.min(w - 1, Math.max(0, e.clientX - rect.left));
    const y = Math.min(h, Math.max(0, e.clientY - rect.top));
    const step = Math.min(this.maxSteps - 1, Math.max(0, Math.floor((x / w) * this.maxSteps)));
    const norm = 1 - (y / h) * 2;
    const span = norm >= 0 ? Math.abs(this.stepRange.max) : Math.abs(this.stepRange.min);
    const raw = Number.isInteger(this.stepRange.step) ? Math.round(norm * span) : Number((norm * span).toFixed(2));
    const val = Math.min(this.stepRange.max, Math.max(this.stepRange.min, raw));
    this.steps[step] = val;
    this.onStepChange?.(step, val);
    this.draw();
  }

  update({ steps, length, activeStep } = {}) {
    if (Array.isArray(steps)) this.steps = steps.slice(0, this.maxSteps);
    if (Number.isFinite(length)) this.length = Math.min(this.maxSteps, Math.max(2, length));
    if (Number.isFinite(activeStep)) this.activeStep = activeStep;
    this.draw();
  }

  resize() {
    const rect = this.container?.getBoundingClientRect?.() ?? { width: 640, height: 130 };
    const w = Math.max(320, Math.round(rect.width || 640));
    const h = Math.max(100, Math.round(rect.height || 130));
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    this.logicalW = w;
    this.logicalH = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.draw();
  }

  draw() {
    if (this.container?.hidden) return;
    const ctx = this.canvas.getContext?.('2d');
    if (!ctx) return;

    const w = this.logicalW || 640;
    const h = this.logicalH || 130;
    const dpr = this.dpr || 1;
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w * dpr, h * dpr);
    ctx.scale?.(dpr, dpr);

    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(this.canvas) : null;
    const posCol = cssVar(cs, '--color-accent', 'currentColor');
    const negCol = cssVar(cs, '--color-danger', posCol);
    const dimCol = cssVar(cs, '--color-text-dim', 'currentColor');

    const midY = h * 0.5;
    ctx.strokeStyle = dimCol;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const posSpan = Math.abs(this.stepRange.max) || 1;
    const negSpan = Math.abs(this.stepRange.min) || 1;
    const colW = w / this.maxSteps;
    for (let i = 0; i < this.maxSteps; i++) {
      const val = Number(this.steps[i]) || 0;
      const norm = val >= 0 ? val / posSpan : val / negSpan;
      const barH = Math.max(2, Math.abs(norm) * (midY - 6));
      const y = val >= 0 ? midY - barH : midY;
      ctx.globalAlpha = i < this.length ? (i === this.activeStep ? 1 : 0.78) : 0.25;
      ctx.fillStyle = val >= 0 ? posCol : negCol;
      ctx.fillRect(i * colW + 2, y, Math.max(4, colW - 4), barH);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    this.canvas.remove();
  }
}
