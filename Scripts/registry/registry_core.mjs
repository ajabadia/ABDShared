/**
 * @file registry_core.mjs
 * @brief Núcleo determinista de validación de esquemas de parámetros y codegen C++20 / ESM.
 */

import { formatFloat, generateCppHeader } from './registry_cpp_emit.mjs';

export { formatFloat, generateCppHeader };

export const TYPE_ALIASES = Object.freeze({ bool: 'boolean' });
export const VALID_TYPES = Object.freeze(['continuous', 'bipolar', 'integer', 'choice', 'boolean']);
export const VALID_CURVES = Object.freeze(['Linear', 'Exp', 'Pow', 'SymBipolar', 'PiecewiseLinear', 'Lut', 0, 1, 2, 3]);
export const VALID_WIRES = Object.freeze(['None', 'CC', 'SysEx', 'Nrpn', -1, 0, 1, 2]);
export const VALID_CODECS = Object.freeze(['Value', 'Bipolar', 'Enum', 'SignedByte', 'Bitfield', 0, 1, 2]);
export const VALID_SMOOTHING = Object.freeze(['None', 'Linear', 'Log', 'Logarithmic', 0, 1]);

export function computeStableClapId(paramId) {
  const s = String(paramId || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) & 0x7fffffff) || 1;
}

export function normalizeType(type) {
  return TYPE_ALIASES[type] || type;
}

export function normalizeParam(p) {
  return { ...p, type: normalizeType(p.type) };
}

export function validateAndProcess(rawParams) {
  if (!Array.isArray(rawParams)) {
    return { processed: [], errors: ['Schema "parameters" must be an array'], sysexCount: 0 };
  }

  const errors = [];
  const seenIds = new Set();
  const seenCcs = new Map();
  const seenClapIds = new Map();
  let sysexCounter = 0;

  const processed = rawParams.map((raw, index) => {
    const p = normalizeParam(raw || {});
    if (!p.id || !p.name || p.min === undefined || p.max === undefined || p.default === undefined || !p.type) {
      errors.push(`Parameter missing required field (id/name/min/max/default/type): ${JSON.stringify(p)}`);
    }
    if (!VALID_TYPES.includes(p.type)) {
      errors.push(`[${p.id}] unknown type "${p.type}" (valid: ${VALID_TYPES.join(', ')})`);
    }
    if (p.curve !== undefined && p.curve !== null && !VALID_CURVES.includes(p.curve)) {
      errors.push(`[${p.id}] curve value "${p.curve}" invalid`);
    }
    if (p.type === 'choice' && (!Array.isArray(p.choices) || p.choices.length < 2)) {
      errors.push(`[${p.id}] choice type requires at least 2 choices`);
    }
    if (p.id) {
      if (seenIds.has(p.id)) {
        errors.push(`[${p.id}] duplicate parameter id`);
      }
      seenIds.add(p.id);
    }

    const cc = (p.cc !== null && p.cc !== undefined) ? Number(p.cc) : -1;
    if (Number.isFinite(cc) && cc >= 0) {
      if (seenCcs.has(cc)) {
        errors.push(`CC ${cc} assigned to both "${seenCcs.get(cc)}" and "${p.id}"`);
      }
      seenCcs.set(cc, p.id);
    }

    if (p.wire !== undefined && p.wire !== null && !VALID_WIRES.includes(p.wire)) {
      errors.push(`[${p.id}] wire value "${p.wire}" invalid`);
    }
    if (p.wireCodec !== undefined && p.wireCodec !== null && !VALID_CODECS.includes(p.wireCodec)) {
      errors.push(`[${p.id}] wireCodec value "${p.wireCodec}" invalid`);
    }
    if (p.smoothing !== undefined && p.smoothing !== null && !VALID_SMOOTHING.includes(p.smoothing)) {
      errors.push(`[${p.id}] smoothing value "${p.smoothing}" invalid`);
    }

    const hasHostRange = p.hostMin !== undefined && p.hostMax !== undefined;
    const effMin = hasHostRange ? p.hostMin : p.min;
    const effMax = hasHostRange ? p.hostMax : p.max;
    const effDef = p.hostDefault !== undefined ? p.hostDefault : p.default;
    const sysexOffset = p.sysex === false ? -1 : sysexCounter++;

    let clapId = (Number.isInteger(p.clapId) && p.clapId >= 0) ? p.clapId : computeStableClapId(p.id);
    if (Number.isInteger(p.clapId)) {
      if (seenClapIds.has(clapId)) errors.push(`clapId ${clapId} duplicated on "${seenClapIds.get(clapId)}" and "${p.id}"`);
    } else {
      while (seenClapIds.has(clapId)) clapId = ((clapId + 1) & 0x7fffffff) || 1;
    }
    if (p.id) seenClapIds.set(clapId, p.id);
    const aliases = Array.isArray(p.aliases) ? p.aliases.map(String).filter(Boolean) : [];

    return {
      ...p,
      ...(hasHostRange ? { wireMin: p.min, wireMax: p.max, wireDefault: p.default } : {}),
      ...(Number.isFinite(p.legacyDefault) ? { legacyDefault: Number(p.legacyDefault) } : {}),
      min: effMin,
      max: effMax,
      default: effDef,
      clapId,
      aliases,
      index,
      cc: Number.isFinite(cc) ? cc : -1,
      sysexOffset,
      isDiscrete: p.type === 'integer' || p.type === 'choice' || p.type === 'boolean',
    };
  });

  return { processed, errors, sysexCount: sysexCounter };
}

export function generateJsModule(schema, processed) {
  const payload = {
    synth: schema?.synth || schema?.id || 'ABD_SYNTH',
    version: schema?.version || '1.0.0',
    ...(schema?.topology ? { topology: schema.topology } : {}),
    ...(schema?.performanceDeck ? { performanceDeck: schema.performanceDeck } : {}),
    parameters: processed,
  };
  return [
    '// AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.',
    `export const PARAMETERS_SPEC = ${JSON.stringify(payload, null, 2)};`,
    '',
    'export const PARAM_LOOKUP = new Map(',
    '  PARAMETERS_SPEC.parameters.map((p) => [p.id, p])',
    ');',
    '',
  ].join('\n');
}
