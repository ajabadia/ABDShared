/**
 * ABDShared — Components/SynthEngines/Common/unifiedEngineCapabilities.js
 * Per-engine drawer capability flags. Strictly < 200 lines.
 */

import { MC303_DRAWER_CAPABILITIES } from '../Mc303/mc303UnifiedBindings.js';
import { TR_DRUM_DRAWER_CAPABILITIES } from './trDrumsUnifiedBindings.js';
import { EMULATOR1_DRAWER_CAPABILITIES } from '../Emulator1/emulator1UnifiedBindings.js';
import { PRO008_DRAWER_CAPABILITIES } from '../Pro008/pro008UnifiedBindings.js';
import { SYS1M_DRAWER_CAPABILITIES } from '../Sys1m/sys1mUnifiedBindings.js';

const FULL_DRAWER_CAPS = Object.freeze({
  cutoffOffset: true, resonanceOffset: true, envAttackOffset: true, envDecayOffset: true,
  envReleaseOffset: true, vibratoOffset: true, pitchCoarse: true, pitchFine: true,
  portaMode: true, eq: true, drive: true, sends: true, insertFx: true, pan: true, level: true,
});

export const ENGINE_DRAWER_CAPABILITIES = Object.freeze({
  ...TR_DRUM_DRAWER_CAPABILITIES,
  structured_rompler: FULL_DRAWER_CAPS, jv880_synth: FULL_DRAWER_CAPS,
  d70_synth: FULL_DRAWER_CAPS, u220_synth: FULL_DRAWER_CAPS,
  la50_synth: FULL_DRAWER_CAPS, d110_synth: FULL_DRAWER_CAPS, cm32_synth: FULL_DRAWER_CAPS,
  roland_s7xx_synth: FULL_DRAWER_CAPS, ms2000_synth: FULL_DRAWER_CAPS,
  mikrovius_synth: FULL_DRAWER_CAPS, mc303_synth: MC303_DRAWER_CAPABILITIES,
  emax_synth: { ...FULL_DRAWER_CAPS, pitchCoarse: false, portaMode: false, drive: false },
  emulator1_synth: EMULATOR1_DRAWER_CAPABILITIES,
  pro800_synth: PRO008_DRAWER_CAPABILITIES,
  sys1m_synth: SYS1M_DRAWER_CAPABILITIES,
  eos_synth: { ...FULL_DRAWER_CAPS, pitchCoarse: false, pitchFine: false, portaMode: false, drive: false },
  tb303_synth: { ...FULL_DRAWER_CAPS, envAttackOffset: false, envReleaseOffset: false },
  abyssmind_synth: { ...FULL_DRAWER_CAPS, pitchCoarse: false },
  juno601_synth: { ...FULL_DRAWER_CAPS, pitchCoarse: false },
  mcs48_synth: { ...FULL_DRAWER_CAPS, cutoffOffset: false, resonanceOffset: false, envDecayOffset: false,
    vibratoOffset: false, pitchCoarse: false },
  external_midi: { ...FULL_DRAWER_CAPS, pitchCoarse: false, pitchFine: false, portaMode: false,
    eq: false, drive: false, sends: false, insertFx: false, pan: false },
});

export function getEngineDrawerCapabilities(engineTypeId, isExternalRoute = false) {
  const base = ENGINE_DRAWER_CAPABILITIES[engineTypeId] || FULL_DRAWER_CAPS;
  if (!isExternalRoute) return base;
  return { ...base, eq: false, drive: false, sends: false, insertFx: false, pan: false };
}
