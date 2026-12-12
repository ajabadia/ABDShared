/**
 * @file contractParameterCodec.js
 * @brief Adaptador universal de parámetros SysEx/binarios apoyado en parameterSpecCatalog, MidiTranslationEngine, Pro800 y DX7.
 */

import { getParameterSpec } from '../../../Contracts/parameterSpecCatalog.js';
import { MidiTranslationEngine } from '../../../Contracts/MidiTranslationEngine.ts';
import { getPro800ParametersForFormat } from '../Contracts/Pro800ParameterSchema.ts';
import { unpack7to8, unpack7to8Dm } from '../Contracts/SysEx/codec.ts';
import { decodeDx7VmemParameters } from './dx7VmemSchema.js';
import { unpackSysExBySpec } from './contractSysexUnpack.js';

const MODEL_TO_SPEC_ID = {
  'behringer-deepmind12': 'behringer_deepmind12',
  'behringer-deepmind12d': 'behringer_deepmind12',
  'abd-abyssmind-pro': 'behringer_deepmind12',
  'behringer-deepmind6': 'behringer_deepmind6',
  'access-virus-b': 'access_virus_bc',
  'access-virus-c': 'access_virus_bc',
  'korg-ms2000': 'korg_ms2000',
  'korg-microkorg': 'korg_ms2000',
  'roland-jv880': 'roland_jv880',
  'roland-cm32': 'roland_cm32l',
  'akai-s950': 'akai_s950',
  'akai-s3000': 'akai_s3k',
  'akai-z48': 'akai_z48',
  'emu-eos': 'emu_eos',
  'hartmann-neuron': 'hartmann_neuron',
  'casio-cz101': 'casio_cz101',
  'casio-cz1000': 'casio_cz101',
  'casio-cz5000': 'casio_cz101',
  'casio-cz1': 'casio_cz101',
  'abd-cz101': 'casio_cz101',
  'roland-d50': 'roland_d50',
  'roland-juno106': 'roland_juno106',
  'roland-hs60': 'roland_juno106',
};

const engineCache = new Map();
const PRO800_MODELS = new Set(['behringer-pro800']);
const DX7_MODELS = new Set(['yamaha-dx7', 'yamaha-dx7ii']);

const toU8 = (raw) => (!raw ? new Uint8Array(0) : raw instanceof Uint8Array ? raw : new Uint8Array(raw));

function stripSysexWrapper(bytes, headerLen = 1) {
  const f7 = bytes.indexOf(0xF7, headerLen);
  return bytes.subarray(headerLen, f7 > headerLen ? f7 : bytes.length);
}

/**
 * Extrae y desempaqueta el payload binario del patch según el spec/formato SysEx.
 * @param {Uint8Array|number[]} rawData
 * @param {string} specId
 * @returns {Uint8Array}
 */
export function extractUnpackedPayload(rawData, specId) {
  const bytes = toU8(rawData);
  if (!bytes.length || bytes[0] !== 0xF0) return bytes;

  if (specId === 'behringer_deepmind12' || specId === 'behringer_deepmind6') {
    if (bytes.length >= 280) return unpack7to8Dm(stripSysexWrapper(bytes, 9)).subarray(0, 242);
    return unpack7to8Dm(stripSysexWrapper(bytes, 1)).subarray(0, 242);
  }
  if (specId === 'access_virus_bc') {
    return bytes.length >= 267 ? bytes.subarray(9, 265) : stripSysexWrapper(bytes, 9);
  }
  if (specId === 'korg_ms2000') {
    const hdrLen = bytes[1] === 0x42 ? 6 : 1;
    return unpack7to8(stripSysexWrapper(bytes, hdrLen));
  }
  if (specId === 'casio_cz101' || specId === 'roland_d50' || specId === 'roland_juno106') {
    return unpackSysExBySpec(bytes, specId);
  }
  return stripSysexWrapper(bytes, 1);
}

function getEngine(spec) {
  if (!engineCache.has(spec.id)) engineCache.set(spec.id, new MidiTranslationEngine(spec));
  return engineCache.get(spec.id);
}

function readPackedRaw(payload, bp) {
  const off = Number(bp.byteOffset);
  if (!Number.isInteger(off) || off < 0 || off >= payload.length) return null;
  const size = Number(bp.byteSize) || 1;
  let val = payload[off];
  if (size >= 2 && off + 1 < payload.length) val |= payload[off + 1] << 8;
  const shift = Number(bp.bitShift) || 0;
  const mask = Number.isFinite(Number(bp.bitMask)) ? Number(bp.bitMask) : 0xFF;
  val = (val >> shift) & mask;
  if (bp.encoding === 'Bit') return val ? 1 : 0;
  if (bp.encoding === 'Signed2sComplement' && size === 1 && val > 127) return val - 256;
  return val;
}

function formatWireHint(param) {
  if (Number.isInteger(param.cc)) return `CC ${param.cc}`;
  if (Number.isInteger(param.nrpnMsb) && Number.isInteger(param.nrpnLsb)) return `NRPN ${param.nrpnMsb}:${param.nrpnLsb}`;
  return '';
}

