/**
 * @file registry_core.mjs
 * @brief Nucleo determinista de validacion de esquemas de parametros y codegen C++20 / ESM.
 */

export const TYPE_ALIASES = Object.freeze({ bool: 'boolean' });
export const VALID_TYPES = Object.freeze(['continuous', 'bipolar', 'integer', 'choice', 'boolean']);
export const VALID_CURVES = Object.freeze(['Linear', 'Exp', 'Pow', 'SymBipolar', 'PiecewiseLinear', 'Lut', 0, 1, 2, 3]);
export const VALID_WIRES = Object.freeze(['None', 'CC', 'SysEx', 'Nrpn', -1, 0, 1, 2]);
export const VALID_CODECS = Object.freeze(['Value', 'Bipolar', 'Enum', 'SignedByte', 'Bitfield', 0, 1, 2]);
export const VALID_SMOOTHING = Object.freeze(['None', 'Linear', 'Log', 'Logarithmic', 0, 1]);

export function normalizeType(type) {
  return TYPE_ALIASES[type] || type;
}

export function normalizeParam(p) {
  return { ...p, type: normalizeType(p.type) };
}

export function formatFloat(val) {
  const num = Number(val);
  const str = Number.isFinite(num) ? String(num) : '0';
  return str.includes('.') ? `${str}f` : `${str}.0f`;
}

function escapeCppString(s) {
  return String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

export function validateAndProcess(rawParams) {
  if (!Array.isArray(rawParams)) {
    return { processed: [], errors: ['Schema "parameters" must be an array'], sysexCount: 0 };
  }

  const errors = [];
  const seenIds = new Set();
  const seenCcs = new Map();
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

    const sysexOffset = p.sysex === false ? -1 : sysexCounter++;
    return {
      ...p,
      index,
      cc: Number.isFinite(cc) ? cc : -1,
      sysexOffset,
      isDiscrete: p.type === 'integer' || p.type === 'choice' || p.type === 'boolean',
    };
  });

  return { processed, errors, sysexCount: sysexCounter };
}

export function generateCppHeader(schema, processed, { namespaceName = 'ABD::Registry' } = {}) {
  const synthName = String(schema?.synth || schema?.id || 'ABD_SYNTH');
  const nsParts = String(namespaceName || 'ABD::Registry').split('::').filter(Boolean);
  const openNs = nsParts.map((n) => `namespace ${n} {`).join(' ');
  const closeNs = nsParts.map((n) => `}`).join(' ') + ` // namespace ${nsParts.join('::')}`;

  const rows = processed.map((p, idx) => {
    const typeEnum = p.type === 'continuous' ? 0 : (p.type === 'integer' ? 1 : (p.type === 'choice' ? 2 : (p.type === 'boolean' ? 3 : 4)));
    return `    { ${idx}u, "${escapeCppString(p.id)}", "${escapeCppString(p.name)}", "${escapeCppString(p.group || '')}", ${formatFloat(p.min)}, ${formatFloat(p.max)}, ${formatFloat(p.default)}, ${p.cc}, ${p.sysexOffset}, ${typeEnum}u, ${p.isDiscrete ? 'true' : 'false'} }`;
  });

  const lines = [
    '// AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.',
    `// Source schema: ${synthName}`,
    '#pragma once',
    '',
    '#include <array>',
    '#include <cstddef>',
    '#include <cstdint>',
    '#include <string_view>',
    '',
    openNs,
    '',
    'struct ParamSpec {',
    '    std::uint32_t index;',
    '    const char* id;',
    '    const char* name;',
    '    const char* group;',
    '    float minValue;',
    '    float maxValue;',
    '    float defaultValue;',
    '    int cc;',
    '    int sysexOffset;',
    '    std::uint8_t valueType;',
    '    bool isDiscrete;',
    '};',
    '',
    `inline constexpr std::size_t kParameterCount = ${processed.length};`,
    '',
    'inline constexpr std::array<ParamSpec, kParameterCount> kParameters {{',
    ...rows.map((r, i) => (i + 1 < rows.length ? `${r},` : r)),
    '}};',
    '',
    '[[nodiscard]] inline const ParamSpec* findParameterById(std::string_view id) noexcept {',
    '    for (const auto& entry : kParameters) {',
    '        if (entry.id != nullptr && id == entry.id) return &entry;',
    '    }',
    '    return nullptr;',
    '}',
    '',
    closeNs,
    '',
  ];
  return lines.join('\n');
}

export function generateJsModule(schema, processed) {
  const payload = {
    synth: schema?.synth || schema?.id || 'ABD_SYNTH',
    version: schema?.version || '1.0.0',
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
