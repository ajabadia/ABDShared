// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  UnifiedBankModal,
  openBankPropertiesModal,
  openUnclassifiedTrayModal,
  openUniversalBankManager,
  resolveContractMeta,
  createContractSysexDetector,
  detectHardwareStatus,
} from '../Components/BankManager/index.js';
import { openPresetHexModal } from '../Components/BankManager/presetHexModal.js';
import { openBankToolsModal } from '../Components/BankManager/bankToolsModal.js';
import { openPresetParamsModal } from '../Components/BankManager/presetParamsModal.js';
import { openHardwareMidiModal } from '../Components/BankManager/hardwareMidiModal.js';
import { getUnifiedBankLabels } from '../Components/BankManager/unifiedBankI18n.js';
import behringerDm12Contract from '../Code/BankManager/Contracts/Models/behringer-dm12.ts';
import korgMs2000Contract from '../Code/BankManager/Contracts/Models/korg-ms2000.ts';
import { createWebMidiDiscovery } from '../Utils/Midi/webMidiDiscovery.js';

describe('UnifiedBankManager Zero-Iframe UI (Phase B3)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const sampleBanks = [
    { relPath: 'roland-juno60/official/factory.syx', name: 'Factory A', modelId: 'roland-juno60', origin: 'official', tags: ['vintage', 'pads'] },
    { relPath: 'roland-juno60/commercial/pack/trance.abdbank', name: 'Trance Leads', modelId: 'roland-juno60', origin: 'commercial', libraryName: 'Vengeance', tags: ['leads', 'trance'], outOfPlace: true },
    { relPath: 'roland-juno60/tapes/tape_a.wav', name: 'Tape Side A', modelId: 'roland-juno60', origin: 'tapes', tags: ['tape', 'fsk'] },
  ];

  it('filters by origin, tags[] chips, search query and triggers capabilities', () => {
    const onCap = vi.fn();
    const onLoad = vi.fn();
    const onLoadSlot = vi.fn();
    const modal = new UnifiedBankModal({
      modelId: 'roland-juno60',
      locale: 'es',
      banks: sampleBanks.map((b, i) => ({ ...b, presets: [{ index: i, name: `Preset ${i + 1}` }] })),
      unclassified: [{ relPath: '_inbox/raw.bin', name: 'raw.bin', ext: '.bin', sizeBytes: 128, hexPreview: 'DE AD BE EF', reason: 'Unknown' }],
      capabilities: ['tape-fsk-import', 'tape-fsk-export'],
      onCapabilityAction: onCap,
      onLoadBank: onLoad,
      onLoadSlot,
    });

    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(3);
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    expect(dlg.querySelector('[data-origin="user"]')).toBeNull();

    dlg.querySelector('[data-act="load-preset"]').click();
    expect(onLoadSlot).toHaveBeenCalledWith(expect.objectContaining({ name: 'Preset 1' }), 0, expect.anything());

    dlg.querySelector('[data-origin="commercial"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title').textContent).toBe('Trance Leads');

    dlg.querySelector('[data-origin="all"]').click();
    dlg.querySelector('[data-tag="fsk"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title').textContent).toBe('Tape Side A');

    dlg.querySelector('[data-cap="tape-fsk-import"]').click();
    expect(onCap).toHaveBeenCalledWith('tape-fsk-import');

    dlg.querySelector('.abd-ubm-bank-row').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(onLoad).toHaveBeenCalledWith(expect.objectContaining({ name: 'Tape Side A' }));
    modal.close();
  });

  it('BankPropertiesModal edits tags[], cover and submits without raw JSON', async () => {
    const onSave = vi.fn();
    const dlg = openBankPropertiesModal({
      bank: { name: 'Old Bank', modelId: 'korg-ms2000', origin: 'user', tags: ['acid'], coverDataUrl: 'data:image/webp;base64,AAA' },
      locale: 'es',
      onSave,
    });

    const tagInput = dlg.body.querySelector('[data-el="tag-input"]');
    tagInput.value = 'leads';
    tagInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    dlg.body.querySelector('[data-rm-tag="acid"]').click();
    dlg.body.querySelector('[name="displayName"]').value = 'New Acid Bank';
    dlg.body.querySelector('[name="libraryName"]').value = 'My Pack';
    dlg.body.querySelector('[data-el="form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await new Promise((r) => setTimeout(r, 0));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'New Acid Bank',
        libraryName: 'My Pack',
        tags: ['leads'],
        moveFile: true,
      }),
      expect.anything(),
    );
  });

  it('UnclassifiedTrayModal classifies file and removes it from list', async () => {
    const onClassify = vi.fn();
    const dlg = openUnclassifiedTrayModal({
      items: [{ relPath: '_inbox/x.bin', name: 'x.bin', ext: '.bin', sizeBytes: 64, hexPreview: '01 02 03', reason: 'Unknown' }],
      models: [{ id: 'roland-juno60', name: 'Juno-60' }],
      locale: 'es',
      onClassify,
    });

    expect(dlg.body.querySelector('.abd-ubm-hex').textContent).toBe('01 02 03');
    dlg.body.querySelector('[data-act="classify"]').click();
    await new Promise((r) => setTimeout(r, 0));

    expect(onClassify).toHaveBeenCalledWith(
      expect.objectContaining({ relPath: '_inbox/x.bin' }),
      expect.objectContaining({ modelId: 'roland-juno60', manualOverride: true, moveFile: true }),
    );
    expect(dlg.body.querySelectorAll('.abd-ubm-un-row')).toHaveLength(0);
    dlg.close();
  });

  it('openUniversalBankManager opens Zero-Iframe UnifiedBankModal when iframeSrc is omitted', () => {
    const handle = openUniversalBankManager({ hostModel: 'behringer-dm12', banks: sampleBanks });
    expect(handle.iframe).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();
    expect(document.querySelector('.abd-ubm-root')).toBeTruthy();
    handle.close();
  });

  it('resolveContractMeta & createContractSysexDetector work uniformly across DeepMind 12 and MS2000', () => {
    const dm = resolveContractMeta(behringerDm12Contract, { modelId: 'abd-abyssmind-pro', transport: { software: { systems: ['native', 'sysex'] } } });
    expect(dm.modelId).toBe('behringer-deepmind12');
    expect(dm.bankCapacity).toBe(1024);
    expect(dm.bankLabels).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(dm.supportsHardwareBulk).toBe(true);
    expect(dm.presetSystems).toEqual(['native', 'sysex']);
    expect(dm.supportsNativeMode).toBe(true);
    expect(dm.scopeModels).toContain('abd-abyssmind-pro');

    const ms = resolveContractMeta(korgMs2000Contract);
    expect(ms.modelId).toBe('korg-ms2000');
    expect(ms.bankCapacity).toBe(128);
    expect(ms.bankLabels).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(ms.supportsHardwareBulk).toBe(true);

    const detect = createContractSysexDetector([behringerDm12Contract, korgMs2000Contract]);
    expect(detect(new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0xf7]))?.modelId).toBe('behringer-deepmind12');
    expect(detect(new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x40, 0x00, 0xf7]))?.modelId).toBe('korg-ms2000');
  });

  it('renders Bank Ficha with modelCoverUrl, presetFormat badge, hwTargets and Send/Fetch gating', async () => {
    const onSendHw = vi.fn();
    const onFetchHw = vi.fn();
    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      modelCoverUrl: '/assets/models/behringer-deepmind12.webp',
      banks: [{ ...sampleBanks[0], description: 'Factory archive', presetFormat: 'native' }],
      hardwareTargets: [
        { id: 'A', label: 'Bank A', slotOffset: 0, slotCount: 128, writable: true },
        { id: 'ROM', label: 'ROM Bank', slotOffset: 128, slotCount: 128, writable: false },
      ],
      getHardwareStatus: () => ({ connected: false, deviceName: '' }),
      onSendToHardware: onSendHw,
      onFetchFromHardware: onFetchHw,
    });
    modal.open();
    await new Promise((r) => setTimeout(r, 0));
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('.abd-ubm-ficha-cover img')?.getAttribute('src')).toBe('/assets/models/behringer-deepmind12.webp');
    expect(dlg.querySelector('.abd-ubm-ficha-desc')?.textContent).toBe('Factory archive');
    expect(dlg.querySelector('.abd-ubm-ficha-tags')?.textContent).toContain('NATIVE PRO');
    expect(dlg.querySelector('[data-act="send-hw"]').disabled).toBe(true);
    expect(dlg.querySelector('[data-act="fetch-hw"]').disabled).toBe(true);

    modal.setHardwareStatus({ connected: true, deviceName: 'DeepMind 12 USB' });
    expect(dlg.querySelector('[data-act="send-hw"]').disabled).toBe(false);
    expect(dlg.querySelector('[data-act="fetch-hw"]').disabled).toBe(false);
    expect(dlg.querySelector('.abd-ubm-hw-pill.is-online')).toBeTruthy();

    dlg.querySelector('[data-act="send-hw"]').click();
    expect(onSendHw).toHaveBeenCalledWith(expect.objectContaining({ name: 'Factory A' }), expect.objectContaining({ id: 'A', writable: true }));
    dlg.querySelector('[data-act="fetch-hw"]').click();
    expect(onFetchHw).toHaveBeenCalledWith(expect.objectContaining({ id: 'A' }));

    const sel = dlg.querySelector('[data-el="hw-target"]');
    sel.value = 'ROM';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(dlg.querySelector('[data-act="send-hw"]').disabled).toBe(true);
    expect(dlg.querySelector('[data-act="fetch-hw"]').disabled).toBe(false);
    modal.close();
  });

  it('derives hardwareTargets from contract, dynamic preset categories, PRO badge, CRUD, export and drag-drop', async () => {
    const dm = resolveContractMeta({
      ...behringerDm12Contract,
      transport: { hardware: { ...behringerDm12Contract.transport.hardware, memoryTargets: [{ id: 'X', label: 'Slot X', slotOffset: 0, slotCount: 64, writable: false }] } },
    });
    expect(dm.supportsHardwareDumpRequest).toBe(true);
    expect(dm.hardwareTargets).toEqual([{ id: 'X', label: 'Slot X', slotOffset: 0, slotCount: 64, writable: false }]);

    const onExportBank = vi.fn();
    const onExportPreset = vi.fn();
    const onConvertExportSyx = vi.fn();
    const onEditPreset = vi.fn();
    const onNewBank = vi.fn();
    const onDeleteBank = vi.fn();
    const onDropFiles = vi.fn();
    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      banks: [
        {
          relPath: 'dm12/user/custom.abdbank', name: 'Custom User', origin: 'user', isBuiltIn: false,
          presets: [
            { index: 0, name: 'Sub Bass', category: 'Bass', isPro: true },
            { index: 1, name: 'Warm Pad', category: 'Pad', isPro: false },
          ],
        },
        {
          relPath: '__builtin__/factory-a', name: 'Factory A', origin: 'official', isBuiltIn: true,
          presets: [{ index: 0, name: 'Uncategorized' }],
        },
      ],
      onExportBank, onExportPreset, onConvertExportSyx, onEditPreset, onNewBank, onDeleteBank, onDropFiles,
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelectorAll('.abd-ubm-cat-bar [data-cat]').length).toBe(3);
    expect(dlg.querySelector('.abd-ubm-tag.is-pro')?.textContent).toBe('PRO');

    dlg.querySelector('[data-cat="Bass"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-preset-row .abd-ds-name').textContent).toBe('Sub Bass');

    dlg.querySelector('[data-act="preset-menu"]').click();
    expect(dlg.querySelector('[data-menu-act="export-pro"]')).toBeTruthy();
    expect(dlg.querySelector('[data-menu-act="export-classic"]')).toBeTruthy();
    dlg.querySelector('[data-menu-act="export-pro"]').click();
    expect(onExportPreset).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sub Bass', isPro: true }), 0, expect.anything());

    dlg.querySelector('[data-act="preset-menu"]').click();
    dlg.querySelector('[data-menu-act="export-classic"]').click();
    expect(onConvertExportSyx).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sub Bass' }), 0, expect.anything());

    dlg.querySelector('[data-act="preset-menu"]').click();
    dlg.querySelector('[data-menu-act="fav"]').click();
    expect(onEditPreset).toHaveBeenCalledWith(expect.objectContaining({ relPath: 'dm12/user/custom.abdbank' }), 0, { isFavorite: true });

    dlg.querySelector('[data-act="preset-menu"]').click();
    dlg.querySelector('[data-menu-act="copy"]').click();
    dlg.querySelector('[data-act="preset-menu"]').click();
    dlg.querySelector('[data-menu-act="paste"]').click();
    expect(onEditPreset).toHaveBeenCalledWith(expect.anything(), 0, expect.objectContaining({ name: 'Sub Bass' }));

    dlg.querySelector('[data-act="export-bank"]').click();
    expect(onExportBank).toHaveBeenCalledWith(expect.objectContaining({ name: 'Custom User' }), expect.any(Array));

    dlg.querySelector('[data-act="new-bank"]').click();
    expect(onNewBank).toHaveBeenCalled();

    dlg.querySelector('[data-act="delete-bank"]').click();
    expect(onDeleteBank).not.toHaveBeenCalled();
    expect(dlg.querySelector('[data-act="delete-bank"].is-danger')).toBeTruthy();
    dlg.querySelector('[data-act="delete-bank"]').click();
    expect(onDeleteBank).toHaveBeenCalledWith(expect.objectContaining({ relPath: 'dm12/user/custom.abdbank' }));

    dlg.querySelector('[data-rel="__builtin__/factory-a"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(dlg.querySelectorAll('.abd-ubm-cat-bar [data-cat]')).toHaveLength(0);
    expect(dlg.querySelector('.abd-ubm-cat-bar [data-act="toggle-fav-presets"]')).toBeTruthy();
    expect(dlg.querySelector('[data-act="delete-bank"]')).toBeNull();

    const dropEvt = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvt, 'dataTransfer', { value: { files: [{ name: 'test.syx' }] } });
    dlg.querySelector('.abd-ubm-root').dispatchEvent(dropEvt);
    await new Promise((r) => setTimeout(r, 0));
    expect(onDropFiles).toHaveBeenCalledWith([{ name: 'test.syx' }]);
    modal.close();
  });

  it('renders only real subfolder/origin pills without empty (0) pills and filters custom folders', () => {
    const modal = new UnifiedBankModal({
      modelId: 'korg-ms2000',
      banks: [
        { relPath: 'korg-ms2000/official/fac.syx', name: 'Fac', origin: 'official' },
        { relPath: 'korg-ms2000/directo_2026/live.syx', name: 'Live Set', origin: 'directo_2026' },
      ],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('[data-origin="commercial"]')).toBeNull();
    expect(dlg.querySelector('[data-origin="community"]')).toBeNull();
    expect(dlg.querySelector('[data-origin="tapes"]')).toBeNull();
    const customChip = dlg.querySelector('[data-origin="directo_2026"]');
    expect(customChip?.textContent).toBe('directo_2026 (1)');
    customChip.click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title')?.textContent).toBe('Live Set');
    modal.close();
  });

  it('detectHardwareStatus falls back to WebMidiDiscovery when host bridge is disconnected and useWebMidiFallback is true', async () => {
    const res = await detectHardwareStatus({
      modelIds: ['behringer-deepmind12'],
      getHardwareStatus: () => ({ connected: false, deviceName: '' }),
      useWebMidiFallback: true,
      discoveryFactory: () => ({
        scan: vi.fn(async () => [{ hardwareId: 'behringer_deepmind12', portName: 'DeepMind12 USB' }]),
        dispose: vi.fn(),
      }),
    });
    expect(res).toEqual({ connected: true, deviceName: 'DeepMind12 USB' });
  });

  it('WebMidiDiscovery with injected synth contract detects only that synth and ignores unrelated hardware', async () => {
    const discIn = { id: 'i1', name: 'DeepMind12 In', onmidimessage: null };
    const unrelatedIn = { id: 'i2', name: 'Roland MC-303 Port', onmidimessage: null };
    const discOut = {
      id: 'o1', name: 'DeepMind12 Out',
      send: () => {
        // Send both an unrelated MC-303 reply and a DeepMind 12 reply
        unrelatedIn.onmidimessage?.({ data: new Uint8Array([0xf0, 0x7e, 0x10, 0x06, 0x02, 0x41, 0x46, 0x00, 0x00, 0xf7]) });
        discIn.onmidimessage?.({ data: new Uint8Array([0xf0, 0x7e, 0x00, 0x06, 0x02, 0x00, 0x20, 0x32, 0x20, 0x00, 0x00, 0x00, 0xf7]) });
      },
    };
    const disc = createWebMidiDiscovery({
      contracts: [behringerDm12Contract],
      requestAccess: async () => ({ inputs: new Map([['i1', discIn], ['i2', unrelatedIn]]), outputs: new Map([['o1', discOut]]) }),
    });
    const found = await disc.scan(20);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ hardwareId: 'behringer-deepmind12', isSysExVerified: true });
    disc.dispose();
  });

  it('renders inline SVG stars, toggles per-preset favorite, and filters Favorites for banks & presets', async () => {
    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      banks: [
        {
          relPath: 'dm12/user/b1.abdbank', name: 'Bank One', origin: 'user',
          presets: [
            { index: 0, name: 'Preset A' },
            { index: 1, name: 'Preset B' },
          ],
        },
        { relPath: 'dm12/user/b2.abdbank', name: 'Bank Two', origin: 'user', presets: [] },
      ],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelectorAll('.abd-ubm-bank-row .abd-ubm-star')).toHaveLength(2);
    expect(dlg.querySelectorAll('.abd-ubm-preset-row .abd-ubm-star')).toHaveLength(2);

    dlg.querySelector('[data-act="fav"][data-rel="dm12/user/b2.abdbank"]').click();
    dlg.querySelector('[data-act="toggle-fav-banks"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title')?.textContent).toBe('Bank Two');

    dlg.querySelector('[data-origin="all"]').click();
    dlg.querySelector('[data-rel="dm12/user/b1.abdbank"]').click();
    await new Promise((r) => setTimeout(r, 0));
    dlg.querySelector('[data-act="fav-preset"][data-preset-idx="1"]').click();
    dlg.querySelector('[data-act="toggle-fav-presets"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-preset-row .abd-ds-name')?.textContent).toBe('Preset B');
    modal.close();
  });

  it('exposes Tools modal and records Undo/Redo steps when renaming a user preset', async () => {
    let slotName = 'Old Lead';
    const onEditPreset = vi.fn(async (_bank, _idx, patch) => {
      if (patch.name) slotName = patch.name;
    });
    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      getBankPresets: () => [{ index: 0, name: slotName, category: 'Lead', rawData: new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0xf7]) }],
      banks: [{ relPath: 'dm12/user/live.abdbank', name: 'Live Bank', origin: 'user', isBuiltIn: false }],
      onEditPreset,
    });
    modal.open();
    await new Promise((r) => setTimeout(r, 0));
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('[data-act="bank-tools"]')).toBeTruthy();
    expect(dlg.querySelector('[data-act="undo"]').disabled).toBe(true);
    expect(dlg.querySelector('[data-act="redo"]').disabled).toBe(true);

    dlg.querySelector('[data-act="preset-menu"]').click();
    expect(dlg.querySelector('[data-menu-act="inspect-hex"]')).toBeTruthy();
    dlg.querySelector('[data-menu-act="rename"]').click();
    const promptInput = document.querySelector('[data-el="prompt-input"]');
    promptInput.value = 'Acid Lead';
    document.querySelector('[data-el="prompt-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    expect(slotName).toBe('Acid Lead');
    expect(dlg.querySelector('[data-act="undo"]').disabled).toBe(false);

    dlg.querySelector('[data-act="undo"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(slotName).toBe('Old Lead');
    expect(dlg.querySelector('[data-act="redo"]').disabled).toBe(false);

    dlg.querySelector('[data-act="redo"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(slotName).toBe('Acid Lead');
    modal.close();
  });

  it('renders Brand > Model hierarchy bar with brand logos and filters banks transversally', () => {
    const modal = new UnifiedBankModal({
      modelCatalog: [
        { modelId: 'abd-abyssmind-pro', brand: 'ABDSynths', modelName: 'ABDEep', modelCoverUrl: '/assets/abdeep.webp' },
        { modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12', brandLogoUrl: '/assets/behringer.svg', modelCoverUrl: '/assets/dm12.webp' },
      ],
      banks: [
        { relPath: 'ABDSynths/ABDEep/Banks/User/pro.abdbank', name: 'Pro Custom', modelId: 'abd-abyssmind-pro', brand: 'ABDSynths', modelName: 'ABDEep', origin: 'User' },
        { relPath: 'Behringer/DeepMind 12/Banks/Factory/fac.abdbank', name: 'DM12 Factory', modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12', origin: 'Factory' },
      ],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('.abd-ubm-hierarchy .abd-ubm-brand-logo')?.getAttribute('src')).toBe('/assets/behringer.svg');
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(2);

    dlg.querySelector('[data-brand="ABDSynths"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title')?.textContent).toBe('Pro Custom');
    expect(dlg.querySelector('[data-model-filter="behringer-deepmind12"]')).toBeNull();

    dlg.querySelector('[data-brand="all"]').click();
    dlg.querySelector('[data-model-filter="behringer-deepmind12"]').click();
    expect(dlg.querySelectorAll('.abd-ubm-bank-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-card-title')?.textContent).toBe('DM12 Factory');
    modal.close();
  });

  it('openPresetHexModal analyzes SysEx header, edits byte on focusout and saves updated Uint8Array', async () => {
    const onSaveBytes = vi.fn();
    const syx = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0x10, 0xf7]);
    const dlg = openPresetHexModal({
      preset: { slotLabel: 'A001', name: 'Lead' },
      slotIdx: 0,
      bank: { name: 'User A' },
      bytes: syx,
      contracts: [behringerDm12Contract],
      canEdit: true,
      onSaveBytes,
      L: getUnifiedBankLabels('en'),
    });
    expect(dlg.body.querySelector('.abd-ubm-ficha-tags')?.textContent).toContain('Behringer DeepMind 12');
    expect(dlg.body.querySelector('[data-act="save-hex"]').disabled).toBe(true);

    const cell = dlg.body.querySelector('[data-offset="7"]');
    cell.textContent = '2A';
    cell.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

    expect(dlg.body.querySelector('[data-act="save-hex"]').disabled).toBe(false);
    dlg.body.querySelector('[data-act="save-hex"]').click();
    await new Promise((r) => setTimeout(r, 0));

    expect(onSaveBytes).toHaveBeenCalledTimes(1);
    expect(Array.from(onSaveBytes.mock.calls[0][0])).toEqual([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0x2a, 0xf7]);
    dlg.close();
  });

  it('openBankToolsModal scans cross-bank duplicates and transfers presets to user target bank', async () => {
    const onScanCross = vi.fn(async () => [{
      fingerprint: 'abc',
      isCrossBank: true,
      occurrences: [
        { bankRel: 'src', bankName: 'Src', slotIdx: 0, name: 'Sub Bass' },
        { bankRel: 'dst', bankName: 'Dst', slotIdx: 3, name: 'Sub Bass Copy' },
      ],
    }]);
    const onTransfer = vi.fn(async ({ selectedIndices }) => selectedIndices.length);
    const dlg = openBankToolsModal({
      bank: { relPath: 'src', name: 'Src', modelId: 'korg-ms2000', isBuiltIn: true },
      presets: [{ index: 0, name: 'Sub Bass' }, { index: 1, name: 'Lead 2' }],
      allBanks: [
        { relPath: 'src', name: 'Src', isBuiltIn: true },
        { relPath: 'dst', name: 'Dst', isBuiltIn: false },
      ],
      onScanCrossBankDuplicates: onScanCross,
      onTransferPresets: onTransfer,
      L: getUnifiedBankLabels('en'),
    });

    dlg.body.querySelector('[data-tab="duplicates"]').click();
    await new Promise((r) => setTimeout(r, 10));
    dlg.body.querySelector('[data-act="scan-cross-dups"]').click();
    await new Promise((r) => setTimeout(r, 10));
    expect(onScanCross).toHaveBeenCalledTimes(1);
    expect(dlg.body.textContent).toContain('Sub Bass Copy');

    dlg.body.querySelector('[data-tab="transfer"]').click();
    dlg.body.querySelector('[data-act="run-transfer"]').click();
    await new Promise((r) => setTimeout(r, 10));
    expect(onTransfer).toHaveBeenCalledWith(expect.objectContaining({
      targetBank: expect.objectContaining({ relPath: 'dst' }),
      selectedIndices: [0, 1],
      mode: 'copy',
      targetOffset: 0,
    }));
    dlg.close();
  });

  it('openPresetParamsModal renders schema + native params, filters search and saves edited params', async () => {
    const onSaveParams = vi.fn();
    const schema = {
      getTable: () => [{ id: 'cutoff', name: 'VCF Cutoff', section: 'Filter', value: 0.5, displayValue: '50.0%' }],
    };
    const dlg = openPresetParamsModal({
      preset: { slotLabel: 'A001', name: 'Acid', patchData: { params: { vcf_model: 1 } } },
      slotIdx: 0,
      bank: { name: 'User A', isBuiltIn: false },
      bytes: new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0xf7]),
      parameterSchema: schema,
      canEdit: true,
      onSaveParams,
      L: getUnifiedBankLabels('en'),
    });
    expect(dlg.body.textContent).toContain('VCF Cutoff');
    expect(dlg.body.textContent).toContain('vcf_model');

    const inp = dlg.body.querySelector('[data-pid="vcf_model"]');
    inp.value = '2';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    dlg.body.querySelector('[data-act="save-params"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onSaveParams).toHaveBeenCalledWith(expect.objectContaining({ params: { vcf_model: 2 } }));
    dlg.close();
  });

  it('openHardwareMidiModal lists ports, sends Identity Inquiry and saves live captured SysEx', async () => {
    let rxCb = null;
    const sendRaw = vi.fn();
    const dispose = vi.fn();
    const onReceiveSysex = vi.fn();
    const dlg = await openHardwareMidiModal({
      contracts: [behringerDm12Contract],
      midiServiceFactory: () => ({
        init: async () => true,
        getInputs: () => [{ portIndex: 1, name: 'DeepMind12 In' }],
        getOutputs: () => [{ portIndex: 1, name: 'DeepMind12 Out' }],
        onDeviceChange: () => () => {},
        onMidiInput: (cb) => { rxCb = cb; return () => {}; },
        sendRaw,
        dispose,
      }),
      onReceiveSysex,
      L: getUnifiedBankLabels('en'),
    });

    dlg.body.querySelector('[data-act="send-inquiry"]').click();
    expect(sendRaw).toHaveBeenCalledWith(1, new Uint8Array([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]));

    dlg.body.querySelector('[data-act="toggle-listen"]').click();
    const syx = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0x15, 0xf7]);
    rxCb(1, syx);
    expect(dlg.body.textContent).toContain('Behringer DeepMind 12');

    dlg.body.querySelector('[data-save-idx="0"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onReceiveSysex).toHaveBeenCalledWith(syx, expect.objectContaining({ matchedModelId: 'behringer-deepmind12' }));
    dlg.close();
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('displays N/max preset capacity from contract programsPerBank and caps bank transfers to slotLimit', async () => {
    const edited = [];
    const srcBank = {
      relPath: 'casio/user/src.abdbank', name: 'Source 20', modelId: 'casio-cz101', isBuiltIn: false,
      presets: Array.from({ length: 20 }, (_, i) => ({ index: i, name: `Patch ${i + 1}` })),
    };
    const dstBank = {
      relPath: 'casio/user/dst.abdbank', name: 'Target 16', modelId: 'casio-cz101', isBuiltIn: false, slotLimit: 16,
      presets: Array.from({ length: 16 }, (_, i) => ({ index: i, name: `Init ${i + 1}` })),
    };
    const modal = new UnifiedBankModal({
      modelId: 'casio-cz101',
      bankSlotLimit: 16,
      banks: [srcBank, dstBank],
      onEditPreset: vi.fn(async (_b, idx) => { edited.push(idx); }),
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('.abd-ubm-ficha-meta')?.textContent).toContain('(20/16');

    dlg.querySelector('[data-act="bank-tools"]').click();
    const toolsDlg = document.querySelector('[id^="abd-bank-tools-"]');
    toolsDlg.querySelector('[data-tab="transfer"]').click();
    toolsDlg.querySelector('[data-act="run-transfer"]').click();
    await new Promise((r) => setTimeout(r, 15));

    expect(edited).toHaveLength(16);
    expect(edited[15]).toBe(15);
    toolsDlg.close?.();
    modal.close();
  });

  it('uses generic Export label and hides Inspect Hex for native banks without SysEx bytes', () => {
    const modal = new UnifiedBankModal({
      modelId: 'abd-modular',
      banks: [{
        relPath: '__builtin__/ksoloti', name: 'Ksoloti', modelId: 'abd-modular', presetFormat: 'native', isBuiltIn: true,
        presets: [{ index: 0, slotLabel: '001', name: 'Organ Bell', isPro: false, patchData: { modules: [] } }],
      }],
      onExportPreset: vi.fn(),
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    dlg.querySelector('[data-act="preset-menu"]').click();
    const menuText = dlg.querySelector('.abd-ubm-menu')?.textContent || '';
    expect(menuText).toContain('Export');
    expect(menuText).not.toContain('.syx');
    expect(menuText).not.toContain('Inspect Hex');
    modal.close();
  });

  it('enforces requireWorkspace gate, matches bankSlotLimit by selected modelId, and hides synth buttons in Standalone Tree View', async () => {
    const onOpenSettings = vi.fn();
    const modal = new UnifiedBankModal({
      modelId: 'multi',
      requireWorkspace: true,
      workspaceReady: false,
      useTreeView: true,
      onOpenSettings,
      hardwareContracts: [
        { modelId: 'casio-cz101', programsPerBank: 16 },
        { modelId: 'behringer-deepmind12', programsPerBank: 128 },
      ],
      modelCatalog: [
        { modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12', brandLogoUrl: '/w.svg', brandLogoLightUrl: '/b.svg' },
        { modelId: 'casio-cz101', brand: 'Casio', modelName: 'CZ-101' },
      ],
      banks: [{
        relPath: 'Behringer/DeepMind 12/Banks/User/u.abdbank', name: 'DM12 User', modelId: 'behringer-deepmind12',
        brand: 'Behringer', modelName: 'DeepMind 12', origin: 'user',
        presets: Array.from({ length: 10 }, (_, i) => ({ index: i, name: `P${i}` })),
      }],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    expect(dlg.querySelector('.abd-ubm-gate')).not.toBeNull();
    dlg.querySelector('[data-act="open-settings"]').click();
    expect(onOpenSettings).toHaveBeenCalledTimes(1);

    modal.setWorkspaceReady(true);
    expect(dlg.querySelector('.abd-ubm-gate')).toBeNull();
    expect(dlg.querySelector('.abd-ubm-model-card')?.dataset.modelCard).toBe('behringer-deepmind12');
    dlg.querySelector('.abd-ubm-bank-row').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(dlg.querySelector('.abd-ubm-ficha-meta')?.textContent).toContain('(10/128');
    expect(dlg.querySelector('[data-act="save"]')).toBeNull();
    expect(dlg.querySelector('[data-act="send-bank"]')).toBeNull();
    expect(dlg.querySelector('[data-act="load-preset"]')).toBeNull();
    expect(dlg.querySelector('[data-model-filter="behringer-deepmind12"]')).not.toBeNull();
    expect(dlg.querySelector('[data-model-filter="casio-cz101"]')).toBeNull();
    dlg.querySelector('[data-act="toggle-all-models"]').click();
    expect(dlg.querySelector('[data-model-filter="casio-cz101"]')).not.toBeNull();
    modal.close();
  });

  it('routes + New Bank contextually across root (brands accordion), locked brand (models only), and model (direct create)', async () => {
    const created = [];
    const modal = new UnifiedBankModal({
      modelId: 'multi',
      useTreeView: true,
      hardwareContracts: [
        { modelId: 'behringer-deepmind12', programsPerBank: 128 },
        { modelId: 'behringer-pro800', programsPerBank: 400 },
        { modelId: 'casio-cz101', programsPerBank: 16 },
      ],
      modelCatalog: [
        { modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12' },
        { modelId: 'behringer-pro800', brand: 'Behringer', modelName: 'Pro-800' },
        { modelId: 'casio-cz101', brand: 'Casio', modelName: 'CZ-101' },
      ],
      banks: [
        { relPath: 'Behringer/DeepMind 12/Banks/User/a.abdbank', name: 'DM12 A', modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12', origin: 'user' },
        { relPath: 'Casio/CZ-101/Banks/User/c.abdbank', name: 'CZ A', modelId: 'casio-cz101', brand: 'Casio', modelName: 'CZ-101', origin: 'user' },
      ],
      onNewBank: vi.fn(async (p) => { created.push(p); }),
    });
    modal.open();
    const dlg = modal.dialog.dialog;

    // Case 1: Root (All) -> modal opens with brand accordions
    dlg.querySelector('[data-act="new-bank"]').click();
    let nbDlg = document.querySelector('[id^="abd-new-bank-"]');
    expect(nbDlg).not.toBeNull();
    expect(nbDlg.querySelectorAll('details.abd-ubm-tree-brand')).toHaveLength(2);
    nbDlg.querySelector('[data-act="cancel"]').click();

    // Case 2: Inside Brand (Behringer) -> modal opens with NO brand accordions, only Behringer models
    dlg.querySelector('[data-brand="Behringer"]').click();
    dlg.querySelector('[data-act="new-bank"]').click();
    nbDlg = document.querySelector('[id^="abd-new-bank-"]');
    expect(nbDlg.querySelectorAll('details.abd-ubm-tree-brand')).toHaveLength(0);
    expect(nbDlg.querySelectorAll('[data-nb-model]')).toHaveLength(2);
    nbDlg.querySelector('[data-nb-model="behringer-pro800"]').click();
    nbDlg.querySelector('[data-el="nb-name"]').value = 'My Pro Bank';
    nbDlg.querySelector('[data-el="nb-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(created[0]).toEqual(expect.objectContaining({ modelId: 'behringer-pro800', name: 'My Pro Bank' }));

    // Case 3: Inside specific Model -> creates directly with zero modal
    dlg.querySelector('.abd-ubm-model-card[data-model-card="behringer-deepmind12"]').click();
    dlg.querySelector('[data-act="new-bank"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelector('[id^="abd-new-bank-"]')).toBeNull();
    expect(created[1]).toEqual({ modelId: 'behringer-deepmind12' });
    modal.close();
  });
});
