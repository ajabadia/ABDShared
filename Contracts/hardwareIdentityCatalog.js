/**
 * @abdsynths/contracts — Full multi-model hardware identity catalog (for ABDBankManager standalone / ABDAudioLab).
 * Individual synths should inject their own contracts via hardwareIdentityMatcher.js instead of importing all 39 JSONs.
 */
import abdMcx0x from './abd_mcx0x.json' with { type: 'json' };
import abdMcs48 from './abd_mcs48.json' with { type: 'json' };
import abdSm002 from './abd_sm002.json' with { type: 'json' };
import neuronik from './neuronik.json' with { type: 'json' };
import hartmannNeuron from './hartmann_neuron.json' with { type: 'json' };
import accessVirusBc from './access_virus_bc.json' with { type: 'json' };
import deepmind12 from './behringer_deepmind12.json' with { type: 'json' };
import pro800 from './behringer_pro800.json' with { type: 'json' };
import deepmind12d from './behringer_deepmind12d.json' with { type: 'json' };
import deepmind6 from './behringer_deepmind6.json' with { type: 'json' };
import jt4000 from './behringer_jt4000.json' with { type: 'json' };
import modular140 from './behringer_modular_140.json' with { type: 'json' };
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
import moogMinimoog from './moog_minimoog.json' with { type: 'json' };
import airaBitrazer from './roland_aira_bitrazer.json' with { type: 'json' };
import airaDemora from './roland_aira_demora.json' with { type: 'json' };
import airaPatchSpec from './roland_aira_patch_spec.json' with { type: 'json' };
import airaScooper from './roland_aira_scooper.json' with { type: 'json' };
import airaTorcido from './roland_aira_torcido.json' with { type: 'json' };
import rolandD2 from './roland_d2.json' with { type: 'json' };
import rolandD50 from './roland_d50.json' with { type: 'json' };
import rolandD70 from './roland_d70.json' with { type: 'json' };
import rolandD110 from './roland_d110.json' with { type: 'json' };
import rolandHs60 from './roland_hs60.json' with { type: 'json' };
import juno106 from './roland_juno106.json' with { type: 'json' };
import juno6 from './roland_juno6.json' with { type: 'json' };
import juno60 from './roland_juno60.json' with { type: 'json' };
import rolandJv880 from './roland_jv880.json' with { type: 'json' };
import rolandS760 from './roland_s760.json' with { type: 'json' };
import rolandSystem1m from './roland_system1m.json' with { type: 'json' };
import mc303 from './roland_mc303.json' with { type: 'json' };
import mt32 from './roland_mt32.json' with { type: 'json' };
import sc55 from './roland_sc55.json' with { type: 'json' };
import tb303 from './roland_tb303.json' with { type: 'json' };
import tr808 from './roland_tr808.json' with { type: 'json' };
import tr909 from './roland_tr909.json' with { type: 'json' };
import trDigital from './roland_tr_digital.json' with { type: 'json' };
import rolandU220 from './roland_u220.json' with { type: 'json' };
import dx7ii from './yamaha_dx7ii.json' with { type: 'json' };
import { createHardwareIdentityMatcher, hexBytes } from './hardwareIdentityMatcher.js';

const CONTRACTS = [
  abdMcx0x, abdMcs48, abdSm002, neuronik, hartmannNeuron, accessVirusBc, deepmind12, deepmind12d, deepmind6, pro800, jt4000, modular140, provsMini,
  bossDr5, casioCz1, casioCz1000, casioCz101, casioCz5000, emuEmax2,
  microkorg, ms2000, prophecy, moogMinimoog, airaBitrazer, airaDemora, airaPatchSpec,
  airaScooper, airaTorcido, rolandD2, rolandD50, rolandD70, rolandD110, rolandHs60, juno106,
  juno6, juno60, mc303, rolandJv880, rolandS760, rolandSystem1m, mt32, sc55, tb303, tr808, tr909, trDigital, rolandU220, dx7ii,
];

const MATCHER = createHardwareIdentityMatcher(CONTRACTS);

export { hexBytes };
export const getFullIdentityMatcher = () => MATCHER;
export const resolveHardwareId = (idOrAlias) => MATCHER.resolveId(idOrAlias);
export const getHardwareIdentity = (idOrAlias) => MATCHER.getEntry(idOrAlias);
export const listHardwareIdentityIds = () => MATCHER.listIds();
export const hardwareAliasesFor = (idOrAlias) => MATCHER.aliasesFor(idOrAlias);
export const buildIdentityQueries = () => MATCHER.buildQueries();
export const matchHardwareIdentityReply = (input, preferredIds = []) => MATCHER.matchReply(input, preferredIds);
