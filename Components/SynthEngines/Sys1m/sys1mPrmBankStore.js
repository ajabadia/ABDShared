/**
 * ABDShared — Components/SynthEngines/Sys1m/sys1mPrmBankStore.js
 * Clean-room .PRM codec & browser bridge wrapper for sys1m_synth in ABDMCX0X.
 * Strictly < 150 lines.
 */

import { SYS1M_FACTORY_PRESETS, SYS1M_PARAM_LOOKUP, SYS1M_PARAM_SPECS, sys1mDomainToNorm, sys1mNormToDomain } from './sys1mParamSpecs.js';
import { getEngineMetadata } from '../enginePanelRegistry.js';
import { normalizeHartmannCategory } from '../Common/engineUserPresetsStore.js';

const PRM_MAP = [
  ['LFO_WAVE', 'lfo_wave', 2], ['LFO_FADE', 'lfo_fade_time', 0], ['LFO_RATE', 'lfo_rate', 0],
  ['LFO_PITCH', 'lfo_pitch_depth', 1], ['LFO_FLT', 'lfo_filter_depth', 1], ['LFO_AMP', 'lfo_amp_depth', 1],
  ['LFO_TRIG', 'lfo_key_trig', 3],
  ['OSC1_WAVE', 'osc1_wave', 2], ['OSC1_COLOR', 'osc1_color', 0], ['OSC1_MOD', 'osc1_color_mod', 2],
  ['OSC1_RANGE', 'osc1_range', 2], ['OSC1_CRS_MOD', 'osc1_cross_mod', 0], ['OSC1_EX', 'osc1_variant', 3],
  ['OSC2_WAVE', 'osc2_wave', 2], ['OSC2_COLOR', 'osc2_color', 0], ['OSC2_MOD', 'osc2_color_mod', 2],
  ['OSC2_RANGE', 'osc2_range', 2], ['OSC2_TUNE', 'osc2_fine', 1], ['OSC2_COARSE', 'osc2_coarse', 2],
  ['OSC2_RING', 'osc2_ring', 3], ['OSC2_SYNC', 'osc2_sync', 3], ['OSC2_EX', 'osc2_variant', 3],
  ['MIX_OSC1', 'mix_osc1', 0], ['MIX_OSC2', 'mix_osc2', 0], ['MIX_SUB_OSC', 'mix_sub', 0],
  ['MIX_NOISE', 'mix_noise', 0], ['MIX_OSC_TYPE', 'sub_type', 3], ['MIX_NOISE_TYPE', 'noise_type', 3],
  ['PIT_ENV', 'pitch_env_depth', 1], ['PIT_ATK', 'pitch_env_attack', 0], ['PIT_DCY', 'pitch_env_decay', 0],
  ['FLT_LPF', 'lpf_cutoff', 0], ['FLT_TYPE', 'lpf_type', 3], ['FLT_RESO', 'lpf_res', 0],
  ['FLT_HPF', 'hpf_cutoff', 0], ['FLT_ENV', 'filter_env_depth', 1], ['FLT_ATK', 'filter_attack', 0],
  ['FLT_DCY', 'filter_decay', 0], ['FLT_SUS', 'filter_sustain', 0], ['FLT_REL', 'filter_release', 0],
  ['FLT_KEY', 'filter_key_follow', 1],
  ['AMP_ATK', 'amp_attack', 0], ['AMP_DCY', 'amp_decay', 0], ['AMP_SUS', 'amp_sustain', 0],
  ['AMP_REL', 'amp_release', 0], ['AMP_TONE', 'amp_tone', 1], ['CRUSHER', 'amp_crusher', 0],
  ['REVERB', 'reverb_level', 0], ['DELAY', 'delay_level', 0], ['DELAY_TM', 'delay_time', 0],
  ['PORTAMENTO', 'portamento', 0], ['LEGATO', 'legato', 3], ['MONO', 'voice_mode', 2],
  ['BEND_RANGE', 'bend_range', 2], ['MOD_ASGN', 'mod_assign', 2], ['TEMPO_SYNC', 'tempo_sync', 3],
];
const PRM_BY_KEY = new Map(PRM_MAP.map(([k, id, kind]) => [k, { id, kind }]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function parseSys1mPrm(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, patchName: '', params: null };
  const params = Object.fromEntries(SYS1M_PARAM_SPECS.map((p) => [p.id, p.default]));
  let patchName = '';
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    const lp = line.indexOf('('), rp = line.lastIndexOf(')');
    if (lp <= 0 || rp <= lp) continue;
    const key = line.slice(0, lp).trim(), valStr = line.slice(lp + 1, rp).trim();
    if (key === 'PATCH_NAME') { patchName = valStr.slice(0, 31); continue; }
    const v = Number.parseInt(valStr, 10);
    if (!Number.isFinite(v)) continue;
    if (key === 'CTRL_OCT') { params.transpose_st = clamp((params.transpose_st ?? 0) + clamp(v, -4, 4) * 12, -24, 24); count += 1; continue; }
    const entry = PRM_BY_KEY.get(key), meta = entry ? SYS1M_PARAM_LOOKUP.get(entry.id) : null;
    if (!entry || !meta) continue;
    if (entry.kind === 0) params[entry.id] = sys1mNormToDomain(entry.id, clamp(v / 255, 0, 1));
    else if (entry.kind === 1) params[entry.id] = sys1mNormToDomain(entry.id, v === 128 ? 0.5 : v < 128 ? (0.5 * v) / 128 : 0.5 + (0.5 * (v - 128)) / 127);
    else if (entry.kind === 2) params[entry.id] = clamp(v, meta.min, meta.max);
    else params[entry.id] = v !== 0 ? 1 : 0;
    count += 1;
  }
  return { ok: count >= 10, patchName, params: count >= 10 ? params : null };
}

