/**
 * ABDShared — Components/SynthEngines/Mcs48/mcs48MatrixView.js
 * Fila inferior UnitKit de MCS-48 al 100% de ancho: Matriz de Comandos (8 Pasos).
 * Strictly < 200 lines. 0 overrides (hereda contexto 'ms2000'), 0 #hex/rgb.
 */

import { StepMatrix } from '../../Controls/stepMatrix.js';
import { createKitCard } from '../../UnitKit/index.js';

export class Mcs48MatrixView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.stepMatrix = null;

    this.el = document.createElement('div');
    this.el.className = 'abd-kit-pane-body';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  render() {
    this.el.replaceChildren();
    const isEs = this.locale === 'es';

    const mxCard = createKitCard(this.el, {
      id: 'mcs48-matrix',
      title: isEs ? 'Matriz de comandos (8 Pasos)' : 'Hardware Command Matrix (8 Steps)',
      hasHeaderActions: true,
    });
    mxCard.actionsEl.innerHTML = `
      <button type="button" class="btn btn-xs btn-outline" data-act="rnd-seed" title="${isEs ? 'Mutación aleatoria' : 'Random mutation'}">RND SEED</button>
      <button type="button" class="btn btn-xs btn-outline" data-act="reset-mx" title="${isEs ? 'Resetear matriz' : 'Reset matrix'}">RESET</button>`;

    const mxMount = document.createElement('div');
    mxMount.dataset.mount = 'matrix';
    mxMount.style.cssText = 'inline-size:100%;overflow-x:auto;';
    mxCard.bodyEl.appendChild(mxMount);

    this._mountMatrix(mxMount);
    mxCard.actionsEl.querySelector('[data-act="rnd-seed"]')?.addEventListener('click', () => this.randomizeMatrix());
    mxCard.actionsEl.querySelector('[data-act="reset-mx"]')?.addEventListener('click', () => this.resetMatrix());
  }

  _mountMatrix(mount) {
    try {
      this.stepMatrix = new StepMatrix(mount, {
        targets: [
          { id: 'engine_clock', label: 'CLOCK' },
          { id: 'latch_write', label: 'LATCH' },
        ],
        mutations: ['none', 'increment', 'decrement', 'random', 'wrap'],
        targetRange: (target) => (
          target === 'latch_write'
            ? { min: 0, max: 255, step: 1, decimals: 0 }
            : { min: 0.0625, max: 8.0, step: 0.0625, decimals: 3 }
        ),
        formatValue: (target, val) => (
          target === 'latch_write'
            ? `0x${Number(val).toString(16).toUpperCase().padStart(2, '0')}`
            : `${Number(val).toFixed(3)}x`
        ),
        onChange: (rowIndex, payload) => {
          this.bridge.setMatrixRow?.(rowIndex, payload);
        },
      });
      this.resetMatrix();
    } catch { /* JSDOM / headless fallback */ }
  }

  randomizeMatrix() {
    const pentatonic = [48, 51, 53, 55, 58, 60, 63, 65, 67, 70];
    const rows = [];
    for (let i = 0; i < 8; i++) {
      const note = pentatonic[Math.floor(Math.random() * pentatonic.length)];
      const isLatch = Math.random() > 0.6;
      rows.push({
        enabled: i === 0 || Math.random() > 0.25,
        note,
        target: isLatch ? 'latch_write' : 'engine_clock',
        value: isLatch ? Math.floor(Math.random() * 256) : Number((0.5 + Math.random() * 2.0).toFixed(3)),
        probability: Number((0.7 + Math.random() * 0.3).toFixed(2)),
        delayMs: Math.floor(Math.random() * 40) * 10,
        mutation: ['none', 'increment', 'decrement', 'random'][Math.floor(Math.random() * 4)],
        mutationAmount: isLatch ? 1 : 0.0625,
      });
    }
    this.stepMatrix?.setRows(rows);
    rows.forEach((r, idx) => this.bridge.setMatrixRow?.(idx, r));
  }

  resetMatrix() {
    const rows = [];
    for (let i = 0; i < 8; i++) {
      rows.push({
        enabled: i === 0,
        note: 48 + i,
        target: 'engine_clock',
        value: 1.0,
        probability: 1.0,
        delayMs: 0,
        mutation: 'none',
        mutationAmount: 0.0625,
      });
    }
    this.stepMatrix?.setRows(rows);
    rows.forEach((r, idx) => this.bridge.setMatrixRow?.(idx, r));
  }

  sync(state = {}) {
    if (Array.isArray(state.rows)) this.stepMatrix?.setRows(state.rows);
  }

  setLocale(locale) {
    this.locale = locale === 'es' ? 'es' : 'en';
    this.render();
  }

  destroy() {
    this.stepMatrix = null;
    this.el.remove();
  }
}
