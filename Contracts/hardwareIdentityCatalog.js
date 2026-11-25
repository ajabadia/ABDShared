/**
 * @abdsynths/contracts — Browser-safe declarative hardware identity catalog.
 * Static JSON imports only: no node:fs, no hardcoded manufacturer IDs in logic.
 * Strict line limit: < 200 lines. 0 #hex colors.
 */
import abdMcx0x from './abd_mcx0x.json' with { type: 'json' };
import abdSm002 from './abd_sm002.json' with { type: 'json' };
import deepmind12 from './behringer_deepmind12.json' with { type: 'json' };
import deepmind12d from './behringer_deepmind12d.json' with { type: 'json' };
import deepmind6 from './behringer_deepmind6.json' with { type: 'json' };
import jt4000 from './behringer_jt4000.json' with { type: 'json' };
import provsMini from './behringer_provs_mini.json' with { type: 'json' };
import bossDr5 from './boss_dr5.json' with { type: 'json' };
import casioCz1 from './casio_cz1.json' with { type: 'json' };
import casioCz1000 from './casio_cz1000.json' with { type: 'json' };
import casioCz101 from './casio_cz101.json' with { type: 'json' };
import casioCz5000 from './casio_cz5000.json' with { type: 'json' };
import emuEmax2 from './emu_emax2.json' with { type: 'json' };
import microkorg from './korg_microkorg.json' with { type: 'json' };
import ms2000 from './korg_ms2000.json' with { type: 'json' };
import prophecy from './korg_prophecy.json' with { type: 'json' };
import airaBitrazer from './roland_aira_bitrazer.json' with { type: 'json' };
import airaDemora from './roland_aira_demora.json' with { type: 'json' };
import airaPatchSpec from './roland_aira_patch_spec.json' with { type: 'json' };
import airaScooper from './roland_aira_scooper.json' with { type: 'json' };
import airaTorcido from './roland_aira_torcido.json' with { type: 'json' };
import rolandD2 from './roland_d2.json' with { type: 'json' };
import rolandD50 from './roland_d50.json' with { type: 'json' };
import rolandHs60 from './roland_hs60.json' with { type: 'json' };
import juno106 from './roland_juno106.json' with { type: 'json' };
import juno6 from './roland_juno6.json' with { type: 'json' };
import juno60 from './roland_juno60.json' with { type: 'json' };
import mc303 from './roland_mc303.json' with { type: 'json' };
import mt32 from './roland_mt32.json' with { type: 'json' };
import sc55 from './roland_sc55.json' with { type: 'json' };
import tb303 from './roland_tb303.json' with { type: 'json' };
import dx7ii from './yamaha_dx7ii.json' with { type: 'json' };

const CONTRACTS = [
  abdMcx0x, abdSm002, deepmind12, deepmind12d, deepmind6, jt4000, provsMini,
  bossDr5, casioCz1, casioCz1000, casioCz101, casioCz5000, emuEmax2,
  microkorg, ms2000, prophecy, airaBitrazer, airaDemora, airaPatchSpec,
  airaScooper, airaTorcido, rolandD2, rolandD50, rolandHs60, juno106,
  juno6, juno60, mc303, mt32, sc55, tb303, dx7ii,
];

const clean = (v) => String(v ?? '').toLowerCase().replace(/0x/g, '').replace(/[^0-9a-f]/g, '');
export const hexBytes = (v) => {
  const s = clean(v);
  return s.length ? (s.match(/.{2}/g) ?? []).map((h) => parseInt(h, 16)) : [];
};
const same = (a, b) => a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
const startsWith = (a, b, at = 0) =>
  a.length > 0 && b.length >= at + a.length && a.every((v, i) => v === b[at + i]);