function formatSpecDisplay(param, raw, domainVal, enc) {
  if (Array.isArray(param.choices) && raw >= 0 && raw < param.choices.length) return String(param.choices[raw]);
  if (param.type === 'boolean') return raw ? 'On' : 'Off';
  const sameRange = (param.domainMin === undefined || param.domainMin === param.min) && (param.domainMax === undefined || param.domainMax === param.max);
  if ((enc === 'Bipolar64' || enc === 'Offset64') && sameRange) {
    const bi = raw - 64;
    return bi > 0 ? `+${bi}${param.unit && param.unit !== 'normalized' ? ` ${param.unit}` : ''}` : `${bi}${param.unit && param.unit !== 'normalized' ? ` ${param.unit}` : ''}`;
  }
  const num = Number.isFinite(domainVal) ? domainVal : raw;
  const rounded = Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
  const unit = param.unit && param.unit !== 'normalized' && param.unit !== 'enum' ? ` ${param.unit}` : '';
  return `${rounded}${unit}`;
}

function decodeFromSpec(spec, bytes) {
  const payload = extractUnpackedPayload(bytes, spec.id);
  if (!payload.length) return [];
  const engine = getEngine(spec);
  const rows = [];
  for (const param of spec.parameters || []) {
    if (!param?.binaryPacking) continue;
    const raw = readPackedRaw(payload, param.binaryPacking);
    if (raw === null) continue;
    let domain = raw;
    try { domain = engine.wireToDomain(param.id, raw); } catch { /* fallback raw si falta LUT */ }
    rows.push({
      id: param.id,
      name: param.name || param.id,
      section: param.group || 'General',
      value: domain,
      displayValue: formatSpecDisplay(param, raw, domain, param.binaryPacking.encoding),
      wireHint: formatWireHint(param),
      editable: false,
    });
  }
  return rows;
}

function decodePro800(bytes) {
  const raw = toU8(bytes);
  if (!raw.length) return [];
  const payload = raw[0] === 0xF0 ? unpack7to8(stripSysexWrapper(raw, 7)) : raw;
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const rows = [];
  for (const p of getPro800ParametersForFormat(payload[4] || 111)) {
    if (p.offset + p.length > payload.length) continue;
    let val = payload[p.offset];
    if (p.kind === 'name') val = new TextDecoder().decode(payload.subarray(p.offset, p.offset + p.length)).replace(/[\0\x7F\x80].*$/s, '').trim();
    else if (p.kind === 'u16le') val = view.getUint16(p.offset, true);
    else if (p.kind === 'float32le') val = Number(view.getFloat32(p.offset, true).toFixed(4));
    else if (p.kind === 'bitmask') val = `0x${payload[p.offset].toString(16).toUpperCase().padStart(2, '0')}`;
    const opt = Array.isArray(p.options) ? p.options.find((o) => o.value === val)?.label : null;
    rows.push({
      id: p.id, name: p.name, section: p.kind === 'name' ? 'Global' : (p.id.startsWith('tuning-') ? 'Tuning' : 'Parameters'),
      value: val, displayValue: opt || String(val ?? ''),
      wireHint: Number.isInteger(p.ccMsb) ? `CC ${p.ccMsb}${Number.isInteger(p.ccLsb) ? `/${p.ccLsb}` : ''}` : '',
      editable: false,
    });
  }
  return rows;
}

function resolveSpec(modelId) {
  const norm = String(modelId || '').trim().toLowerCase();
  const mapped = MODEL_TO_SPEC_ID[norm] || norm;
  const spec = getParameterSpec(mapped);
  return spec && Array.isArray(spec.parameters) && spec.parameters.some((p) => p.binaryPacking) ? spec : null;
}

export function hasContractParameterSchema(modelId) {
  const norm = String(modelId || '').trim().toLowerCase();
  return Boolean(PRO800_MODELS.has(norm) || DX7_MODELS.has(norm) || resolveSpec(norm));
}

export function decodeContractParameters(modelId, bytes) {
  const norm = String(modelId || '').trim().toLowerCase();
  if (PRO800_MODELS.has(norm)) return decodePro800(bytes);
  if (DX7_MODELS.has(norm)) return decodeDx7VmemParameters(bytes);
  const spec = resolveSpec(norm);
  return spec ? decodeFromSpec(spec, bytes) : [];
}

export function getContractParameterSchema(modelId) {
  if (!hasContractParameterSchema(modelId)) return null;
  const decodeParameters = (bytes) => decodeContractParameters(modelId, bytes);
  return { id: modelId, getTable: decodeParameters, decodeParameters };
}

/**
 * Alias de decodeContractParameters mantenido para retrocompatibilidad
 * con nombres de función previos en contratos de banco/slot.
 */
export function decodeBankSlotParameters(modelId, bytes) {
  return decodeContractParameters(modelId, bytes);
}
