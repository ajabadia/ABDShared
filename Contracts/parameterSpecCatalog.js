/**
 * @abdsynths/contracts — Browser-safe CDD v2.0 Parameter Spec Catalog.
 * Imports all 33 *_parameter_spec.json contracts statically (zero node:fs).
 * Strict line limit: < 160 lines. 0 #hex colors.
 */

import akaiS5000 from './akai_s5000_parameter_spec.json' with { type: 'json' };
import akaiS950 from './akai_s950_parameter_spec.json' with { type: 'json' };
import akaiS3K from './akai_s3k_parameter_spec.json' with { type: 'json' };
import akaiZ48 from './akai_z48_parameter_spec.json' with { type: 'json' };
import abdmcs48 from './abdmcs48_parameter_spec.json' with { type: 'json' };
import abdmcx0x from './abdmcx0x_parameter_spec.json' with { type: 'json' };
import neuronik from './neuronik_parameter_spec.json' with { type: 'json' };
import deepmind12 from './behringer_deepmind12_parameter_spec.json' with { type: 'json' };
import pro800 from './behringer_pro800_parameter_spec.json' with { type: 'json' };
import deepmind6 from './behringer_deepmind6_parameter_spec.json' with { type: 'json' };
import cz101 from './casio_cz101_parameter_spec.json' with { type: 'json' };
import emax2 from './emu_emax2_parameter_spec.json' with { type: 'json' };
import emulator1 from './emu_emulator1_parameter_spec.json' with { type: 'json' };
import eos from './emu_eos_parameter_spec.json' with { type: 'json' };
import neuron from './hartmann_neuron_parameter_spec.json' with { type: 'json' };
import ms2000 from './korg_ms2000_parameter_spec.json' with { type: 'json' };
import d110 from './roland_d110_parameter_spec.json' with { type: 'json' };
import d50 from './roland_d50_parameter_spec.json' with { type: 'json' };
import juno106 from './roland_juno106_parameter_spec.json' with { type: 'json' };
import jv880 from './roland_jv880_parameter_spec.json' with { type: 'json' };
import rolandS760 from './roland_s760_parameter_spec.json' with { type: 'json' };
import rolandMt32 from './roland_mt32_parameter_spec.json' with { type: 'json' };
import tb303 from './roland_tb303_parameter_spec.json' with { type: 'json' };
import moogMinimoog from './moog_minimoog_parameter_spec.json' with { type: 'json' };
import rolandTr808 from './roland_tr808_parameter_spec.json' with { type: 'json' };
import rolandTr909 from './roland_tr909_parameter_spec.json' with { type: 'json' };
import rolandTrDigital from './roland_tr_digital_parameter_spec.json' with { type: 'json' };
import samplerVoice from './sampler_voice_parameter_spec.json' with { type: 'json' };
import accessVirusBc from './access_virus_bc_parameter_spec.json' with { type: 'json' };
import rolandMc303 from './roland_mc303_parameter_spec.json' with { type: 'json' };
import rolandU220 from './roland_u220_parameter_spec.json' with { type: 'json' };
import rolandD70 from './roland_d70_parameter_spec.json' with { type: 'json' };
import rolandSystem1m from './roland_system1m_parameter_spec.json' with { type: 'json' };

const ALL_SPECS = [
  akaiS5000, akaiS950, akaiS3K, akaiZ48, abdmcs48, abdmcx0x, neuronik, deepmind12, deepmind6, pro800,
  cz101, emax2, emulator1, eos, neuron, ms2000, d110, d50, juno106, jv880, tb303, samplerVoice,
  moogMinimoog, rolandTr808, rolandTr909, rolandTrDigital, accessVirusBc, rolandMc303, rolandU220, rolandD70, rolandS760, rolandMt32, rolandSystem1m,
];

/** @type {Record<string, any>} */
const SPECS_BY_ID = Object.fromEntries(ALL_SPECS.map((s) => [s.id, s]));

