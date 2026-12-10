/**
 * @abdsynths/contracts — Pure contract identity matcher (0 JSON imports).
 * Supports both Contracts/*.json and ModelContract objects so individual synths
 * only bundle and scan the contracts they actually emulate.
 */

const clean = (v) => String(v ?? '').toLowerCase().replace(/0x/g, '').replace(/[^0-9a-f]/g, '');
const cleanId = (v) => String(v ?? '').trim().toLowerCase().replace(/[-_]+/g, '_').replace(/[^a-z0-9_]+/g, '_');

export const hexBytes = (v) => {
  if (Array.isArray(v)) return v.map((b) => Number(b) & 0xff);
  const s = clean(v);
  return s.length ? (s.match(/.{2}/g) ?? []).map((h) => parseInt(h, 16)) : [];
};

const same = (a, b) => a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
const startsWith = (a, b, at = 0) =>
  a.length > 0 && b.length >= at + a.length && a.every((v, i) => v === b[at + i]);

export function normalizeIdentityEntry(c) {
  if (!c || typeof c !== 'object') return null;
  const hardwareId = c.id || c.modelId;
  if (!hardwareId) return null;
  const mi = c.midiIdentification ?? c.midiIdentity ?? {};
  const mfgBytes = hexBytes(mi.manufacturerIdHex ?? c.sysexManufacturerId);
  const tsModelBytes = Array.isArray(c.sysexModelId?.values) && c.sysexModelId.values.length
    ? [c.sysexModelId.values[0], ...(c.sysexModelId.multiByte || [])].map((b) => Number(b) & 0xff)
    : [];
  const modBytes = mi.modelIdHex ? hexBytes(mi.modelIdHex) : tsModelBytes;
  const hdrBytes = mi.sysexHeaderHex
    ? hexBytes(mi.sysexHeaderHex)
    : (mfgBytes.length && tsModelBytes.length ? [...mfgBytes, ...tsModelBytes] : []);
  const portNames = Array.isArray(mi.portNameMatches) ? [...mi.portNameMatches] : [];
  if (c.midiDetection?.displayName && !portNames.includes(c.midiDetection.displayName)) {
    portNames.push(c.midiDetection.displayName);
  }
  return {
    hardwareId,
    displayName: c.displayName || hardwareId,
    manufacturer: mi.manufacturer || c.manufacturer || '',
    model: mi.model || c.model || c.displayName || hardwareId,
    aliases: Array.from(new Set([...(Array.isArray(c.aliases) ? c.aliases : []), ...(Array.isArray(c.compatibleModels) ? c.compatibleModels : [])].map(String))),
    manufacturerIdHex: mi.manufacturerIdHex || '',
    familyIdHex: mi.familyIdHex || '',
    modelIdHex: mi.modelIdHex || '',
    sysexHeaderHex: mi.sysexHeaderHex || '',
    autoDetectSysEx: mi.autoDetectSysEx || mi.universalIdentityRequest || '',
    portNameMatches: portNames,
    portPattern: c.midiDetection?.portPattern instanceof RegExp ? c.midiDetection.portPattern : null,
    midiDefaultChannel: Number(c.bankManagement?.sysexProtocol?.midiDefaultChannel ?? c.midi?.defaultChannel ?? 0),
    modelImage: c.modelImage || (c.thumbnail ? `models/${c.thumbnail}` : ''),
    brandLogo: c.brandLogo || (c.icon ? `brands/${c.icon}` : ''),
    manufacturerBytes: mfgBytes,
    familyBytes: hexBytes(mi.familyIdHex),
    modelBytes: modBytes,
    headerBytes: hdrBytes,
  };
}