export function serializeSys1mPrm(params = {}, patchName = 'SYS1M Patch') {
  const lines = PRM_MAP.map(([key, id, kind]) => {
    const meta = SYS1M_PARAM_LOOKUP.get(id);
    const val = Number.isFinite(Number(params[id])) ? Number(params[id]) : (meta?.default ?? 0);
    if (kind === 0) return `${key}(${Math.round(clamp(sys1mDomainToNorm(id, val), 0, 1) * 255)})`;
    if (kind === 1) {
      const t = clamp(sys1mDomainToNorm(id, val), 0, 1);
      return `${key}(${t <= 0.5 ? Math.round((t / 0.5) * 128) : Math.round(128 + ((t - 0.5) / 0.5) * 127)})`;
    }
    if (kind === 2) return `${key}(${Math.round(clamp(val, meta.min, meta.max))})`;
    return `${key}(${val >= 0.5 ? 1 : 0})`;
  });
  lines.push(`CTRL_OCT(${Math.round(clamp((Number(params.transpose_st) || 0) / 12, -2, 2))})`);
  lines.push(`PATCH_NAME(${String(patchName || 'SYS1M Patch').slice(0, 31)})`);
  return `${lines.join('\n')}\n`;
}

export function createSys1mBrowserBridge(baseBridge) {
  if (!baseBridge || typeof baseBridge.getBrowserItems === 'function') return baseBridge;
  const coverUrl = getEngineMetadata('sys1m_synth')?.defaultImage || '/assets/models/roland-system1m.webp';
  return {
    ...baseBridge,
    getDescriptor: () => ({
      ...(baseBridge.getDescriptor?.() || { typeId: 'sys1m_synth', displayName: 'Roland SYSTEM-1m' }),
      libraryMode: 'abdbank', supportsBankArchives: true, bankFormats: ['.abdbank', '.prm', '.json'],
    }),
    getBrowserItems: async () => {
      const list = baseBridge.listFactoryPresets?.() || SYS1M_FACTORY_PRESETS;
      return list.map((name, index) => ({
        id: `factory:sys1m_synth:${index}`, sourceId: 'factory', sourceLabel: 'Factory',
        name, author: 'ABDSynths Clean-Room', categoryId: normalizeHartmannCategory(name, false),
        playMode: 'chromatic', coverUrl, factoryIndex: index,
      }));
    },
    loadBrowserItem: async (item) => {
      if (Number.isInteger(item?.factoryIndex)) return Boolean(baseBridge.loadFactoryPreset?.(item.factoryIndex));
      if (item?.params && baseBridge.setEngineStateJson) {
        baseBridge.setEngineStateJson(JSON.stringify({ schemaVersion: 2, typeId: 'sys1m_synth', presetName: item.name, params: item.params }));
        return true;
      }
      return false;
    },
  };
}