/** @type {Map<string, any>} */
const BY_ID = new Map();
/** @type {Map<string, string>} */
const ALIAS_TO_ID = new Map();
for (const c of CONTRACTS) {
  if (!c || !c.id) continue;
  const mi = c.midiIdentification ?? c.midiIdentity ?? {};
  const entry = {
    hardwareId: c.id,
    displayName: c.displayName || c.id,
    manufacturer: mi.manufacturer || c.manufacturer || '',
    model: mi.model || c.model || '',
    aliases: Array.isArray(c.aliases) ? c.aliases.map(String) : [],
    manufacturerIdHex: mi.manufacturerIdHex || '',
    familyIdHex: mi.familyIdHex || '',
    modelIdHex: mi.modelIdHex || '',
    sysexHeaderHex: mi.sysexHeaderHex || '',
    autoDetectSysEx: mi.autoDetectSysEx || mi.universalIdentityRequest || '',
    portNameMatches: Array.isArray(mi.portNameMatches) ? mi.portNameMatches : [],
    midiDefaultChannel: Number(c.bankManagement?.sysexProtocol?.midiDefaultChannel ?? 0),
    modelImage: c.modelImage || '',
    brandLogo: c.brandLogo || '',
    manufacturerBytes: hexBytes(mi.manufacturerIdHex),
    familyBytes: hexBytes(mi.familyIdHex),
    modelBytes: hexBytes(mi.modelIdHex),
    headerBytes: hexBytes(mi.sysexHeaderHex),
  };
  BY_ID.set(entry.hardwareId, entry);
  for (const alias of [entry.hardwareId, ...entry.aliases]) {
    const key = clean(alias).replace(/-/g, '_');
    if (key && !ALIAS_TO_ID.has(key)) ALIAS_TO_ID.set(key, entry.hardwareId);
  }
}

export function resolveHardwareId(idOrAlias) {
  const key = clean(idOrAlias).replace(/-/g, '_');
  return (key && ALIAS_TO_ID.get(key)) || null;
}

export function getHardwareIdentity(idOrAlias) {
  const id = resolveHardwareId(idOrAlias);
  return id ? BY_ID.get(id) : null;
}

export function listHardwareIdentityIds() {
  return [...BY_ID.keys()].sort();
}

export function hardwareAliasesFor(idOrAlias) {
  const entry = getHardwareIdentity(idOrAlias);
  return entry ? [entry.hardwareId, ...entry.aliases] : [];
}

/** Unique inquiry frames derived from contracts plus the universal identity request. */
export function buildIdentityQueries() {
  const frames = ['F0 7E 7F 06 01 F7'];
  for (const e of BY_ID.values()) if (e.autoDetectSysEx && !frames.includes(e.autoDetectSysEx)) frames.push(e.autoDetectSysEx);
  return frames;
}

/**
 * Resolves a standard Identity Reply (F0 7E <dev> 06 02 ... F7) against contract
 * manufacturer/family/model/header signatures. Returns null on unknown or malformed data.
 */
export function matchHardwareIdentityReply(input, preferredIds = []) {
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
  let best = null;
  const rank = (id) => { const i = preferredIds.indexOf(id); return i < 0 ? preferredIds.length : i; };
  for (const e of BY_ID.values()) {
    if (!same(e.manufacturerBytes, mfg)) continue;
    const header = startsWith(e.headerBytes, msg, offset);
    const modelHit = startsWith(e.modelBytes, msg, offset + mfg.length + 2)
      || startsWith(e.modelBytes, msg, offset + mfg.length)
      || same(e.modelBytes, model) || same(e.modelBytes, fam);
    const familyHit = startsWith(e.familyBytes, msg, offset + mfg.length);
    if (!header && !modelHit && !familyHit) continue;
    const score = (header ? 8 : 0) + (modelHit ? 4 : 0) + (familyHit ? 2 : 0);
    if (!best || score > best.score || (score === best.score && rank(e.hardwareId) < rank(best.entry.hardwareId)))
      best = { entry: e, score };
  }
  if (!best) {
    // Legacy gear reports a family byte that older contracts do not encode.
    // A caller-supplied MidiLearn profile id resolves that ambiguity declaratively.
    for (const id of preferredIds) {
      const candidate = getHardwareIdentity(id);
      if (candidate && same(candidate.manufacturerBytes, mfg)) {
        best = { entry: candidate, score: 1 };
        break;
      }
    }
  }
  if (!best) return null;
  const e = best.entry;
  return {
    hardwareId: e.hardwareId, displayName: e.displayName, manufacturer: e.manufacturer,
    model: e.model, deviceId, midiChannel: e.midiDefaultChannel,
    isSysExVerified: true, confidence: best.score,
  };
}