export function createHardwareIdentityMatcher(contracts = []) {
  const byId = new Map();
  const aliasToId = new Map();
  for (const raw of contracts) {
    const entry = normalizeIdentityEntry(raw);
    if (!entry) continue;
    byId.set(entry.hardwareId, entry);
    for (const alias of [entry.hardwareId, ...entry.aliases]) {
      const key = cleanId(alias);
      if (key && !aliasToId.has(key)) aliasToId.set(key, entry.hardwareId);
    }
  }
  const resolveId = (idOrAlias) => {
    const raw = String(idOrAlias ?? '');
    if (byId.has(raw)) return raw;
    const key = cleanId(raw);
    return (key && aliasToId.get(key)) || null;
  };
  const getEntry = (idOrAlias) => { const id = resolveId(idOrAlias); return id ? byId.get(id) : null; };
  const listIds = () => [...byId.keys()].sort();
  const aliasesFor = (idOrAlias) => { const e = getEntry(idOrAlias); return e ? [e.hardwareId, ...e.aliases] : []; };
  const buildQueries = () => {
    const frames = ['F0 7E 7F 06 01 F7'];
    for (const e of byId.values()) if (e.autoDetectSysEx && !frames.includes(e.autoDetectSysEx)) frames.push(e.autoDetectSysEx);
    return frames;
  };
  const matchPortName = (name, preferredIds = []) => {
    const rawName = String(name ?? '');
    const key = rawName.toLowerCase();
    if (!key) return null;
    const orderedIds = [...new Set([...preferredIds.map(resolveId).filter(Boolean), ...listIds()])];
    for (const id of orderedIds) {
      const e = byId.get(id);
      if (!e) continue;
      if (e.portPattern?.test(rawName)) return e.hardwareId;
      if (e.portNameMatches.some((hint) => key.includes(String(hint).toLowerCase()))) return e.hardwareId;
    }
    return null;
  };
  const matchReply = (input, preferredIds = []) => {
    const raw = Array.from(input ?? [], Number);
    const from = raw[0] === 0xf0 ? 1 : 0;
    const to = raw[raw.length - 1] === 0xf7 ? raw.length - 1 : raw.length;
    const msg = raw.slice(from, to);
    if (msg.length < 6 || msg[0] !== 0x7e || msg[2] !== 0x06 || msg[3] !== 0x02) return null;
    const deviceId = msg[1];
    const offset = 4;
    const mfg = msg[offset] === 0x00 ? msg.slice(offset, offset + 3) : msg.slice(offset, offset + 1);
    const fam = msg.slice(offset + mfg.length, offset + mfg.length + 2);
    const model = msg.slice(offset + mfg.length + 2, offset + mfg.length + 4);
    const resolvedPref = preferredIds.map(resolveId);
    const rank = (id) => { const i = resolvedPref.indexOf(id); return i < 0 ? resolvedPref.length : i; };
    let best = null;
    for (const e of byId.values()) {
      if (!same(e.manufacturerBytes, mfg)) continue;
      const header = startsWith(e.headerBytes, msg, offset);
      const modelHit = startsWith(e.modelBytes, msg, offset + mfg.length + 2)
        || startsWith(e.modelBytes, msg, offset + mfg.length)
        || same(e.modelBytes, model) || same(e.modelBytes, fam);
      const familyHit = startsWith(e.familyBytes, msg, offset + mfg.length);
      if (!header && !modelHit && !familyHit) continue;
      const score = (header ? 8 : 0) + (modelHit ? 4 : 0) + (familyHit ? 2 : 0);
      if (!best || score > best.score || (score === best.score && rank(e.hardwareId) < rank(best.entry.hardwareId))) {
        best = { entry: e, score };
      }
    }
    if (!best) {
      for (const id of resolvedPref) {
        const candidate = id ? byId.get(id) : null;
        if (candidate && same(candidate.manufacturerBytes, mfg)) { best = { entry: candidate, score: 1 }; break; }
      }
    }
    if (!best) return null;
    const e = best.entry;
    return { hardwareId: e.hardwareId, displayName: e.displayName, manufacturer: e.manufacturer, model: e.model, deviceId, midiChannel: e.midiDefaultChannel, isSysExVerified: true, confidence: best.score };
  };
  return { resolveId, getEntry, listIds, aliasesFor, buildQueries, matchReply, matchPortName };
}
