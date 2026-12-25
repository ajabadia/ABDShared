import { describe, expect, it } from 'vitest';
import { listContracts, listSchemas, getContract, MidiTranslationEngine } from './index.js';
import { getHardwareIdentity, hardwareAliasesFor } from './hardwareIdentityCatalog.js';
import hardwareProfileSchema from './hardware_profile.schema.json' with { type: 'json' };
import { DRUM_MAP_MODES, getDrumMapProfile, getDrumSlotName, resolveRemappedDrumNote } from './abdDrumMapProfiles.ts';
import { SEMANTIC_ROLE_CATEGORIES, getSemanticRoleCategory, getDefaultMidiCC, isPerVoiceSemanticRole, isBipolarSemanticRole, normalizeSemanticRole } from './semanticRoles.ts';
import { validateModelContract } from '../Code/BankManager/Contracts/ModelContract.ts';
import { allHandcraftedModelContracts, allJsonHydratedContracts, buildParameterMidiStreamFromContract, getMidiConfig, getModelContract, jsonProfileByModelId } from '../Code/BankManager/Contracts/Models/index.ts';
import { allJsonHardwareLinks, getExportAdapter, getImportAdapter } from '../Code/BankManager/Contracts/Adapters/index.ts';
import { createStandaloneRegistry, createUniversalContractRegistry } from '../Code/BankManager/Contracts/ContractRegistry.ts';

