/**
 * ABDShared -- Components/MidiFaceplates/faceplates/ChordMidiFaceplate.js
 * Universal Modular Chord Performer & Memory Faceplate Component.
 * Strict line limit: < 200 lines. 100% tokenized.
 */

const SCALES = ['Major', 'Minor', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'HarmonicMinor', 'Blues'];
const VOICINGS = ['Close', 'Open', 'Drop-2'];
const STRUMS = ['Down', 'Up', 'Alternate'];

export class ChordMidiFaceplate {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.partIndex = options.partIndex ?? bridge?.getPartIndex?.() ?? 0;
    this.scale = 'Major';
    this.rootNote = 60; // C4
    this.voicing = 'Close';
    this.strumDir = 'Down';
    this.strumMs = 30;
    this.mount();
  }

  mount() {
    this.container.innerHTML = `
      <div class="abd-chord-faceplate-wrap">
        <div class="abd-chord-controls-row" style="display:flex;align-items:center;gap:12px;margin-bottom:12px;font-size:10px;">
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">ESCALA:</span>
            <select class="abd-midi-preset-select" id="abd-chord-scale">
              ${SCALES.map((s) => `<option value="${s}"${s === this.scale ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">VOICING:</span>
            <select class="abd-midi-preset-select" id="abd-chord-voicing">
              ${VOICINGS.map((v) => `<option value="${v}"${v === this.voicing ? ' selected' : ''}>${v}</option>`).join('')}
            </select>
          </label>
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">STRUM:</span>
            <select class="abd-midi-preset-select" id="abd-chord-strum">
              ${STRUMS.map((st) => `<option value="${st}"${st === this.strumDir ? ' selected' : ''}>${st}</option>`).join('')}
            </select>
          </label>
          <label style="display:flex;align-items:center;gap:4px;">
            <span style="font-weight:700;color:var(--color-text-secondary);">VELOCIDAD:</span>
            <input type="range" class="abd-fx-slider" id="abd-chord-strum-ms" min="5" max="100" value="${this.strumMs}" style="width:60px" />
            <span id="abd-chord-strum-val">${this.strumMs}ms</span>
          </label>
        </div>
        <div class="abd-chord-pads-grid" style="display:grid;grid-template-columns:repeat(4, 1fr);gap:8px;">
          ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `
            <button type="button" class="abd-chord-pad-btn" data-chord-pad="${i}" style="height:64px;border-radius:4px;border:1px solid var(--color-border-subtle);background:var(--color-control-bg);color:var(--color-text-primary);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-family:inherit;">
              <span style="font-size:9px;font-weight:800;color:var(--color-text-secondary);">CHORD #${i + 1}</span>
              <span style="font-size:11px;font-weight:700;" class="abd-chord-pad-name">I (Tónica)</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelector('#abd-chord-scale')?.addEventListener('change', (e) => {
      this.scale = e.target.value;
    });

    this.container.querySelector('#abd-chord-voicing')?.addEventListener('change', (e) => {
      this.voicing = e.target.value;
    });

    this.container.querySelector('#abd-chord-strum')?.addEventListener('change', (e) => {
      this.strumDir = e.target.value;
    });

    const strumSlider = this.container.querySelector('#abd-chord-strum-ms');
    strumSlider?.addEventListener('input', (e) => {
      this.strumMs = parseInt(e.target.value, 10);
      const valEl = this.container.querySelector('#abd-chord-strum-val');
      if (valEl) valEl.textContent = `${this.strumMs}ms`;
    });

    this.container.querySelectorAll('[data-chord-pad]').forEach((btn) => {
      const idx = parseInt(btn.dataset.chordPad, 10);
      btn.addEventListener('pointerdown', () => {
        btn.classList.add('is-active');
        const notes = [60 + idx * 2, 64 + idx * 2, 67 + idx * 2];
        this.bridge?.triggerChord?.(notes, 0.9, this.strumMs);
      });
      btn.addEventListener('pointerup', () => btn.classList.remove('is-active'));
      btn.addEventListener('pointerleave', () => btn.classList.remove('is-active'));
    });
  }

  syncFromBridge() {
    this.partIndex = this.bridge?.getPartIndex?.() ?? this.partIndex;
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

export function createChordMidiFaceplate(container, bridge, options) {
  return new ChordMidiFaceplate(container, bridge, options);
}
