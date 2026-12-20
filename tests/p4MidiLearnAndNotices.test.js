import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

import {
  createNoticeLog,
  createNoticeService,
  parseMidiLearnCatalogJson,
  matchProfileByPortName,
  matchProfileByIdentityReply,
  createMidiLearnAutoDetector,
  createMidiLearnPersistence,
} from '../Components/index.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('P4 WebUI Core Promotions (P4-10, P4-11)', () => {
  it('P4-10: midiLearnAutoDetect con los 5 perfiles de Contracts/profiles y midiLearnPersistence', async () => {
    const profDir = path.join(ROOT_DIR, 'Contracts', 'profiles');
    const jsonFiles = ['boss_dr5.json', 'emu_emax2.json', 'generic_cc.json', 'roland_mc303.json', 'roland_tb303.json'];
    const rawProfiles = jsonFiles.map((f) => JSON.parse(fs.readFileSync(path.join(profDir, f), 'utf8')));

    const parsed = parseMidiLearnCatalogJson({ profiles: rawProfiles });
    expect(parsed).toHaveLength(5);

    const portMatch = matchProfileByPortName(parsed, 'USB MIDI Roland MC-303 In');
    expect(portMatch?.device).toBe('roland_mc303');

    // Standard Universal Identity Reply for Roland MC-303 (41, 46 00, 00 03)
    const mc303Reply = [0xF0, 0x7E, 0x10, 0x06, 0x02, 0x41, 0x46, 0x00, 0x00, 0x03, 0x01, 0x00, 0x00, 0x00, 0xF7];
    const sysexMatch = matchProfileByIdentityReply(parsed, mc303Reply);
    expect(sysexMatch?.device).toBe('roland_mc303');

    const imported = [];
    const detector = createMidiLearnAutoDetector({
      store: { importJson: (raw) => { imported.push(raw); return { ok: true }; } },
      storage: null,
    });
    detector.setCatalogJson({ profiles: rawProfiles });
    const detected = detector.handleMidiDevices({ inputs: [{ name: 'Roland TB-303 Port', enabled: true }] });
    expect(detected?.device).toBe('roland_tb303');
    expect(imported).toHaveLength(1);

    // Persistence + corrupt tolerant + DAW priority merge
    const memStore = new Map();
    const storage = {
      getItem: (k) => memStore.get(k) ?? null,
      setItem: (k, v) => memStore.set(k, v),
      removeItem: (k) => memStore.delete(k),
    };
    const hostSaved = [];
    const persistence = createMidiLearnPersistence({
      storageKey: 'test.ml.v1',
      storage,
      hostSetState: (s) => hostSaved.push(s),
      hostGetState: async () => JSON.stringify({ cc74: 'vcf_cutoff_daw' }),
    });
    persistence.save({ cc74: 'old_cutoff', cc1: 'lfo_rate' });
    expect(hostSaved).toHaveLength(1);
    const merged = await persistence.loadAndMerge();
    expect(merged).toEqual({ cc74: 'vcf_cutoff_daw', cc1: 'lfo_rate' });

    storage.setItem('test.ml.v1', '{broken-json');
    expect(persistence.loadLocal()).toBeNull();
  });

  it('P4-11: createNoticeService (aria-live, dedup xN, sticky error, log-only y reportLoadFailure)', () => {
    const log = createNoticeLog(2);
    log.add({ id: 1, message: 'a' });
    log.add({ id: 2, message: 'b' });
    log.add({ id: 3, message: 'c' });
    expect(log.list().map((e) => e.message)).toEqual(['b', 'c']);

    const svc = createNoticeService({ autoHideMs: 0, maxVisible: 2 });
    const root = svc.getRoot();
    expect(root?.getAttribute('aria-live')).toBe('polite');
    expect(root?.getAttribute('role')).toBe('status');

    const n1 = svc.push({ severity: 'info', message: 'Preset saved' });
    const n2 = svc.push({ severity: 'info', message: 'Preset saved' });
    expect(n1).toBe(n2);
    expect(svc.list()).toHaveLength(1);
    expect(root?.querySelector('.abd-notice__text')?.textContent).toBe('Preset saved (x2)');

    const onView = vi.fn();
    const errNotice = svc.reportLoadFailure('bank.syx', ['bad header', 'checksum mismatch'], { onView });
    expect(errNotice?.sticky).toBe(true);
    expect(errNotice?.severity).toBe('error');
    root?.querySelector('.abd-notice__action--view')?.click();
    expect(onView).toHaveBeenCalledTimes(1);

    svc.record('Background export ok', 'success');
    expect(svc.list()).toHaveLength(1); // record() no añade toast visible
    expect(svc.getLog().some((e) => e.message === 'Background export ok')).toBe(true);

    svc.destroy();
  });
});
