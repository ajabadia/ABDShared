/**
 * ABDShared — AnalogStereoVuMeter.js
 * Reusable 4-layer vintage analog VU meter (fondo + needle + glass + bezel)
 * with calibrated dB->angle mapping and analog ballistics. Strictly < 160 lines.
 */

const fondoUrl = new URL('../../Assets/vumeter/fondo.webp', import.meta.url).href;
const agujaUrl = new URL('../../Assets/vumeter/aguja.webp', import.meta.url).href;
const cristalUrl = new URL('../../Assets/vumeter/cristal.webp', import.meta.url).href;
const carcasaUrl = new URL('../../Assets/vumeter/carcasa.webp', import.meta.url).href;

// Calibrated against fondo-000.png tick geometry relative to aguja.webp (-42.57 deg rest at -20 VU).
const VU_CURVE = [
  [-20, 0.0],
  [-15, 13.3],
  [-10, 23.6],
  [-5, 34.8],
  [-3, 43.1],
  [-1, 51.1],
  [0, 59.6],
  [3, 69.8],
  [5, 84.1],
];

function vuDbToRotationDeg(vuDb) {
  if (!Number.isFinite(vuDb) || vuDb <= VU_CURVE[0][0]) return VU_CURVE[0][1];
  const last = VU_CURVE[VU_CURVE.length - 1];
  if (vuDb >= last[0]) return last[1];
  for (let i = 1; i < VU_CURVE.length; i += 1) {
    const [db0, a0] = VU_CURVE[i - 1];
    const [db1, a1] = VU_CURVE[i];
    if (vuDb <= db1) {
      const t = (vuDb - db0) / (db1 - db0);
      return a0 + t * (a1 - a0);
    }
  }
  return 0.0;
}

function linearToVuDb(peak, referenceDb) {
  const safe = Math.max(0, Number(peak) || 0);
  const dbfs = safe <= 1e-4 ? -60.0 : 20.0 * Math.log10(safe);
  return Math.max(-20.0, Math.min(5.0, dbfs - referenceDb));
}

export class AnalogStereoVuMeter {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) throw new Error('AnalogStereoVuMeter: container not found');

    this.opts = {
      channels: options.channels === 1 ? 1 : 2,
      labels: options.labels || (options.channels === 1 ? ['M'] : ['L', 'R']),
      referenceDb: Number.isFinite(options.referenceDb) ? options.referenceDb : -6.0,
      tauAttack: Number.isFinite(options.tauAttack) ? options.tauAttack : 0.075,
      tauRelease: Number.isFinite(options.tauRelease) ? options.tauRelease : 0.22,
      ariaLabel: options.ariaLabel || 'Analog Stereo VU Meter',
    };

    this._destroyed = false;
    this._lastTimeMs = 0;
    this._channels = [];
    this._buildDom();
    this.reset();
  }

  _buildDom() {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'abd-analog-vu';
    this.wrapper.setAttribute('role', 'meter');
    this.wrapper.setAttribute('aria-label', this.opts.ariaLabel);

    for (let i = 0; i < this.opts.channels; i += 1) {
      const chLabel = this.opts.labels[i] || `CH${i + 1}`;
      const unit = document.createElement('div');
      unit.className = 'abd-analog-vu__unit';
      unit.innerHTML = `
        <div class="abd-analog-vu__dial">
          <img class="abd-analog-vu__layer" src="${fondoUrl}" alt="" draggable="false" />
          <img class="abd-analog-vu__layer abd-analog-vu__needle" src="${agujaUrl}" alt="" draggable="false" />
          <img class="abd-analog-vu__layer" src="${cristalUrl}" alt="" draggable="false" />
          <img class="abd-analog-vu__layer" src="${carcasaUrl}" alt="" draggable="false" />
        </div>
        <span class="abd-analog-vu__label">${chLabel}</span>
      `;
      this.wrapper.appendChild(unit);
      this._channels.push({
        unit,
        needle: unit.querySelector('.abd-analog-vu__needle'),
        labelEl: unit.querySelector('.abd-analog-vu__label'),
        smoothedDb: -20.0,
      });
    }

    this.container.appendChild(this.wrapper);
  }

  setLevels(peakL, peakR) {
    if (this._destroyed) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = this._lastTimeMs > 0
      ? Math.max(0.004, Math.min(0.1, (now - this._lastTimeMs) * 0.001))
      : 0.016;
    this._lastTimeMs = now;

    const peaks = [peakL, peakR ?? peakL];
    for (let i = 0; i < this._channels.length; i += 1) {
      const ch = this._channels[i];
      const targetDb = linearToVuDb(peaks[i], this.opts.referenceDb);
      const tau = targetDb > ch.smoothedDb ? this.opts.tauAttack : this.opts.tauRelease;
      const coeff = 1.0 - Math.exp(-dt / Math.max(0.005, tau));
      ch.smoothedDb += (targetDb - ch.smoothedDb) * coeff;
      const deg = vuDbToRotationDeg(ch.smoothedDb);
      if (ch.needle) ch.needle.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      ch.unit.classList.toggle('is-hot', ch.smoothedDb >= 0.0);
    }
  }

  reset() {
    this._lastTimeMs = 0;
    for (const ch of this._channels) {
      ch.smoothedDb = -20.0;
      if (ch.needle) ch.needle.style.transform = 'rotate(0.00deg)';
      ch.unit.classList.remove('is-hot');
    }
  }

  destroy() {
    this._destroyed = true;
    this.wrapper?.remove();
    this._channels = [];
  }
}
