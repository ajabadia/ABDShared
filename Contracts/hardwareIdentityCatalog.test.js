// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildIdentityQueries, getHardwareIdentity, hardwareAliasesFor, hexBytes,
  listHardwareIdentityIds, matchHardwareIdentityReply, resolveHardwareId,
} from './hardwareIdentityCatalog.js';

const reply = (mfg, model, deviceId = 0x10) =>
  [0xf0, 0x7e, deviceId, 0x06, 0x02, ...mfg, model, 0x00, 0x00, 0x00, 0xf7];

describe('hardwareIdentityCatalog', () => {
  it('builds a declarative catalog with contract-compatible byte fields', () => {
    const ids = listHardwareIdentityIds();
    expect(ids.length).toBeGreaterThan(25);
    for (const id of ['emu_emax2', 'roland_juno106', 'casio_cz101', 'korg_ms2000']) {
      expect(ids).toContain(id);
      const entry = getHardwareIdentity(id);
      expect(entry.hardwareId).toBe(id);
      expect(entry.manufacturerBytes.length).toBeGreaterThan(0);
      expect(entry.modelBytes.length).toBeGreaterThan(0);
    }
    expect(hexBytes('00 20 32')).toEqual([0x00, 0x20, 0x32]);
    expect(resolveHardwareId('emax_synth')).toBe('emu_emax2');
    expect(hardwareAliasesFor('emu-emax2')).toContain('emax_synth');
  });

  it('derives identity queries from contracts and deduplicates them', () => {
    const queries = buildIdentityQueries();
    expect(queries[0]).toBe('F0 7E 7F 06 01 F7');
    expect(new Set(queries).size).toBe(queries.length);
    expect(queries).toContain('F0 7E 10 06 01 F7');
  });

  it('matches multiple manufacturers without hardcoded branches', () => {
    const roland = matchHardwareIdentityReply(reply([0x41], 0x46));
    expect(roland?.hardwareId).toBe('roland_mc303');
    expect(roland?.isSysExVerified).toBe(true);
    const boss = matchHardwareIdentityReply(reply([0x41], 0x3b));
    expect(boss?.hardwareId).toBe('boss_dr5');
    const emax = matchHardwareIdentityReply(reply([0x18], 0x04), ['emu_emax2']);
    expect(emax?.hardwareId).toBe('emu_emax2');
    expect(emax?.deviceId).toBe(0x10);
    const casio = matchHardwareIdentityReply(reply([0x44], 0x70));
    expect(casio?.hardwareId).toContain('casio_cz');
    const korg = matchHardwareIdentityReply(reply([0x42], 0x58));
    expect(korg?.hardwareId).toBe('korg_ms2000');
    expect(matchHardwareIdentityReply(reply([0x5f], 0x0b))).toBeNull();
    expect(matchHardwareIdentityReply([0xf0, 0x7e, 0x10, 0x06, 0x01, 0xf7])).toBeNull();
  });

  it('uses preferred profile ids for legacy replies without family data', () => {
    const bytes = reply([0x41], 0x70);
    expect(matchHardwareIdentityReply(bytes)).toBeNull();
    expect(matchHardwareIdentityReply(bytes, ['boss_dr5', 'roland_mc303'])?.hardwareId).toBe('boss_dr5');
    expect(matchHardwareIdentityReply(bytes, ['roland_mc303', 'boss_dr5'])?.hardwareId).toBe('roland_mc303');
  });
});
