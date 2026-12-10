/**
 * @file signalProbeTooltip.js
 * @brief Formateo metrológico y tooltip seguro (textContent) para sondas de señal en rack.
 */

function toDbfs(linear) {
  const mag = Math.abs(Number(linear));
  if (!Number.isFinite(mag) || mag <= 1e-6) return '-inf';
  return (20 * Math.log10(mag)).toFixed(1);
}

/**
 * Formatea una lectura de sonda de señal en texto plano limpio (RMS, pico, frecuencia, voltaje).
 */
export function formatSignalProbeReadout(reading = {}) {
  const label = reading.label ? String(reading.label) : '';
  const unit = reading.unit === 'V' ? 'V' : 'dBFS';
  const parts = [];

  if (label) parts.push(label);

  if (unit === 'V') {
    const v = reading.voltage !== null && reading.voltage !== undefined
      ? Number(reading.voltage)
      : Number(reading.rms ?? 0);
    parts.push(`${Number.isFinite(v) ? v.toFixed(2) : '0.00'} V`);
  } else {
    parts.push(`RMS ${toDbfs(reading.rms ?? 0)} dBFS`);
    if (reading.peak !== undefined) {
      parts.push(`Peak ${toDbfs(reading.peak)} dBFS`);
    }
  }

  if (reading.freqHz !== null && reading.freqHz !== undefined && Number(reading.freqHz) > 0) {
    parts.push(`${Number(reading.freqHz).toFixed(1)} Hz`);
  }

  return parts.join(' | ');
}

/**
 * Crea un tooltip flotante sobre `hostEl` usando textContent exclusivamente y tokens CSS.
 */
export function createSignalProbeTooltip(hostEl, options = {}) {
  const doc = options.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('createSignalProbeTooltip requires a Document context');

  const offsetX = Number(options.offsetX ?? 12);
  const offsetY = Number(options.offsetY ?? 12);

  const el = doc.createElement('div');
  el.className = 'abd-signal-probe-tooltip';
  el.setAttribute('role', 'tooltip');
  el.setAttribute('data-visible', 'false');
  el.hidden = true;
  hostEl?.appendChild?.(el);

  const show = ({ x = 0, y = 0, viewportWidth = 1024, viewportHeight = 768, reading = {} } = {}) => {
    el.textContent = formatSignalProbeReadout(reading);
    el.hidden = false;
    el.setAttribute('data-visible', 'true');

    const w = Number(el.offsetWidth ?? 160) || 160;
    const h = Number(el.offsetHeight ?? 32) || 32;
    const px = Math.max(4, Math.min(Number(x) + offsetX, Math.max(4, Number(viewportWidth) - w - 4)));
    const py = Math.max(4, Math.min(Number(y) + offsetY, Math.max(4, Number(viewportHeight) - h - 4)));
    el.style.left = `${px}px`;
    el.style.top = `${py}px`;
  };

  const hide = () => {
    el.hidden = true;
    el.setAttribute('data-visible', 'false');
  };

  return {
    element: el,
    show,
    hide,
    destroy() {
      hide();
      el.remove?.();
    },
  };
}
