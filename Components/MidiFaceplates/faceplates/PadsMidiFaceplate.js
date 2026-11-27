/**
 * ABDShared -- Components/MidiFaceplates/faceplates/PadsMidiFaceplate.js
 * Universal Modular 16 MPC Performance Pads Faceplate Component.
 * Strict line limit: < 200 lines. 100% tokenized.
 */

import { MpcPadMatrix } from '../../Controls/MpcPadMatrix.js';

export class PadsMidiFaceplate {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.partIndex = options.partIndex ?? bridge?.getPartIndex?.() ?? 0;
    this.matrix = null;
    this.mount();
  }

  mount() {
    this.container.innerHTML = `
      <div class="abd-pads-faceplate-wrap">
        <div class="abd-pads-toolbar" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-size:10px;">
          <div style="display:flex;gap:6px;">
            <button type="button" class="abd-midi-modal-btn is-active" data-pad-mode="drum">DRUM KIT</button>
            <button type="button" class="abd-midi-modal-btn" data-pad-mode="chromatic">CHROMATIC</button>
            <button type="button" class="abd-midi-modal-btn" data-pad-mode="chords">CHORDS</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <label style="display:flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" id="abd-pads-full-vel" checked />
              <span style="font-size:9px;font-weight:700;">FULL VEL (127)</span>
            </label>
          </div>
        </div>
        <div class="abd-pads-matrix-mount" id="abd-pads-mount"></div>
      </div>
    `;

    const mountEl = this.container.querySelector('#abd-pads-mount');
    if (mountEl) {
      this.matrix = new MpcPadMatrix(mountEl, {
        mode: 'drum',
        fullLevel: true,
        onPadTrigger: (padIdx, note, vel, meta) => {
          const normVel = (vel || 127) / 127;
          if (Array.isArray(meta?.notes)) {
            this.bridge?.triggerChord?.(meta.notes, normVel, 30);
          } else {
            this.bridge?.noteOn?.(note, normVel);
          }
        },
        onPadRelease: (_padIdx, note) => {
          this.bridge?.noteOff?.(note);
        },
      });
    }

    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelectorAll('[data-pad-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.padMode;
        this.container.querySelectorAll('[data-pad-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
        if (this.matrix) this.matrix.setMode(mode);
      });
    });

    const fullVelCb = this.container.querySelector('#abd-pads-full-vel');
    fullVelCb?.addEventListener('change', (e) => {
      if (this.matrix) this.matrix.fullLevel = Boolean(e.target.checked);
    });
  }

  syncFromBridge() {
    this.partIndex = this.bridge?.getPartIndex?.() ?? this.partIndex;
  }

  destroy() {
    if (this.matrix?.destroy) this.matrix.destroy();
    this.matrix = null;
    this.container.innerHTML = '';
  }
}

export function createPadsMidiFaceplate(container, bridge, options) {
  return new PadsMidiFaceplate(container, bridge, options);
}
