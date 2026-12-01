/**
 * ABDShared — Components/ModMatrix/modMatrixGraphCanvas.js
 * Interactive Bezier canvas visualization for ModMatrix v2 (8 lanes per page).
 * Strictly < 185 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { drawGraphHeader, drawGraphLane, resolveGraphPalette } from './modMatrixGraphDraw.js';

export class ModMatrixGraphCanvas {
  constructor(container, options = {}) {
    this.container = container;
    this.sources = options.sources ?? [];
    this.destinations = options.destinations ?? [];
    this.pageSize = options.pageSize ?? 8;
    this.depthMode = options.depthMode ?? 'unit';
    this.depthRange = options.depthRange ?? null;
    this.onSelectSlot = options.onSelectSlot ?? null;

    this.hoverLane = -1;
    this.animPhase = 0;
    this.rafId = 0;
    this.snapshot = { routes: [], pageOffset: 0, totalSlots: this.pageSize, activeCount: 0 };

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'mod-matrix__canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.container?.appendChild(this.canvas);

    this._onMove = (e) => {
      const { lane } = this.#zoneMetrics(e);
      if (lane === this.hoverLane) return;
      this.hoverLane = lane;
      this.#startAnim();
      this.draw();
    };
    this._onLeave = () => {
      if (this.hoverLane === -1) return;
      this.hoverLane = -1;
      this.#stopAnim();
      this.draw();
    };
    this._onClick = (e) => {
      const { lane, zone } = this.#zoneMetrics(e);
      this.onSelectSlot?.(this.snapshot.pageOffset + lane, zone);
    };

    this.canvas.addEventListener('mousemove', this._onMove);
    this.canvas.addEventListener('mouseleave', this._onLeave);
    this.canvas.addEventListener('click', this._onClick);
    if (!this.container?.hidden) this.resize();
  }

  update(snapshot = {}) {
    this.snapshot = {
      routes: snapshot.routes ?? [],
      pageOffset: snapshot.pageOffset ?? 0,
      totalSlots: snapshot.totalSlots ?? this.pageSize,
      activeCount: snapshot.activeCount ?? 0,
    };
    this.draw();
  }

  resize() {
    const rect = this.container?.getBoundingClientRect?.() ?? { width: 520, height: 240 };
    const w = Math.max(240, Math.round(rect.width || 520));
    const h = Math.max(180, Math.round(rect.height || 240));
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    this.logicalW = w;
    this.logicalH = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.draw();
  }

  #zoneMetrics(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const w = rect.width || this.logicalW || 520;
    const h = rect.height || this.logicalH || 240;
    const lane = Math.min(this.pageSize - 1, Math.max(0, Math.floor((y / h) * this.pageSize)));
    return { lane, zone: x < w * 0.28 ? 'source' : (x > w * 0.72 ? 'destination' : 'center') };
  }

  #startAnim() {
    if (this.rafId || typeof requestAnimationFrame !== 'function') return;
    const tick = () => {
      if (this.hoverLane < 0) { this.rafId = 0; return; }
      this.animPhase = (this.animPhase + 0.14) % (Math.PI * 2);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  #stopAnim() {
    if (this.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  draw() {
    if (this.container?.hidden) return;
    const ctx = this.canvas.getContext?.('2d');
    if (!ctx) return;

    const w = this.logicalW || 520;
    const h = this.logicalH || 240;
    const dpr = this.dpr || 1;
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w * dpr, h * dpr);
    ctx.scale?.(dpr, dpr);
    if (w < 60 || h < 60) return;

    const pal = resolveGraphPalette(this.canvas);
    const laneCount = Math.max(1, this.pageSize);
    const topPad = 18;
    const slotH = (h - topPad) / laneCount;
    const cx = w * 0.5;
    const srcX = Math.max(108, w * 0.25);
    const dstX = Math.min(w - 108, w * 0.75);
    const metrics = {
      topPad,
      slotH,
      cx,
      srcX,
      dstX,
      pillW: Math.max(76, srcX - 16),
      pillH: Math.min(20, Math.max(15, slotH - 6)),
      cpOff: Math.max(24, (dstX - srcX) * 0.24),
    };

    drawGraphHeader(ctx, pal, w, cx, this.snapshot);
    for (let i = 0; i < laneCount; i++) {
      drawGraphLane(ctx, pal, metrics, this, i);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    this.#stopAnim();
    this.canvas.removeEventListener('mousemove', this._onMove);
    this.canvas.removeEventListener('mouseleave', this._onLeave);
    this.canvas.removeEventListener('click', this._onClick);
    this.canvas.remove();
  }
}