describe('@abdsynths/contracts', () => {
  it('listContracts returns canonical synth contracts', () => {
    const contracts = listContracts();
    expect(contracts.length).toBeGreaterThanOrEqual(25);
    expect(contracts).toContain('korg_ms2000.json');
    expect(contracts).toContain('casio_cz101.json');
    expect(contracts).toContain('roland_juno106.json');
    expect(contracts).toContain('behringer_deepmind12.json');
    expect(contracts).toContain('abdmcx0x_parameter_spec.json');
    expect(contracts).toContain('abd_mcx0x.json');
    expect(contracts).toContain('roland_mc303.json');
    expect(contracts).toContain('boss_dr5.json');
    expect(contracts).toContain('roland_d2.json');
    expect(contracts).toContain('roland_sc55.json');
  });

  it('listSchemas returns JSON schema validators', () => {
    const schemas = listSchemas();
    expect(schemas.length).toBeGreaterThanOrEqual(5);
    expect(schemas).toContain('hardware_profile.schema.json');
    expect(schemas).toContain('modulation_matrix.schema.json');
    expect(schemas).toContain('abd_structured_rompler.schema.json');
    expect(schemas).toContain('drum_map_profile.schema.json');
    expect(schemas).toContain('abd_pattern.schema.json');
  });

  it('abdDrumMapProfiles supports GM, Roland GS/MC, Yamaha XG/XS/CS2x, Korg AI2/N5, hardware, and proprietary remapping', () => {
    expect(DRUM_MAP_MODES.length).toBe(6);
    expect(getDrumSlotName('gm_standard', 36)).toBe('Bass Drum 1');
    expect(getDrumSlotName('roland_gs_mc', 11)).toBe('909 Snare 1');
    expect(getDrumSlotName('roland_gs_mc', 100)).toBe('Vinyl Stop');
    expect(getDrumSlotName('yamaha_xg_xs', 13)).toBe('Surdo Mute');
    expect(getDrumSlotName('yamaha_xg_xs', 84)).toBe('Bell Tree');
    expect(getDrumSlotName('korg_ai2_n5', 24)).toBe('Orch / Synth BD');
    const custom = getDrumMapProfile('proprietary_custom');
    expect(custom.slots.length).toBe(128);
    expect(resolveRemappedDrumNote(36, { inputToSlot: { 36: 19 }, slotToExternal: { 19: 36 } }, 'input')).toBe(19);
    expect(resolveRemappedDrumNote(19, { inputToSlot: { 36: 19 }, slotToExternal: { 19: 36 } }, 'external')).toBe(36);
  });

  it('every contract is a strictly valid JSON file', () => {
    const contracts = listContracts();
    for (const file of contracts) {
      const data = getContract(file);
      expect(typeof data).toBe('object');
      expect(data).not.toBeNull();
    }
  });

  it('getContract retrieves model specifications accurately', () => {
    const ms2000 = getContract('korg_ms2000');
    expect(ms2000).toBeDefined();

    const cz101 = getContract('casio_cz101.json');
    expect(cz101).toBeDefined();
  });

  it('hydrates aseptic JSON contracts (DR-5, MC-303, D-2, SC-55, ABDMCX0X, Access Virus B/C) into valid ModelContracts', () => {
    const expectedIds = ['boss-dr5', 'roland-mc303', 'roland-d2', 'roland-sc55', 'abd-mcx0x', 'access-virus-b'];
    expect(allJsonHydratedContracts.map(c => c.modelId)).toEqual(expectedIds);

    for (const contract of allJsonHydratedContracts) {
      const validation = validateModelContract(contract);
      expect(validation.valid).toBe(true);
      expect(getModelContract(contract.modelId)).toBeDefined();
      expect(getImportAdapter(contract.modelId)).toBeDefined();
      expect(getExportAdapter(contract.modelId)).toBeDefined();

      const raw = new Uint8Array(contract.patchDataSize);
      const isRaw7Bit = jsonProfileByModelId.get(contract.modelId)?.bankManagement?.sysexProtocol?.encoding === 'RAW_7BIT';
      for (let i = 0; i < raw.length; i++) raw[i] = isRaw7Bit ? ((i * 37 + 0x21) & 0x7F) : ((i * 37 + 0x81) & 0xFF);
      const frame = contract.buildPatchSysEx(raw, 3, 10);
      expect(frame[0]).toBe(0xF0);
      expect(frame[frame.length - 1]).toBe(0xF7);
      expect(contract.verifyChecksum(frame)).toBe(true);

      const parsed = contract.parsePatchSysEx(frame);
      expect(parsed).not.toBeNull();
      expect(parsed.slot).toBe(3);
      expect(Array.from(parsed.rawData)).toEqual(Array.from(raw));
    }
  });

  it('unifies handcrafted and JSON hydrated contracts in createStandaloneRegistry & createUniversalContractRegistry', () => {
    const baseRegistry = createStandaloneRegistry();
    const universalRegistry = createUniversalContractRegistry();
    expect(baseRegistry.getModels().length).toBe(allHandcraftedModelContracts.length + allJsonHydratedContracts.length);
    expect(universalRegistry.getModels().length).toBe(baseRegistry.getModels().length);
    expect(universalRegistry.getIssues()).toEqual([]);
    expect(allJsonHardwareLinks.length).toBe(allJsonHydratedContracts.length);

    const dr5Cfg = getMidiConfig('boss-dr5');
    expect(dr5Cfg.channel).toBe(10);
    expect(dr5Cfg.interMessageDelayMs).toBe(25);
    expect(dr5Cfg.dumpTimeoutMs).toBe(3500);

    const dr5Json = getContract('boss_dr5.json');
    expect(dr5Json.bankManagement.bankCapacity).toBe(256);
    const midiMsgs = buildParameterMidiStreamFromContract(dr5Json, { 'Track Level': 110, 'Drum Pitch Coarse': 72 }, 10, { drumNote: 36 });
    expect(midiMsgs.map(m => Array.from(m))).toEqual([[0xB9, 7, 110], [0xB9, 99, 24], [0xB9, 98, 36], [0xB9, 6, 72]]);
  });

  it('semanticRoles taxonomy categorizes and maps standard synthesizer roles accurately', () => {
    expect(SEMANTIC_ROLE_CATEGORIES.length).toBe(10);
    expect(getSemanticRoleCategory('VoicePolyMode')).toBe('voice');
    expect(getSemanticRoleCategory('Osc1Waveform')).toBe('oscillator');
    expect(getSemanticRoleCategory('FilterCutoff')).toBe('filter');
    expect(getSemanticRoleCategory('AmpEnvAttack')).toBe('envelope');
    expect(getSemanticRoleCategory('ModEnv1Decay')).toBe('envelope');
    expect(getSemanticRoleCategory('Lfo1Rate')).toBe('lfo');
    expect(getSemanticRoleCategory('ModSlot1Amount')).toBe('mod_matrix');
    expect(getSemanticRoleCategory('ModulationWheel')).toBe('performance');
    expect(getSemanticRoleCategory('PartReverbSend')).toBe('part_mixer');
    expect(getSemanticRoleCategory('ReverbTime')).toBe('effects');
    expect(getSemanticRoleCategory('DrumKeyPitch')).toBe('drum');

    expect(getDefaultMidiCC('ModulationWheel')).toBe(1);
    expect(getDefaultMidiCC('FilterCutoff')).toBe(74);
    expect(getDefaultMidiCC('FilterResonance')).toBe(71);
    expect(getDefaultMidiCC('AmpEnvAttack')).toBe(73);
    expect(getDefaultMidiCC('PartReverbSend')).toBe(91);

    expect(isPerVoiceSemanticRole('FilterCutoff')).toBe(true);
    expect(isPerVoiceSemanticRole('AmpEnvRelease')).toBe(true);
    expect(isPerVoiceSemanticRole('VoicePolyMode')).toBe(false);

    expect(isBipolarSemanticRole('PartPan')).toBe(true);
    expect(isBipolarSemanticRole('FilterEnvDepth')).toBe(true);
    expect(isBipolarSemanticRole('FilterCutoff')).toBe(false);
  });

  it('abdPattern supports PPQ ticks, bars, velocity accent threshold > 100, and motion lanes', async () => {
    const { createDefaultPattern, getTotalPatternTicks, isAccentVelocity, getTicksPerStep } = await import('./abdPattern.ts');
    const pat = createDefaultPattern(2, 96);
    expect(pat.bars).toBe(2);
    expect(pat.ppq).toBe(96);
    expect(getTotalPatternTicks(pat)).toBe(768); // 2 * 4 * 96
    expect(getTicksPerStep(pat, 16)).toBe(24); // 96 * 4 / 16

    expect(isAccentVelocity(80)).toBe(false);
    expect(isAccentVelocity(100)).toBe(false);
    expect(isAccentVelocity(101)).toBe(true);
    expect(isAccentVelocity(127)).toBe(true);
  });

  it('registers Roland D-50 / MT-32 contracts, LUTs, and roland-d50 SysEx round-trip', async () => {
    expect(listContracts()).toEqual(expect.arrayContaining(['roland_d50.json', 'roland_mt32.json', 'roland_d50_parameter_spec.json']));
    const d50Spec = getContract('roland_d50_parameter_spec');
    expect(d50Spec.topology).toBe('multi_part');
    const { getLut } = await import('./lutRegistry.js');
    expect(getLut('roland_d50_lfo_rate_hz').length).toBe(101);
    const d50 = getModelContract('roland-d50');
    expect(validateModelContract(d50).valid).toBe(true);
    const raw = new Uint8Array(448); raw[384] = 6; raw[385] = 27; // "Fa"
    const syx = d50.buildPatchSysEx(raw, 2, 1);
    expect(d50.verifyChecksum(syx)).toBe(true);
    expect(d50.parsePatchSysEx(syx).slot).toBe(2);
    expect(d50.extractPatchName(d50.parsePatchSysEx(syx).rawData)).toBe('Fa');
    const syxMsgs = buildParameterMidiStreamFromContract(getContract('roland_d50.json'), { 'TVF Cutoff': 64 }, 1);
    expect(syxMsgs.length).toBe(1);
    expect(syxMsgs[0][0]).toBe(0xF0);
    expect(syxMsgs[0][4]).toBe(0x12);
    expect(syxMsgs[0][syxMsgs[0].length - 1]).toBe(0xF7);
    const nrpn14 = buildParameterMidiStreamFromContract({ id: 't', displayName: 'T', functions: [{ id: 'f', controls: [{ name: 'P', controlMethod: 'NRPN_14BIT', nrpn: 200, minVal: 0, maxVal: 16383 }] }], bankManagement: { bankCapacity: 1, banksCount: 1, programsPerBank: 1 } }, { P: 1000 }, 1);
    expect(nrpn14.map(m => Array.from(m))).toEqual([[0xB0, 99, 1], [0xB0, 98, 72], [0xB0, 6, 7], [0xB0, 38, 104]]);
    expect(normalizeSemanticRole('ReverbSend')).toBe('PartReverbSend'); expect(getDefaultMidiCC('LfoRate')).toBe(76); expect(getMidiConfig('korg-ms2000')?.deviceId).toBe(0x58);
    expect(buildParameterMidiStreamFromContract(getContract('roland_sc55.json'), { 'TVF Cutoff': 0.5 }, 1).map(m => Array.from(m))).toEqual([[0xB0, 99, 1], [0xB0, 98, 32], [0xB0, 6, 64]]);
    expect(buildParameterMidiStreamFromContract(getContract('roland_sc55.json'), { 'TVF Cutoff': 114 }, 1).map(m => Array.from(m))).toEqual([[0xB0, 99, 1], [0xB0, 98, 32], [0xB0, 6, 114]]);
  });

  it('hydrates TB-303 and Emax II parameter specs + profiles through MidiTranslationEngine', () => {
    expect(listContracts()).toEqual(expect.arrayContaining(['roland_tb303.json', 'roland_tb303_parameter_spec.json', 'emu_emax2.json', 'emu_emax2_parameter_spec.json']));
    const tbSpec = getContract('roland_tb303_parameter_spec.json'), emaxSpec = getContract('emu_emax2_parameter_spec.json');
    expect(tbSpec.parameters).toHaveLength(15); expect(emaxSpec.parameters).toHaveLength(37);
    const tbEngine = new MidiTranslationEngine(tbSpec);
    expect(tbEngine.wireToDomain('cutoff', 0)).toBeCloseTo(314, 1); expect(tbEngine.wireToDomain('cutoff', 127)).toBeCloseTo(2394, 0);
    expect(tbEngine.wireToDomain('coarse', 64)).toBe(0); expect(tbEngine.domainToWire('coarse', 0)).toBe(64);
    expect(tbEngine.domainToWire('FilterCutoff', tbEngine.wireToDomain('FilterCutoff', 56))).toBe(56);
    const emaxEngine = new MidiTranslationEngine(emaxSpec);
    expect(emaxEngine.normalizedToDomain('filterCutoff', 0)).toBeCloseTo(60, 2);
    expect(emaxEngine.normalizedToDomain('filterCutoff', 0.5)).toBeCloseTo(3935, 1);
    expect(emaxEngine.normalizedToDomain('filterCutoff', 1)).toBeCloseTo(15560, 1);
    expect(emaxEngine.wireToDomain('voiceTune', 64)).toBe(0); expect(emaxEngine.domainToWire('voiceTune', 0)).toBe(64);
    expect(emaxEngine.normalizedToDomain('ampAttack', 0)).toBeCloseTo(0.0015, 4);
    expect(getContract('roland_tb303.json').functions.flatMap((f) => f.controls)).toHaveLength(15);
    expect(getContract('emu_emax2.json').functions.flatMap((f) => f.controls)).toHaveLength(37);
  });

  it('parameterSpecCatalog validates all 33 *_parameter_spec.json files, aliases and performanceDeck targets', async () => {
    const {
      listParameterSpecIds, getParameterSpec, resolveCanonicalSpecId,
      findParameterById, getGroupedParameters, getParameterAutomationInterp,
    } = await import('./parameterSpecCatalog.js');
    const ids = listParameterSpecIds();
    expect(ids).toHaveLength(33);
    expect(ids).toEqual(expect.arrayContaining([
      'abdmcx0x', 'abdmcs48', 'access_virus_bc', 'casio_cz101', 'emu_emulator1', 'roland_juno106', 'roland_tb303',
      'moog_minimoog', 'roland_tr808', 'roland_tr909', 'roland_tr_digital', 'roland_mc303', 'roland_u220', 'roland_d70', 'roland_jv880', 'roland_s760', 'roland_mt32',
    ]));
    expect(resolveCanonicalSpecId('d70_synth')).toBe('roland_d70');
    expect(resolveCanonicalSpecId('u220_synth')).toBe('roland_u220');
    expect(resolveCanonicalSpecId('d110_synth')).toBe('roland_d110');
    expect(resolveCanonicalSpecId('tb303_synth')).toBe('roland_tb303');
    expect(resolveCanonicalSpecId('structured_rompler')).toBe('abdmcx0x');
    expect(resolveCanonicalSpecId('la50_synth')).toBe('roland_d50');
    expect(resolveCanonicalSpecId('jv880_synth')).toBe('roland_jv880');
    expect(resolveCanonicalSpecId('cm32_synth')).toBe('roland_mt32');
    expect(resolveCanonicalSpecId('cm32l')).toBe('roland_mt32');
    expect(resolveCanonicalSpecId('roland_cm32l')).toBe('roland_mt32');
    expect(resolveCanonicalSpecId('roland_s7xx_synth')).toBe('roland_s760');
    expect(resolveCanonicalSpecId('roland_s7xx')).toBe('roland_s760');
    expect(getHardwareIdentity('roland_jv880')?.hardwareId).toBe('roland_jv880');
    expect(getHardwareIdentity('roland_s760')?.hardwareId).toBe('roland_s760');
    expect(resolveCanonicalSpecId('abdrsys1m')).toBe('roland_system1m');
    expect(getHardwareIdentity('roland_system1m')?.hardwareId).toBe('roland_system1m');

    for (const id of ids) {
      const spec = getParameterSpec(id);
      expect(spec?.id).toBe(id);
      expect(spec.parameters.length).toBeGreaterThan(0);
      for (const p of spec.parameters) {
        expect(typeof p.name).toBe('string');
        expect(p.name.length).toBeGreaterThan(0);
        expect(typeof p.group).toBe('string');
        expect(p.group.length).toBeGreaterThan(0);
      }
      if (spec.performanceDeck?.macros) {
        for (const m of spec.performanceDeck.macros) {
          const target = findParameterById(spec, m.paramId);
          expect(target).not.toBeNull();
          expect(target.automatable).not.toBe(false);
        }
      }
      if (spec.performanceDeck?.xyPad) {
        expect(findParameterById(spec, spec.performanceDeck.xyPad.x)).not.toBeNull();
        expect(findParameterById(spec, spec.performanceDeck.xyPad.y)).not.toBeNull();
      }
    }

    const tb = getParameterSpec('tb303_synth');
    const mcs = getParameterSpec('mcs48_synth');
    expect(getGroupedParameters(mcs, true).flatMap((g) => g.params).some((p) => p.id === 'diagnosticTone')).toBe(false);
    expect(getParameterAutomationInterp(findParameterById(tb, 'wave'))).toBe('step');
    expect(getParameterAutomationInterp(findParameterById(tb, 'cutoff'))).toBe('linear');
  });

  it('registers Minimoog, TR-808, TR-909 and TR-Digital CDD specs, profiles and performanceDeck targets', async () => {
    const { getParameterSpec, resolveCanonicalSpecId, findParameterById } = await import('./parameterSpecCatalog.js');
    expect(listContracts()).toEqual(expect.arrayContaining([
      'moog_minimoog.json', 'moog_minimoog_parameter_spec.json',
      'roland_tr808.json', 'roland_tr808_parameter_spec.json',
      'roland_tr909.json', 'roland_tr909_parameter_spec.json',
      'roland_tr_digital.json', 'roland_tr_digital_parameter_spec.json',
    ]));
    for (const [engineId, canonical] of [
      ['minimoog_synth', 'moog_minimoog'], ['minimoog', 'moog_minimoog'],
      ['tr808_synth', 'roland_tr808'], ['tr808', 'roland_tr808'],
      ['tr909_synth', 'roland_tr909'], ['tr909', 'roland_tr909'],
      ['tr_digital_synth', 'roland_tr_digital'], ['tr_digital', 'roland_tr_digital'],
    ]) {
      expect(resolveCanonicalSpecId(engineId)).toBe(canonical);
    }

    const specs = [
      ['moog_minimoog', 'minimoog_synth', 33],
      ['roland_tr808', 'tr808_synth', 28],
      ['roland_tr909', 'tr909_synth', 25],
      ['roland_tr_digital', 'tr_digital_synth', 19],
    ];
    for (const [specId, engineId, count] of specs) {
      const spec = getParameterSpec(specId);
      expect(spec.schemaVersion).toBe('2.0.0');
      expect(spec.engineId).toBe(engineId);
      expect(spec.topology).toBe('fixed');
      expect(spec.parameters).toHaveLength(count);
      expect(spec.totalParameters).toBe(count);
      expect(new Set(spec.parameters.map((p) => p.id)).size).toBe(count);
      for (const p of spec.parameters) {
        expect(p.default).toBeGreaterThanOrEqual(p.min);
        expect(p.default).toBeLessThanOrEqual(p.max);
        expect(p.wire).toMatch(/^(CC|Nrpn|None|SysEx)$/);
        expect(p.shortName.length).toBeLessThanOrEqual(12);
      }
      for (const m of spec.performanceDeck.macros) {
        expect(findParameterById(spec, m.paramId)).not.toBeNull();
        expect(m.label.length).toBeLessThanOrEqual(14);
      }
      expect(findParameterById(spec, spec.performanceDeck.xyPad.x)).not.toBeNull();
      expect(findParameterById(spec, spec.performanceDeck.xyPad.y)).not.toBeNull();
      expect(spec.performanceDeck.xyPad.labels).toHaveLength(4);
    }

    const minmg = getParameterSpec('minimoog_synth');
    expect(findParameterById(minmg, 'cutoff').max).toBe(20000);
    expect(findParameterById(minmg, 'ampDecay').default).toBeCloseTo(0.35, 5);
    expect(findParameterById(minmg, 'pulseWidth').modDestId).toBe('pulse_width_offset');
    expect(minmg.parameters.find((p) => p.id === 'pan').cc).toBe(10);
    const tr808 = getParameterSpec('tr808_synth');
    expect(findParameterById(tr808, 'bd.decay').max).toBe(3.5);
    expect(findParameterById(tr808, 'bd.attack')).toBeNull();
    expect(findParameterById(tr808, 'level').cc).toBe(7);
    const tr909 = getParameterSpec('tr909_synth');
    expect(findParameterById(tr909, 'bd.attack').default).toBeCloseTo(0.75, 5);
    expect(findParameterById(tr909, 'bd.decay').max).toBe(2.5);
    const trDigital = getParameterSpec('tr_digital_synth');
    expect(trDigital.parameters.filter((p) => p.semanticRole === 'DrumKeyLevel')).toHaveLength(16);
    expect(findParameterById(trDigital, 'cutoffHz').default).toBe(16000);

    for (const [file, id, controlCount] of [
      ['moog_minimoog.json', 'moog_minimoog', 33],
      ['roland_tr808.json', 'roland_tr808', 28],
      ['roland_tr909.json', 'roland_tr909', 25],
      ['roland_tr_digital.json', 'roland_tr_digital', 19],
    ]) {
      const profile = getContract(file);
      expect(profile.id).toBe(id);
      expect(profile.deviceType).toBe('AUTOMATED_MIDI_CC');
      expect(profile.isSoftsynth).toBe(true);
      expect(profile.midiIdentification.manufacturer.length).toBeGreaterThan(0);
      expect(profile.modelImage).toMatch(/^models\/.+\.webp$/);
      const controls = profile.functions.flatMap((f) => f.controls);
      expect(controls).toHaveLength(controlCount);
      expect(controls.every((c) => typeof c.name === 'string')).toBe(true);
      expect(controls.every((c) => (c.controlMethod === 'MIDI_CC' ? Number.isInteger(c.cc) : c.cc === undefined))).toBe(true);
    }
    expect(getContract('roland_tr808.json').functions.flatMap((f) => f.controls).find((c) => c.name === 'Master').cc).toBe(7);
    expect(getContract('roland_tr909.json').bankManagement.programsPerBank).toBe(3);
    expect(getContract('moog_minimoog.json').bankManagement.programsPerBank).toBe(4);
  });

  it('registers clean-room Akai S56/S950/S3000XL specs with aseptic host wire bindings', async () => {
    const { getParameterSpec, resolveCanonicalSpecId, findParameterById } = await import('./parameterSpecCatalog.js');
    for (const [engineId, canonical] of [
      ['akai_s56_synth', 'akai_s5000'], ['akai_s5000', 'akai_s5000'], ['akai_s6000', 'akai_s5000'],
      ['akai_s950_synth', 'akai_s950'], ['akai_s950', 'akai_s950'], ['akai_s900', 'akai_s950'],
      ['akai_s3k_synth', 'akai_s3k'], ['akai_s3k', 'akai_s3k'], ['akai_s3000', 'akai_s3k'],
      ['akai_s3000xl', 'akai_s3k'], ['akai_s3200', 'akai_s3k'], ['akai_s3200xl', 'akai_s3k'],
      ['akai_s2800', 'akai_s3k'], ['akai_s2000', 'akai_s3k'],
    ]) {
      expect(resolveCanonicalSpecId(engineId)).toBe(canonical);
    }
    const s56 = getParameterSpec('akai_s56_synth');
    const s950 = getParameterSpec('akai_s950_synth');
    const s3k = getParameterSpec('akai_s3k_synth');
    expect(s56.id).toBe('akai_s5000');
    expect(s950.id).toBe('akai_s950');
    expect(s3k.id).toBe('akai_s3k');
    for (const spec of [s56, s950, s3k]) {
      expect(spec.schemaVersion).toBe('2.0.0');
      expect(spec.topology).toBe('hierarchical_sampler');
      expect(spec.parameters.length).toBe(spec.totalParameters);
      const unique = new Set(spec.parameters.map((p) => p.id));
      expect(unique.size).toBe(spec.parameters.length);
      for (const p of spec.parameters) {
        expect(p.default).toBeGreaterThanOrEqual(p.min);
        expect(p.default).toBeLessThanOrEqual(p.max);
        expect(p.wire).toMatch(/^(CC|Nrpn|None|SysEx)$/);
      }
      const masterLevel = findParameterById(spec, 'level') ?? findParameterById(spec, 'masterLevel');
      const masterPan = findParameterById(spec, 'pan') ?? findParameterById(spec, 'masterPan');
      expect(masterLevel.cc).toBe(7);
      expect(masterPan.cc).toBe(10);
      expect(spec.wireTopology.sysex.source).toBe('sin medir');
      expect(spec.cleanRoom || spec.equivalencePolicy).toBeDefined();
    }
    expect(findParameterById(s56, 'cutoffFreq').nrpnLsb).toBe(32);
    expect(findParameterById(s950, 'softFilter').nrpnLsb).toBe(32);
    expect(findParameterById(s950, 'velocitySwitch').max).toBe(128);
    expect(s950.geometry.keygroups).toBe(64);
    expect(s950.calibrationCurves.measured).toBe(false);
    expect(findParameterById(s3k, 'filter1Cutoff').nrpnLsb).toBe(32);
    expect(findParameterById(s3k, 'polyphony').max).toBe(31);
    expect(findParameterById(s3k, 'env3Attack').note).toContain('IB304F');
    expect(s3k.geometry.keygroups).toBe(99);
    expect(s3k.geometry.zonesPerKeygroup).toBe(4);
    expect(s3k.geometry.voices).toBe(32);
    expect(s3k.geometry.timeStretch).toBe(false);
    expect(s3k.calibrationCurves.measured).toBe(false);
    expect(s3k.calibrationCurves.unmeasuredMeans).toBe('std::nullopt');
    expect(s3k.oracleEvidence.copiedCoefficients).toBe(false);
    expect(s3k.parameters.every((p) => typeof p.tolerance === 'string')).toBe(true);
  });

  it('keeps Akai wireMin/wireMax conversion behavior in MidiTranslationEngine', async () => {
    const { getParameterSpec } = await import('./parameterSpecCatalog.js');
    const groups = [
      ['akai_s3k_synth', ['env1Attack', 'env1Decay', 'env1Release', 'filter1Cutoff', 'filter1Resonance']],
      ['akai_s56_synth', ['cutoffFreq', 'resonance', 'ampAttack', 'ampDecay', 'ampRelease']],
      ['akai_s950_synth', ['vcaAttack', 'vcaDecay', 'vcaRelease', 'softFilter']],
    ];
    for (const [engineId, ids] of groups) {
      const spec = getParameterSpec(engineId);
      const engine = new MidiTranslationEngine(spec);
      const wired = spec.parameters.filter((p) => p.wireMin !== undefined || p.wireMax !== undefined);
      expect(wired.map((p) => p.id)).toEqual(ids);
      for (const id of ids) {
        const p = wired.find((x) => x.id === id);
        const meta = engine.getMeta(id);
        expect([p.wireMin, p.wireMax]).toEqual([14, 114]);
        expect([meta.wireMin, meta.wireMax]).toEqual([14, 114]);
        expect(engine.wireToDomain(id, 14)).toBeCloseTo(p.domainMin, 5);
        expect(engine.wireToDomain(id, 114)).toBeCloseTo(p.domainMax, 5);
        expect(engine.wireToDomain(id, 64)).toBeCloseTo(engine.normalizedToDomain(id, 0.5), 5);
        expect(engine.domainToWire(id, p.domainMin)).toBe(14);
        expect(engine.domainToWire(id, p.domainMax)).toBe(114);
        expect(engine.domainToWire(id, engine.wireToDomain(id, 64))).toBe(64);
      }
    }
    const s3k = getParameterSpec('akai_s3k_synth');
    const s3kEngine = new MidiTranslationEngine(s3k);
    const programTune = s3k.parameters.find((p) => p.id === 'programTune');
    expect(programTune.wireMin).toBeUndefined();
    expect(s3kEngine.wireToDomain('programTune', 0)).toBeCloseTo(programTune.domainMin, 6);
    expect(s3kEngine.wireToDomain('programTune', 50)).toBe(0);
    expect(s3kEngine.domainToWire('programTune', 0)).toBe(50);
    expect(s3kEngine.domainToWire('programTune', programTune.domainMax)).toBe(99);
  });

  it('registers clean-room Akai Z4/Z8 spec with declared time stretch and unmeasured curves', async () => {
    const { getParameterSpec, resolveCanonicalSpecId, findParameterById } = await import('./parameterSpecCatalog.js');
    for (const [engineId, canonical] of [
      ['akai_z48_synth', 'akai_z48'], ['akai_z48', 'akai_z48'],
      ['akai_z4', 'akai_z48'], ['akai_z8', 'akai_z48'], ['akai_mpc4000', 'akai_z48'],
    ]) {
      expect(resolveCanonicalSpecId(engineId)).toBe(canonical);
    }
    const z48 = getParameterSpec('akai_z48_synth');
    expect(z48.id).toBe('akai_z48');
    expect(z48.schemaVersion).toBe('2.0.0');
    expect(z48.topology).toBe('hierarchical_sampler');
    expect(z48.topologyDetail).toBe('hierarchical_sampler_with_time_stretch');
    expect(z48.totalParameters).toBe(132);
    expect(z48.parameters.length).toBe(132);
    expect(new Set(z48.parameters.map((p) => p.id)).size).toBe(132);
    expect(z48.parameters.every((p) => p.tolerance === 'sin medir' && p.measured === false)).toBe(true);
    expect(z48.geometry.keygroups).toBe(128);
    expect(z48.geometry.zonesPerKeygroup).toBe(4);
    expect(z48.geometry.loops).toBe(8);
    expect(z48.geometry.voices).toBe(64);
    expect(z48.geometry.voicesAt96kHz).toBe(32);
    expect(z48.geometry.envelopes).toBe(3);
    expect(z48.geometry.lfos).toBe(2);
    expect(z48.geometry.sampleBits).toBe('16/24');
    expect(z48.geometry.timeStretch).toBe(true);
    expect(z48.parameters.every((p) => !/^(env4|lfo3|lfo4)/.test(p.id))).toBe(true);
    expect(z48.wireTopology.sysex.documentedDomains.polyphony).toBe('BYTE(1..64)');
    expect(z48.wireTopology.sysex.documentedDomains.lfoWaveform).toBe('BYTE(0..5)');
    expect(z48.calibrationCurves.measured).toBe(false);
    expect(z48.calibrationCurves.unmeasuredMeans).toBe('std::nullopt');
    expect(z48.oracleEvidence.copiedCoefficients).toBe(false);
    expect(findParameterById(z48, 'stretchMode').max).toBe(3);
    expect(findParameterById(z48, 'polyphony').max).toBe(63);
    expect(findParameterById(z48, 'lfo1Shape').max).toBe(5);
    expect(findParameterById(z48, 'kgEnvSelect').max).toBe(2);
    expect(findParameterById(z48, 'sampleBits').min).toBe(16);
    expect(findParameterById(z48, 'resampleRate').max).toBe(96000);
  });

  it('Z48 publica contrato aseptico de controles, wire, DSP y efectos propios', () => {
    const control = getContract('akai_z48_control_contract.json');
    expect(control.id).toBe('akai_z48_control');
    expect(control.engineId).toBe('akai_z48_synth');
    expect(control.dataDictionary.parameters).toBe(132);
    expect(control.controls).toHaveLength(11);
    expect(control.dspValues).toHaveLength(132);
    expect(control.cc.mapped).toEqual([7, 10, 91, 93]);
    expect(control.nrpn.mapped).toEqual([]);
    expect(control.sysex.captured).toBe(false);
    expect(control.controls.every((c) => c.measured === false && c.tolerance === 'sin medir')).toBe(true);
    expect(control.dspValues.every((d) => d.measured === false && d.tolerance === 'sin medir')).toBe(true);
    const fx = getContract('akai_z48_effects_contract.json');
    expect(fx.id).toBe('akai_z48_effects');
    expect(fx.families.map((f) => f.fxId)).toEqual([84, 85, 86, 87, 88, 89]);
    expect(fx.families.reduce((n, f) => n + f.typeCount, 0)).toBe(52);
    expect(fx.types).toHaveLength(52);
    expect(fx.geometry.fxProcessors).toBe(4);
    expect(fx.provenance.capturedMessages).toBe(false);
    expect(fx.types.every((t) => t.measured === false && t.tolerance === 'sin medir')).toBe(true);
  });

  it('registers normalized Access Virus B/C (ABDMikroVius) contracts in catalogs', async () => {
    const { getParameterSpec, resolveCanonicalSpecId } = await import('./parameterSpecCatalog.js');
    expect(resolveCanonicalSpecId('mikrovius_synth')).toBe('access_virus_bc');
    expect(resolveCanonicalSpecId('mikrovius')).toBe('access_virus_bc');
    expect(resolveCanonicalSpecId('virus_c')).toBe('access_virus_bc');

    const spec = getParameterSpec('mikrovius_synth');
    expect(spec).toBeDefined();
    expect(spec.schemaVersion).toBe('2.0.0');
    expect(spec.totalParameters).toBe(spec.parameters.length);
    expect(spec.totalParameters).toBe(55);
    const allowedTypes = new Set(['continuous', 'bipolar', 'integer', 'choice', 'boolean']);
    for (const p of spec.parameters) {
      expect(allowedTypes.has(p.type)).toBe(true);
      if (p.type === 'choice') {
        expect(Array.isArray(p.choices) && p.choices.length > 0).toBe(true);
      }
      expect(p.default).toBeGreaterThanOrEqual(p.min);
      expect(p.default).toBeLessThanOrEqual(p.max);
    }

    const hw = getContract('access_virus_bc.json');
    expect(hw.isSoftsynth).toBe(true);
    expect(hw.lifecycle?.preSessionSetup?.length).toBeGreaterThan(0);
    expect(hw.lifecycle?.postSessionTeardown?.length).toBeGreaterThan(0);
    expect(hw.functions.every((f) => f.routingGuide && f.routingGuide.stimulusOutput && f.routingGuide.responseInput)).toBe(true);
    const controls = hw.functions.flatMap((f) => f.controls);
    expect(controls.every((c) => (c.controlMethod === 'MIDI_CC' ? Number.isInteger(c.cc) : true))).toBe(true);
  });

  it('registers NEURONiK (ABDNeural) 132-parameter spec and softsynth profile', async () => {
    const { getParameterSpec, resolveCanonicalSpecId, findParameterById, getGroupedParameters } = await import('./parameterSpecCatalog.js');
    expect(listContracts()).toEqual(expect.arrayContaining(['neuronik.json', 'neuronik_parameter_spec.json']));
    for (const alias of ['neuronik', 'neuronik_synth', 'abdneural', 'abd_neural', 'neural_synth']) {
      expect(resolveCanonicalSpecId(alias)).toBe('neuronik');
    }
    expect(resolveCanonicalSpecId('neuron')).toBe('hartmann_neuron');

    const spec = getParameterSpec('neuronik_synth');
    expect(spec.schemaVersion).toBe('2.0.0');
    expect(spec.engineId).toBe('neuronik_synth');
    expect(spec.topology).toBe('fixed');
    expect(spec.totalParameters).toBe(132);
    expect(spec.parameters).toHaveLength(132);
    expect(new Set(spec.parameters.map((p) => p.id)).size).toBe(132);
    const allowedTypes = new Set(['continuous', 'bipolar', 'integer', 'choice', 'boolean']);
    for (const p of spec.parameters) {
      expect(allowedTypes.has(p.type)).toBe(true);
      expect(p.group.length).toBeGreaterThan(0);
      expect(p.default).toBeGreaterThanOrEqual(p.min);
      expect(p.default).toBeLessThanOrEqual(p.max);
      expect(p.wire).toMatch(/^(CC|Nrpn|None|SysEx)$/);
      expect(p.shortName.length).toBeLessThanOrEqual(12);
      if (p.type === 'choice') expect(p.choices.length).toBe(p.max - p.min + 1);
    }

    const fxBus = getGroupedParameters(spec).find((g) => g.group === 'FX Bus');
    expect(fxBus.params).toHaveLength(60);
    for (let slot = 1; slot <= 4; slot += 1) {
      expect(findParameterById(spec, `fx${slot}Type`).choices).toHaveLength(13);
      expect(findParameterById(spec, `fx${slot}Type`).choices[0]).toBe('Bypass');
      expect(spec.parameters.filter((p) => p.id.startsWith(`fx${slot}Param`))).toHaveLength(12);
    }
    expect(findParameterById(spec, 'fx1Type').default).toBe(4);
    expect(findParameterById(spec, 'fx2Type').default).toBe(1);
    expect(findParameterById(spec, 'fx3Type').default).toBe(2);
    expect(findParameterById(spec, 'fx4Type').default).toBe(3);
    expect(findParameterById(spec, 'fx3Mix').default).toBe(0.5);
    expect(findParameterById(spec, 'fx1Type').choices.slice(-1)).toEqual(['Akai S2000 Delay (derived)']);
    expect(findParameterById(spec, 'fx1Param1').default).toBeCloseTo(0.3779645, 6);
    expect(findParameterById(spec, 'fx2Param2').default).toBeCloseTo(0.2, 6);
    expect(findParameterById(spec, 'mod2Destination').choices).toHaveLength(31);
    expect(findParameterById(spec, 'filterCutoff').max).toBe(20000);

    for (const m of spec.performanceDeck.macros) {
      expect(findParameterById(spec, m.paramId)).not.toBeNull();
      expect(m.label.length).toBeLessThanOrEqual(14);
    }
    expect(findParameterById(spec, spec.performanceDeck.xyPad.x)?.id).toBe('morphX');
    expect(findParameterById(spec, spec.performanceDeck.xyPad.y)?.id).toBe('morphY');
    expect(spec.performanceDeck.xyPad.labels).toHaveLength(4);

    const hw = getContract('neuronik.json');
    expect(hw.deviceType).toBe('AUTOMATED_MIDI_CC');
    expect(hw.isSoftsynth).toBe(true);
    expect(hw.aliases).toContain('neuronik_synth');
    const controls = hw.functions.flatMap((f) => f.controls);
    expect(controls).toHaveLength(132);
    expect(controls.every((c) => c.controlMethod === 'MANUAL' && c.cc === undefined)).toBe(true);
    expect(controls.map((c) => c.name).sort()).toEqual(spec.parameters.map((p) => p.name).sort());
    const allowedBlockTypes = hardwareProfileSchema.properties.functions.items.properties.blockType.enum;
    for (const fn of hw.functions) {
      expect(allowedBlockTypes).toContain(fn.blockType);
      expect(fn.controls.length).toBeGreaterThan(0);
    }
  });

  it('registers Hartmann Neuron hardware profile (hartmann_neuron.json) valid against schema and in catalog', () => {
    const hw = getContract('hartmann_neuron');
    expect(hw).toBeDefined();
    expect(hw.id).toBe('hartmann_neuron');
    expect(hw.displayName).toBe('Hartmann Neuron / NeuronVS');
    expect(hw.deviceType).toBe('AUTOMATED_NRPN');
    expect(hw.isSoftsynth).toBe(true);
    expect(hw.brand).toBe('Hartmann');
    expect(Array.isArray(hw.aliases)).toBe(true);
    expect(hw.aliases).toContain('neuron');
    expect(hw.aliases).toContain('neuron_vs');

    // bankManagement required fields
    expect(hw.bankManagement.bankCapacity).toBeGreaterThan(0);
    expect(hw.bankManagement.banksCount).toBeGreaterThan(0);
    expect(hw.bankManagement.programsPerBank).toBeGreaterThan(0);
    expect(Array.isArray(hw.bankManagement.categories)).toBe(true);
    expect(hw.bankManagement.categories.length).toBeGreaterThan(0);

    // hardwareSpecs present
    expect(hw.hardwareSpecs.manufacturer).toBe('Hartmann');
    expect(hw.hardwareSpecs.model).toContain('Neuron');

    // functions have valid blockType
    const allowedBlockTypes = hardwareProfileSchema.properties.functions.items.properties.blockType.enum;
    for (const fn of hw.functions) {
      expect(allowedBlockTypes).toContain(fn.blockType);
      expect(fn.controls.length).toBeGreaterThan(0);
    }

    // Registered in hardwareIdentityCatalog
    const catalogEntry = getHardwareIdentity('hartmann_neuron');
    expect(catalogEntry).not.toBeNull();
    expect(catalogEntry.hardwareId).toBe('hartmann_neuron');
    expect(catalogEntry.displayName).toBe('Hartmann Neuron / NeuronVS');
    const aliases = hardwareAliasesFor('hartmann_neuron');
    expect(aliases).toContain('hartmann_neuron');
    expect(aliases).toContain('neuron');
  });

  it('registers Behringer Pro-800 hardware profile (behringer_pro800.json) valid against schema and in catalog', () => {
    const hw = getContract('behringer_pro800');
    expect(hw).toBeDefined();
    expect(hw.id).toBe('behringer_pro800');
    expect(hw.displayName).toBe('Behringer Pro-800');
    expect(hw.deviceType).toBe('AUTOMATED_SYSEX');
    expect(hw.isSoftsynth).toBe(false);
    expect(hw.brand).toBe('Behringer');
    expect(Array.isArray(hw.aliases)).toBe(true);
    expect(hw.aliases).toContain('pro800');

    // bankManagement required fields
    expect(hw.bankManagement.bankCapacity).toBe(400);
    expect(hw.bankManagement.banksCount).toBe(4);
    expect(hw.bankManagement.programsPerBank).toBe(100);
    expect(hw.bankManagement.patchDataSize).toBe(173);
    expect(hw.bankManagement.patchNameMaxLength).toBe(16);
    expect(hw.bankManagement.addressingFormat).toBe('LETTER_NUMBER');
    expect(Array.isArray(hw.bankManagement.categories)).toBe(true);
    expect(hw.bankManagement.categories.length).toBeGreaterThan(0);

    // SysEx protocol
    expect(hw.bankManagement.sysexProtocol.encoding).toBe('7_TO_8_BIT');
    expect(hw.bankManagement.sysexProtocol.checksumAlgorithm).toBe('NONE');
    expect(hw.bankManagement.sysexProtocol.dumpCommandHex).toBe('78');
    expect(hw.bankManagement.sysexProtocol.requestCommandHex).toBe('77');

    // hardwareSpecs present
    expect(hw.hardwareSpecs.manufacturer).toBe('Behringer');
    expect(hw.hardwareSpecs.model).toContain('Pro-800');

    // midiIdentification
    expect(hw.midiIdentification.manufacturer).toBe('Behringer');
    expect(hw.midiIdentification.manufacturerIdHex).toBe('00 20 32');
    expect(hw.midiIdentification.sysexHeaderHex).toBe('00 20 32 00 01 24 00');

    // Registered in hardwareIdentityCatalog
    const catalogEntry = getHardwareIdentity('behringer_pro800');
    expect(catalogEntry).not.toBeNull();
    expect(catalogEntry.hardwareId).toBe('behringer_pro800');
    expect(catalogEntry.displayName).toBe('Behringer Pro-800');
    const aliases = hardwareAliasesFor('behringer_pro800');
    expect(aliases).toContain('behringer_pro800');
    expect(aliases).toContain('pro800');
  });

  it('registers Behringer Pro-800 parameter spec (behringer_pro800_parameter_spec.json)', async () => {
    const { getParameterSpec, resolveCanonicalSpecId } = await import('./parameterSpecCatalog.js');
    expect(listContracts()).toEqual(expect.arrayContaining(['behringer_pro800.json', 'behringer_pro800_parameter_spec.json']));
    const spec = getParameterSpec('behringer_pro800');
    expect(spec).toBeDefined();
    expect(spec.id).toBe('behringer_pro800');
    expect(spec.schemaVersion).toBe('2.0.0');
    expect(spec.topology).toBe('fixed');
    expect(spec.totalParameters).toBeGreaterThan(0);
    expect(spec.parameters).toHaveLength(spec.totalParameters);
    expect(new Set(spec.parameters.map((p) => p.id)).size).toBe(spec.parameters.length);
    for (const p of spec.parameters) {
      expect(typeof p.name).toBe('string');
      expect(p.name.length).toBeGreaterThan(0);
      expect(typeof p.group).toBe('string');
      expect(p.group.length).toBeGreaterThan(0);
      expect(p.default).toBeGreaterThanOrEqual(p.min);
      expect(p.default).toBeLessThanOrEqual(p.max);
    }
    const hw = getContract('behringer_pro800.json');
    expect(hw.bankManagement.patchDataSize).toBe(173);
  });

  it('registers Roland MC-303 (ABDRMC-303) 86-parameter CDD v2.0 spec, SymBipolar curves and identity', async () => {
    const { getParameterSpec, resolveCanonicalSpecId, findParameterById } = await import('./parameterSpecCatalog.js');
    expect(listContracts()).toEqual(expect.arrayContaining(['roland_mc303.json', 'roland_mc303_parameter_spec.json']));

    for (const alias of ['mc303_synth', 'mc303', 'roland_mc303', 'abdrmc303']) {
      expect(resolveCanonicalSpecId(alias)).toBe('roland_mc303');
    }

    const spec = getParameterSpec('mc303_synth');
    expect(spec.schemaVersion).toBe('2.0.0');
    expect(spec.topology).toBe('fixed');
    expect(spec.totalParameters).toBe(86);
    expect(spec.parameters).toHaveLength(86);
    expect(new Set(spec.parameters.map((p) => p.id)).size).toBe(86);

    const allowedTypes = new Set(['continuous', 'bipolar', 'integer', 'choice', 'boolean']);
    const seenCcs = new Set();
    for (const p of spec.parameters) {
      expect(allowedTypes.has(p.type)).toBe(true);
      expect(p.default).toBeGreaterThanOrEqual(p.min);
      expect(p.default).toBeLessThanOrEqual(p.max);
      expect(p.shortName.length).toBeLessThanOrEqual(12);
      if (p.type === 'bipolar') {
        expect(p.curve).toBe('SymBipolar');
        expect(p.wireZeroCenter).toBe(64);
      }
      if (p.type === 'choice') {
        expect(p.choices).toHaveLength(p.max - p.min + 1);
      }
      if (p.cc !== undefined && p.cc !== null) {
        expect(seenCcs.has(p.cc)).toBe(false);
        seenCcs.add(p.cc);
      }
    }

    const engine = new MidiTranslationEngine(spec);
    expect(engine.wireToDomain('tvf.cutoff', 0)).toBeCloseTo(20, 1);
    expect(engine.wireToDomain('tvf.cutoff', 127)).toBeCloseTo(20000, 0);
    expect(engine.wireToDomain('tone.pan', 64)).toBe(0);
    expect(engine.domainToWire('tone.pan', 0)).toBe(64);
    expect(engine.wireToDomain('p1.coarse', 64)).toBe(0);
    expect(engine.domainToWire('p1.coarse', 0)).toBe(64);
    expect(engine.wireToDomain('drum.padPitch', 64)).toBe(0);

    expect(spec.performanceDeck.macros).toHaveLength(8);
    for (const m of spec.performanceDeck.macros) {
      const target = findParameterById(spec, m.paramId);
      expect(target).not.toBeNull();
      expect(target.automatable).not.toBe(false);
    }
    expect(spec.performanceDeck.xyPad.x).toBe('tvf.cutoff');
    expect(spec.performanceDeck.xyPad.y).toBe('tvf.resonance');
    expect(spec.performanceDeck.xyPad.labels).toHaveLength(4);

    const hw = getContract('roland_mc303.json');
    expect(hw.modelImage).toBe('models/roland-mc303.webp');
    expect(getHardwareIdentity('mc303_synth')?.hardwareId).toBe('roland_mc303');
  });
});
