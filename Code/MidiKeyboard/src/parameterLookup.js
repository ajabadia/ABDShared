import { hasLut, lutNormalizedForValue, lutValueAt } from '@abdsynths/shared/contracts/lutRegistry.js';
import { paramCache } from './parameterSchemas.js';

export { init } from './parameterSchemas.js';

/**
 * Convierte un valor raw de MIDI (CC 0-127) al dominio físico
 *
 * @param {string} id - Identificador único del parámetro
 * @param {number} raw - Valor raw de MIDI (0-127)
 * @returns {number} Valor en dominio físico (Hz, segundos, etc.)
 */
export function lookupRawValue(id, raw) {
  const meta = paramCache.get(id);
  if (!meta) {
    return raw; // Fallback: retornar raw sin convertir
  }

  const { curve, curveP0, curveP1, domainMin, domainMax, lutId } = meta;
  const t = Math.max(0.0, Math.min(1.0, raw / 127.0));

  switch (curve) {
    case 'Lut': {
      // La tabla de firmware es la verdad: 128 entradas indexadas por el raw 0..127.
      if (!lutId || !hasLut(lutId)) {
        throw new Error(`Parameter '${id}' declara curve 'Lut' sin tabla resoluble (lutId: ${lutId})`);
      }
      return lutValueAt(lutId, t);
    }

    case 'Linear':
      return t * (domainMax - domainMin) + domainMin;

    case 'Exp':
      // Fórmula canónica: P0 * e^(P1 * t)
      if (typeof curveP0 === 'number' && typeof curveP1 === 'number') {
        return curveP0 * Math.exp(curveP1 * t);
      }
      return t * (domainMax - domainMin) + domainMin;

    case 'Pow': {
      // t ^ curveP1 escalado al dominio físico
      const p = typeof curveP1 === 'number' ? curveP1 : 1.0;
      return Math.pow(t, p) * (domainMax - domainMin) + domainMin;
    }

    case 'None':
    default:
      return t * (domainMax - domainMin) + domainMin;
  }
}

/**
 * Convierte un valor del dominio físico a raw de MIDI (CC 0-127)
 *
 * @param {string} id - Identificador único del parámetro
 * @param {number} domainValue - Valor en dominio físico
 * @returns {number} Valor raw de MIDI (0-127)
 */
export function domainToRawValue(id, domainValue) {
  const meta = paramCache.get(id);
  if (!meta) {
    return 64; // Fallback: valor medio
  }

  const { curve, curveP0, curveP1, domainMin, domainMax, lutId } = meta;

  switch (curve) {
    case 'Lut': {
      if (!lutId || !hasLut(lutId)) {
        throw new Error(`Parameter '${id}' declara curve 'Lut' sin tabla resoluble (lutId: ${lutId})`);
      }
      return Math.max(0, Math.min(127, Math.round(lutNormalizedForValue(lutId, domainValue) * 127.0)));
    }

    case 'Exp': {
      if (!curveP0 || !curveP1 || domainValue <= 0) return 0;
      const t = Math.log(domainValue / curveP0) / curveP1;
      return Math.max(0, Math.min(127, Math.round(t * 127.0)));
    }

    case 'Pow': {
      const span = domainMax - domainMin;
      if (span <= 0) return 0;
      const normalized = Math.max(0.0, Math.min(1.0, (domainValue - domainMin) / span));
      const p = typeof curveP1 === 'number' && curveP1 !== 0 ? curveP1 : 1.0;
      const t = Math.pow(normalized, 1.0 / p);
      return Math.max(0, Math.min(127, Math.round(t * 127.0)));
    }

    case 'Linear':
    case 'None':
    default: {
      const span = domainMax - domainMin;
      if (span <= 0) return 0;
      const normalized = Math.max(0.0, Math.min(1.0, (domainValue - domainMin) / span));
      return Math.max(0, Math.min(127, Math.round(normalized * 127.0)));
    }
  }
}

/**
 * Lookup con interpolación y soporte de clamp estricto
 *
 * @param {string} id - Identificador del parámetro
 * @param {number} raw - Valor raw (posiblemente fuera de [0, 127])
 * @returns {number} Valor en dominio físico
 */
export function lookupRawValueWithInterpolation(id, raw) {
  const meta = paramCache.get(id);
  if (!meta) {
    return raw;
  }

  const { curve, domainMin, domainMax } = meta;

  // En Lut los extremos los define la tabla, no el dominio declarado en el spec
  if (curve === 'Lut') return lookupRawValue(id, raw);

  // Clamp estricto del valor raw antes de lookup
  if (raw <= 0) return domainMin;
  if (raw >= 127) return domainMax;

  return lookupRawValue(id, raw);
}

// ── Conversiones de Aftertouch y ModWheel ────────────────────────────────────

/**
 * Convierte CC de Aftertouch (0-127) a presión normalizada [0.0, 1.0]
 */
export function rawToAftertouchPressure(raw) {
  const clamped = Math.max(0, Math.min(127, Number(raw) || 0));
  return clamped / 127.0;
}

/**
 * Convierte CC de ModWheel (0-127) a profundidad normalizada [0.0, 1.0]
 */
export function rawToModWheelDepth(raw) {
  const clamped = Math.max(0, Math.min(127, Number(raw) || 0));
  return clamped / 127.0;
}

/**
 * Convierte presión normalizada [0.0, 1.0] a CC de Aftertouch [0, 127]
 */
export function pressureToRaw(pressure) {
  const clamped = Math.max(0.0, Math.min(1.0, Number(pressure) || 0));
  return Math.round(clamped * 127.0);
}

/**
 * Convierte profundidad normalizada [0.0, 1.0] a CC de ModWheel [0, 127]
 */
export function modWheelToRaw(depth) {
  const clamped = Math.max(0.0, Math.min(1.0, Number(depth) || 0));
  return Math.round(clamped * 127.0);
}

/**
 * Retorna valor en dominio físico para Aftertouch
 */
export function rawToAftertouchDomain(raw) {
  return rawToAftertouchPressure(raw);
}

/**
 * Retorna valor en dominio físico para ModWheel
 */
export function rawToModWheelDomain(raw) {
  return rawToModWheelDepth(raw);
}
