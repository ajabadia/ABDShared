/**
 * @file registry_cpp_emit.mjs
 * @brief Generador de cabecera C++20 (`ParamSpec` + `ParamLawEntry`) desde esquema CDD v2.0.
 */

export function formatFloat(val) {
  const num = Number(val);
  const str = Number.isFinite(num) ? String(num) : '0';
  return str.includes('.') ? `${str}f` : `${str}.0f`;
}

export function curveToEnumId(curve) {
  if (curve === 'Exp' || curve === 1) return 1;
  if (curve === 'Pow' || curve === 2) return 2;
  if (curve === 'SymBipolar' || curve === 3) return 3;
  if (curve === 'PiecewiseLinear') return 4;
  if (curve === 'Lut') return 5;
  return 0;
}

function escapeCppString(s) {
  return String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

export function generateCppHeader(schema, processed, { namespaceName = 'ABD::Registry' } = {}) {
  const synthName = String(schema?.synth || schema?.id || 'ABD_SYNTH');
  const nsParts = String(namespaceName || 'ABD::Registry').split('::').filter(Boolean);
  const openNs = nsParts.map((n) => `namespace ${n} {`).join(' ');
  const closeNs = nsParts.map(() => `}`).join(' ') + ` // namespace ${nsParts.join('::')}`;

  const rows = processed.map((p, idx) => {
    const typeEnum = p.type === 'continuous' ? 0 : (p.type === 'integer' ? 1 : (p.type === 'choice' ? 2 : (p.type === 'boolean' ? 3 : 4)));
    return `    { ${idx}u, "${escapeCppString(p.id)}", "${escapeCppString(p.name)}", "${escapeCppString(p.group || '')}", ${formatFloat(p.min)}, ${formatFloat(p.max)}, ${formatFloat(p.default)}, ${p.cc}, ${p.sysexOffset}, ${typeEnum}u, ${p.isDiscrete ? 'true' : 'false'} }`;
  });

  const lawRows = processed.map((p) => {
    const wMin = p.wireMin ?? p.min;
    const wMax = p.wireMax ?? p.max;
    const hasZc = p.wireZeroCenter !== undefined && p.wireZeroCenter !== null;
    const zc = hasZc ? p.wireZeroCenter : 0;
    const dMin = p.domainMin ?? p.min;
    const dMax = p.domainMax ?? p.max;
    const p0 = p.curveP0 ?? 1;
    const p1 = p.curveP1 ?? 1;
    const bp = p.binaryPacking || {};
    const byteOff = Number.isInteger(bp.byteOffset) ? bp.byteOffset : -1;
    const bitShift = Number.isInteger(bp.bitShift) ? bp.bitShift : 0;
    const bitMask = Number.isInteger(bp.bitMask) ? bp.bitMask : 0;
    const curveId = curveToEnumId(p.curve);
    return `    { ${formatFloat(wMin)}, ${formatFloat(wMax)}, ${formatFloat(zc)}, ${formatFloat(p.min)}, ${formatFloat(p.max)}, ${formatFloat(p.default)}, ${formatFloat(dMin)}, ${formatFloat(dMax)}, ${formatFloat(p0)}, ${formatFloat(p1)}, ${byteOff}, ${bitShift}u, ${bitMask}u, ${curveId}u, ${hasZc ? 'true' : 'false'} }`;
  });

  const clapIdRows = processed.map((p, idx) => `${Number.isInteger(p.clapId) ? p.clapId : idx}u`);
  const aliasRows = [];
  processed.forEach((p, idx) => {
    for (const al of (p.aliases || [])) {
      aliasRows.push(`    { "${escapeCppString(al)}", ${idx}u }`);
    }
  });

  return [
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
    'struct ParamLawEntry {',
    '    float wireMin;',
    '    float wireMax;',
    '    float wireZeroCenter;',
    '    float hostMin;',
    '    float hostMax;',
    '    float hostDefault;',
    '    float domainMin;',
    '    float domainMax;',
    '    float curveP0;',
    '    float curveP1;',
    '    std::int32_t byteOffset;',
    '    std::uint8_t bitShift;',
    '    std::uint8_t bitMask;',
    '    std::uint8_t curveType;',
    '    bool hasWireZeroCenter;',
    '};',
    '',
    `inline constexpr std::size_t kParameterCount = ${processed.length};`,
    '',
    'inline constexpr std::array<ParamSpec, kParameterCount> kParameters {{',
    ...rows.map((r, i) => (i + 1 < rows.length ? `${r},` : r)),
    '}};',
    '',
    'inline constexpr std::array<ParamLawEntry, kParameterCount> kParamLaws {{',
    ...lawRows.map((r, i) => (i + 1 < lawRows.length ? `${r},` : r)),
    '}};',
    '',
    'inline constexpr std::array<std::uint32_t, kParameterCount> kStableClapIds {{',
    `    ${clapIdRows.join(', ')}`,
    '}};',
    '',
    'struct ParamAliasEntry { const char* alias; std::uint32_t targetIndex; };',
    `inline constexpr std::size_t kParamAliasCount = ${aliasRows.length};`,
    ...(aliasRows.length > 0
      ? [
          'inline constexpr std::array<ParamAliasEntry, kParamAliasCount> kParamAliases {{',
          ...aliasRows.map((r, i) => (i + 1 < aliasRows.length ? `${r},` : r)),
          '}};',
          '[[nodiscard]] inline std::int32_t resolveAliasIndex(std::string_view key) noexcept {',
          '    for (const auto& a : kParamAliases) { if (a.alias != nullptr && key == a.alias) return static_cast<std::int32_t>(a.targetIndex); }',
          '    return -1;',
          '}',
        ]
      : [
          '[[nodiscard]] inline std::int32_t resolveAliasIndex(std::string_view) noexcept { return -1; }',
        ]),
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
  ].join('\n');
}