const ENGINE_ALIASES = {
  akai_s56_synth: 'akai_s5000', akai_s5000: 'akai_s5000', akai_s6000: 'akai_s5000',
  akai_s950_synth: 'akai_s950', akai_s950: 'akai_s950', akai_s900: 'akai_s950',
  akai_s3k_synth: 'akai_s3k', akai_s3k: 'akai_s3k', akai_s2000: 'akai_s3k', akai_s2800: 'akai_s3k', akai_s3000: 'akai_s3k', akai_s3000xl: 'akai_s3k', akai_s3200: 'akai_s3k', akai_s3200xl: 'akai_s3k',
  akai_z48_synth: 'akai_z48', akai_z48: 'akai_z48', akai_z4: 'akai_z48', akai_z8: 'akai_z48', akai_mpc4000: 'akai_z48',
  neuronik_synth: 'neuronik', neuronik: 'neuronik', abdneural: 'neuronik', abd_neural: 'neuronik', neural_synth: 'neuronik',
  structured_rompler: 'abdmcx0x', rompler: 'abdmcx0x', mcx0x: 'abdmcx0x', abd_mcx0x: 'abdmcx0x',
  mcs48_synth: 'abdmcs48', mcs48: 'abdmcs48', abd_mcs48: 'abdmcs48',
  d70_synth: 'roland_d70', d70: 'roland_d70', roland_d70: 'roland_d70', abdrd70: 'roland_d70',
  la50_synth: 'roland_d50', la50: 'roland_d50', d50: 'roland_d50', abdrd50: 'roland_d50', abd_rd50: 'roland_d50',
  cm32_synth: 'roland_mt32', mt32_synth: 'roland_mt32', mt32: 'roland_mt32', abdrmt32: 'roland_mt32', cm32l: 'roland_mt32', roland_cm32l: 'roland_mt32', d110_synth: 'roland_d110', d110: 'roland_d110', abdrd110: 'roland_d110',
  jv880_synth: 'roland_jv880', jv880: 'roland_jv880', abdrjv880: 'roland_jv880', roland_s7xx_synth: 'roland_s760', s760_synth: 'roland_s760', abdrs760: 'roland_s760', roland_s760: 'roland_s760', roland_s7xx: 'roland_s760',
  u220_synth: 'roland_u220', u220: 'roland_u220', u110: 'roland_u220', cm32p: 'roland_u220', abdru220: 'roland_u220',
  tb303_synth: 'roland_tb303', tb303: 'roland_tb303',
  emax_synth: 'emu_emax2', emax2: 'emu_emax2',
  emulator1_synth: 'emu_emulator1', emu_emulator1: 'emu_emulator1', emulator_i: 'emu_emulator1', emu_e1: 'emu_emulator1',
  eos_synth: 'emu_eos', eos: 'emu_eos', emu_e4: 'emu_eos', emu_e5: 'emu_eos', eos_e4: 'emu_eos', eos_e5: 'emu_eos',
  abyssmind_synth: 'behringer_deepmind12', deepmind12: 'behringer_deepmind12', deepmind6: 'behringer_deepmind6',
  axionik: 'hartmann_neuron', axionik_vs: 'hartmann_neuron', neuron: 'hartmann_neuron',
  ms2000: 'korg_ms2000', cz101: 'casio_cz101', juno106: 'roland_juno106', sampler: 'sampler_voice',
  minimoog_synth: 'moog_minimoog', minimoog: 'moog_minimoog',
  tr808_synth: 'roland_tr808', tr808: 'roland_tr808',
  tr909_synth: 'roland_tr909', tr909: 'roland_tr909',
  tr_digital_synth: 'roland_tr_digital', tr_digital: 'roland_tr_digital',
  mikrovius_synth: 'access_virus_bc', mikrovius: 'access_virus_bc', virus_b: 'access_virus_bc', virus_c: 'access_virus_bc', access_virus_b: 'access_virus_bc', access_virus_c: 'access_virus_bc',
  mc303_synth: 'roland_mc303', mc303: 'roland_mc303', roland_mc303: 'roland_mc303', abdrmc303: 'roland_mc303',
  pro800_synth: 'behringer_pro800', pro800: 'behringer_pro800', pro008: 'behringer_pro800', abdpro008: 'behringer_pro800',
  system1m: 'roland_system1m', system1m_synth: 'roland_system1m', sys1m_synth: 'roland_system1m', abdrsys1m: 'roland_system1m', roland_system1m: 'roland_system1m',
};

export function resolveCanonicalSpecId(engineIdOrAlias) {
  const key = String(engineIdOrAlias ?? '').trim().toLowerCase();
  if (!key) return null;
  if (SPECS_BY_ID[key]) return key;
  const normalized = key.replace(/-/g, '_');
  if (SPECS_BY_ID[normalized]) return normalized;
  return ENGINE_ALIASES[key] ?? ENGINE_ALIASES[normalized] ?? null;
}

export function getParameterSpec(engineIdOrAlias) {
  const canonical = resolveCanonicalSpecId(engineIdOrAlias);
  return canonical ? SPECS_BY_ID[canonical] : null;
}

export function listParameterSpecIds() {
  return Object.keys(SPECS_BY_ID).sort();
}

export function findParameterById(spec, paramId) {
  if (!spec || !Array.isArray(spec.parameters) || !paramId) return null;
  return spec.parameters.find((p) => p.id === paramId) ?? null;
}

export function listAutomatableParameters(spec) {
  if (!spec || !Array.isArray(spec.parameters)) return [];
  return spec.parameters.filter((p) => p && p.automatable !== false);
}

export function getGroupedParameters(spec, onlyAutomatable = true) {
  if (!spec || !Array.isArray(spec.parameters)) return [];
  const source = onlyAutomatable ? listAutomatableParameters(spec) : spec.parameters;
  const order = [];
  const buckets = new Map();
  for (const param of source) {
    const grp = String(param.group || 'General').trim() || 'General';
    if (!buckets.has(grp)) {
      buckets.set(grp, []);
      order.push(grp);
    }
    buckets.get(grp).push(param);
  }
  return order.map((group) => ({ group, params: buckets.get(group) }));
}

export function getParameterShortLabel(param) {
  const raw = String(param?.shortName || param?.name || param?.id || '').trim();
  return raw.slice(0, 12).toUpperCase();
}

export function getParameterAutomationInterp(param) {
  if (param?.automationInterp === 'linear' || param?.automationInterp === 'step') {
    return param.automationInterp;
  }
  const t = param?.type;
  return (t === 'choice' || t === 'boolean' || t === 'discrete') ? 'step' : 'linear';
}
