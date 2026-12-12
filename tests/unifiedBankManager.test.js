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
import { buildModelCatalogFromContracts } from '../Components/BankManager/contractBankHelper.js';
import { openPresetHexModal } from '../Components/BankManager/presetHexModal.js';
import { openBankToolsModal } from '../Components/BankManager/bankToolsModal.js';
import { openPresetParamsModal } from '../Components/BankManager/presetParamsModal.js';
import { openHardwareMidiModal } from '../Components/BankManager/hardwareMidiModal.js';
import { parseClipboardHexBytes } from '../Components/BankManager/bankShortcuts.js';
import { buildPresetComparison, comparisonToCsv } from '../Components/BankManager/presetCompareModal.js';
import { openHardwareTransferModal } from '../Components/BankManager/hardwareTransferModal.js';
import { openWorkspaceBackupModal } from '../Components/BankManager/workspaceBackupModal.js';
import { getContractParameterSchema } from '../Code/BankManager/Core/contractParameterCodec.js';
import { openHardwareSpecsModal } from '../Components/BankManager/hardwareSpecsModal.js';
import { openPresetDetailModal } from '../Components/BankManager/presetDetailModal.js';
import { openWorkspaceMigrationModal } from '../Components/BankManager/workspaceMigrationModal.js';
import { openBankExportMenu } from '../Components/BankManager/bankExportMenu.js';
import { openBrandModelModal } from '../Components/BankManager/brandModelModal.js';
import { openSpecsForView } from '../Components/BankManager/unifiedBankExtraActions.js';
import { collectExistingCovers } from '../Components/BankManager/existingCoversGallery.js';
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

  it('BankPropertiesModal edits tags[], cover and downloads attached source/ originals without raw JSON', async () => {
    const onSave = vi.fn();
    const onDownloadSource = vi.fn();
    const dlg = openBankPropertiesModal({
      bank: {
        name: 'Old Bank', modelId: 'korg-ms2000', origin: 'user', tags: ['acid'], coverDataUrl: 'data:image/webp;base64,AAA',
        revision: 1, contentHash: 'abc123456789', baseContentHash: 'abc123456789',
        sources: [{ fileName: 'a-b init bank.syx', sizeBytes: 68352 }, { fileName: 'a-b init bank.mid', sizeBytes: 69146 }],
      },
      locale: 'es',
      onSave,
      onDownloadSource,
    });
    dlg.body.querySelector('[data-dl-source="a-b init bank.mid"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onDownloadSource).toHaveBeenCalledWith('a-b init bank.mid', expect.objectContaining({ name: 'Old Bank' }));

    const tagInput = dlg.body.querySelector('[data-el="tag-input"]');
    tagInput.value = 'leads';
    tagInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    dlg.body.querySelector('[data-add-tag="pads"]').click();

    dlg.body.querySelector('[data-rm-tag="acid"]').click();
    dlg.body.querySelector('[name="displayName"]').value = 'New Acid Bank';
    dlg.body.querySelector('[name="libraryName"]').value = 'My Pack';
    dlg.body.querySelector('[name="source"]').value = 'Imported from hardware';
    dlg.body.querySelector('[name="license"]').value = 'Freeware';
    dlg.body.querySelector('[name="firmwareCompatible"]').value = 'OS 4.9';
    dlg.body.querySelector('[name="knownIssues"]').value = 'Minor clip on Ch2';
    dlg.body.querySelector('[name="notes"]').value = 'Bank notes';
    dlg.body.querySelector('[data-el="form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await new Promise((r) => setTimeout(r, 0));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'New Acid Bank',
        libraryName: 'My Pack',
        source: 'Imported from hardware',
        license: 'Freeware',
        firmwareCompatible: 'OS 4.9',
        knownIssues: 'Minor clip on Ch2',
        notes: 'Bank notes',
        tags: ['leads', 'pads'],
        moveFile: true,
      }),
      expect.anything(),
    );
  });

  it('buildModelCatalogFromContracts skips unresolved bare thumbnail names and runtime error swaps broken <img> for SVG', () => {
    const cat = buildModelCatalogFromContracts([
      { modelId: 'access-virus-b', displayName: 'Virus B', manufacturer: 'Access Music', thumbnail: 'access-virus-b.webp' },
      { modelId: 'behringer-deepmind12', displayName: 'DM12', manufacturer: 'Behringer', thumbnail: '/assets/dm12.webp' },
    ]);
    expect(cat[0].modelCoverUrl).toBe('');
    expect(cat[1].modelCoverUrl).toBe('/assets/dm12.webp');

    const modal = new UnifiedBankModal({
      modelId: 'access-virus-b',
      banks: [{ relPath: 'x.syx', name: 'Broken Test', modelId: 'access-virus-b', origin: 'user', coverDataUrl: 'http://invalid/404.webp' }],
    });
    modal.open();
    const img = modal.dialog.dialog.querySelector('.abd-ubm-bank-thumb img');
    expect(img).toBeTruthy();
    img.dispatchEvent(new Event('error'));
    expect(modal.dialog.dialog.querySelector('.abd-ubm-bank-thumb img')).toBeNull();
    expect(modal.dialog.dialog.querySelector('.abd-ubm-bank-thumb .abd-ubm-thumb-icon svg')).toBeTruthy();
    modal.close();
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

  it('openHardwareSpecsModal, openPresetDetailModal and Export JSON in Statistics work properly', async () => {
    const L = getUnifiedBankLabels('en');
    const specsDlg = openHardwareSpecsModal({ modelId: 'korg-ms2000', contract: korgMs2000Contract, locale: 'en' });
    expect(specsDlg.dialog.textContent).toContain('16-step × 3-track Mod Sequencer');
    expect(specsDlg.dialog.querySelector('a[href*="korg.com"]')).toBeTruthy();
    specsDlg.close();

    const onSave = vi.fn();
    const onDelete = vi.fn();
    const detDlg = openPresetDetailModal({
      preset: { slotLabel: 'A001', name: 'Bass 1', category: 'Bass', author: 'AJ', notes: 'Warm', isFavorite: false },
      slotIdx: 0, bank: { name: 'Test Bank' }, categories: ['Bass', 'Lead'],
      canEdit: true, hasHex: true, hasParams: false, hasDelete: true,
      onSave, onDelete, L,
    });
    detDlg.body.querySelector('[name="author"]').value = 'ABDSynths';
    detDlg.body.querySelector('[name="notes"]').value = 'Updated notes';
    detDlg.body.querySelector('[data-act="pd-fav"]').click();
    detDlg.body.querySelector('[data-el="pd-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Bass 1', category: 'Bass', author: 'ABDSynths', notes: 'Updated notes', isFavorite: true,
    }));

    const detDlg2 = openPresetDetailModal({
      preset: { name: 'Slot 2' }, slotIdx: 1, bank: { name: 'Test Bank' },
      canEdit: true, hasDelete: true, onDelete, L,
    });
    detDlg2.body.querySelector('[data-act="pd-del"]').click();
    expect(onDelete).not.toHaveBeenCalled();
    detDlg2.body.querySelector('[data-act="pd-del"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onDelete).toHaveBeenCalledTimes(1);

    const toolsDlg = openBankToolsModal({
      bank: { name: 'MS Bank', modelId: 'korg-ms2000' },
      presets: [{ index: 0, name: 'Init 1', category: 'Bass' }],
      contract: korgMs2000Contract,
      L,
    });
    expect(toolsDlg.body.querySelector('[data-act="export-stats-json"]')).toBeTruthy();
    toolsDlg.close();
  });

  it('openWorkspaceMigrationModal groups banks, switches mode and invokes onMigrate / onStartFresh', async () => {
    const onMigrate = vi.fn();
    const onStartFresh = vi.fn();
    const migDlg = openWorkspaceMigrationModal({
      fromDir: 'C:/Old', toDir: 'C:/New', locale: 'es',
      banks: [
        { relPath: 'Access Music/Virus/Banks/User/a.abdbank', name: 'Bank A', brand: 'Access Music', modelName: 'Virus', origin: 'user' },
        { relPath: 'Korg/MS2000/Banks/User/b.abdbank', name: 'Bank B', brand: 'Korg', modelName: 'MS2000', origin: 'user' },
      ],
      onMigrate, onStartFresh,
    });
    migDlg.body.querySelector('[data-act="mig-none"]').click();
    migDlg.body.querySelectorAll('[data-mig-rel]')[0].checked = true;
    migDlg.body.querySelector('[data-el="mig-mode"]').value = 'move';
    migDlg.body.querySelector('[data-act="mig-run"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onMigrate).toHaveBeenCalledWith({ relPaths: ['Access Music/Virus/Banks/User/a.abdbank'], mode: 'move' });

    const freshDlg = openWorkspaceMigrationModal({
      fromDir: 'C:/Old', toDir: 'C:/New', banks: [{ relPath: 'a.abdbank', name: 'A' }], onStartFresh,
    });
    freshDlg.body.querySelector('[data-act="mig-fresh"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onStartFresh).toHaveBeenCalledTimes(1);
  });

  it('openBankExportMenu lists .abdbank, all attached sources[], generated .syx/.mid/.csv and restore when modified', async () => {
    const onExportAbdbank = vi.fn();
    const onDownloadSource = vi.fn();
    const onExportSyx = vi.fn();
    const onExportMid = vi.fn();
    const onExportCsv = vi.fn();
    const onRestoreOriginal = vi.fn();
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    const bank = {
      relPath: 'Access Music/Virus/Banks/User/init.abdbank',
      name: 'a-b init bank',
      contentHash: 'hash-edited',
      baseContentHash: 'hash-orig',
      sources: [{ fileName: 'a-b init bank.syx' }, { fileName: 'a-b init bank.mid' }],
    };
    const presets = [{ index: 0, name: 'Init 1', rawData: new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0xf7]) }];
    const menu = openBankExportMenu({
      anchorEl: anchor, bank, presets, L: getUnifiedBankLabels('en'),
      onExportAbdbank, onDownloadSource, onExportSyx, onExportMid, onExportCsv, onRestoreOriginal,
    });
    const labels = Array.from(menu.querySelectorAll('.abd-ubm-menu-item')).map((n) => n.textContent);
    expect(labels).toContain('Download original: a-b init bank.syx');
    expect(labels).toContain('Download original: a-b init bank.mid');
    expect(labels).toContain('Restore from original source');

    menu.querySelector('[data-bank-exp="src:a-b init bank.mid"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onDownloadSource).toHaveBeenCalledWith('a-b init bank.mid');

    const menu2 = openBankExportMenu({
      anchorEl: anchor, bank, presets, L: getUnifiedBankLabels('en'),
      onExportAbdbank, onDownloadSource, onExportSyx, onExportMid, onExportCsv, onRestoreOriginal,
    });
    menu2.querySelector('[data-bank-exp="restore"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(onRestoreOriginal).toHaveBeenCalledTimes(1);
  });

  it('collectExistingCovers deduplicates covers, orders sameModel > sameBrand > other, and selects in BankPropertiesModal', async () => {
    const imgModel = 'data:image/webp;base64,AAAA';
    const imgBrand = 'data:image/webp;base64,BBBB';
    const imgOther = 'data:image/webp;base64,CCCC';
    const banks = [
      { name: 'Other 1', modelId: 'roland-juno60', brand: 'Roland', coverHash: 'hO', coverDataUrl: imgOther },
      { name: 'Brand 1', modelId: 'korg-microkorg', brand: 'Korg', coverHash: 'hB', coverDataUrl: imgBrand },
      { name: 'Model A', modelId: 'korg-ms2000', brand: 'Korg', coverHash: 'hM', coverDataUrl: imgModel },
      { name: 'Model B (same hash)', modelId: 'korg-ms2000', brand: 'Korg', coverHash: 'hM', coverDataUrl: imgModel },
    ];
    const res = collectExistingCovers(banks, { modelId: 'korg-ms2000', brand: 'Korg' });
    expect(res.total).toBe(3);
    expect(res.groups.map((g) => g.id)).toEqual(['sameModel', 'sameBrand', 'other']);
    expect(res.groups[0].items[0].count).toBe(2);

    const onSave = vi.fn();
    const dlg = openBankPropertiesModal({
      bank: { name: 'Target', modelId: 'korg-ms2000', brand: 'Korg', origin: 'user' },
      existingBanks: banks,
      locale: 'es',
      onSave,
    });
    const toggle = dlg.body.querySelector('[data-act="toggle-existing-covers"]');
    expect(toggle.textContent).toContain('(3)');
    toggle.click();
    const titles = Array.from(dlg.body.querySelectorAll('.abd-ubm-cover-group-title')).map((n) => n.textContent);
    expect(titles).toEqual(['Mismo equipo', 'Mismo fabricante', 'Otros bancos']);

    dlg.body.querySelector('[data-pick-cover="hB"]').click();
    expect(dlg.body.querySelector('[data-el="cover-prev"]').getAttribute('src')).toBe(imgBrand);
    dlg.body.querySelector('[data-el="form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ coverDataUrl: imgBrand }), expect.anything());
  });

  it('openBrandModelModal edits brand logos and creates custom models with existing CAS covers', async () => {
    const imgModel = 'data:image/webp;base64,AAAA';
    const onSaveModel = vi.fn();
    const dlgM = openBrandModelModal({
      mode: 'new-model',
      brands: ['Clavia', 'Korg'],
      existingBanks: [{ name: 'B1', modelId: 'korg-ms2000', brand: 'Korg', coverHash: 'hM', coverDataUrl: imgModel }],
      locale: 'es',
      onSave: onSaveModel,
    });
    dlgM.body.querySelector('[name="brand"]').value = 'Clavia';
    dlgM.body.querySelector('[name="modelName"]').value = 'Nord Lead 2';
    dlgM.body.querySelector('[name="bankCapacity"]').value = '99';
    dlgM.body.querySelector('[data-act="toggle-gallery"]').click();
    dlgM.body.querySelector('[data-pick-cover="hM"]').click();
    dlgM.body.querySelector('[data-el="bm-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(onSaveModel).toHaveBeenCalledWith(expect.objectContaining({
      brand: 'Clavia', modelId: '', modelName: 'Nord Lead 2', bankCapacity: 99, coverDataUrl: imgModel, custom: true,
    }));

    const onSaveBrand = vi.fn();
    const dlgB = openBrandModelModal({
      mode: 'edit-brand',
      brand: 'Access Music',
      model: { brand: 'Access Music', brandLogoUrl: 'data:image/svg+xml;base64,PHN2Zy8+' },
      locale: 'es',
      onSave: onSaveBrand,
    });
    dlgB.body.querySelector('[data-el="bm-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(onSaveBrand).toHaveBeenCalledWith({
      brand: 'Access Music', logoDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+', logoLightDataUrl: '',
    });
  });

  it('openBrandModelModal submits base-contract fields for custom models, locks official contract fields, and opens Specs for custom models', async () => {
    const onSaveCustom = vi.fn();
    const dlgCustom = openBrandModelModal({
      mode: 'new-model',
      brands: ['Sequential'],
      locale: 'en',
      onSave: onSaveCustom,
    });
    dlgCustom.body.querySelector('[name="brand"]').value = 'Sequential';
    dlgCustom.body.querySelector('[name="modelName"]').value = 'Prophet Rev2';
    dlgCustom.body.querySelector('[name="banksCount"]').value = '8';
    dlgCustom.body.querySelector('[name="bankCapacity"]').value = '128';
    dlgCustom.body.querySelector('[name="sysexHeader"]').value = '01 2F';
    dlgCustom.body.querySelector('[name="specYear"]').value = '2017';
    dlgCustom.body.querySelector('[name="specType"]').value = 'Polyphonic Analog';
    dlgCustom.body.querySelector('[name="specSynthesis"]').value = 'DCO Analog';
    dlgCustom.body.querySelector('[name="specPolyphony"]').value = '16 voices';
    dlgCustom.body.querySelector('[name="specManualUrl"]').value = 'https://sequential.com/rev2.pdf';
    dlgCustom.body.querySelector('[name="specNotes"]').value = 'Custom user synth';
    dlgCustom.body.querySelector('[data-el="bm-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(onSaveCustom).toHaveBeenCalledWith(expect.objectContaining({
      brand: 'Sequential',
      modelName: 'Prophet Rev2',
      banksCount: 8,
      programsPerBank: 128,
      bankCapacity: 128,
      sysexHeader: '01 2F',
      custom: true,
      hardwareSpecs: {
        year: '2017',
        type: 'Polyphonic Analog',
        synthesis: 'DCO Analog',
        polyphony: '16 voices',
        notes: 'Custom user synth',
        links: { manual: 'https://sequential.com/rev2.pdf' },
      },
    }));

    const dlgOfficial = openBrandModelModal({
      mode: 'edit-model',
      brand: 'Korg',
      model: { modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' },
      contract: korgMs2000Contract,
      locale: 'en',
      onSave: vi.fn(),
    });
    expect(dlgOfficial.body.querySelector('[name="banksCount"]').disabled).toBe(true);
    expect(dlgOfficial.body.querySelector('[name="bankCapacity"]').disabled).toBe(true);
    expect(dlgOfficial.body.querySelector('[name="sysexHeader"]').disabled).toBe(true);
    expect(dlgOfficial.body.querySelector('.abd-ubm-hint')).toBeTruthy();
    dlgOfficial.close();

    const specsDlg = openSpecsForView({
      state: { activeModel: 'custom-sequential-prophet-rev2' },
      options: {
        locale: 'en',
        hardwareContracts: [],
        modelCatalog: [{
          modelId: 'custom-sequential-prophet-rev2',
          brand: 'Sequential',
          modelName: 'Prophet Rev2',
          banksCount: 8,
          programsPerBank: 128,
          bankCapacity: 128,
          hardwareSpecs: {
            synthesis: 'DCO Analog',
            polyphony: '16',
            notes: 'Custom user synth',
            links: { manual: 'https://sequential.com/rev2.pdf' },
          },
        }],
      },
      getSelectedBank: () => null,
    });
    expect(specsDlg).toBeTruthy();
    expect(specsDlg.dialog.textContent).toContain('DCO Analog');
    expect(specsDlg.dialog.textContent).toContain('Custom user synth');
    expect(specsDlg.dialog.querySelector('a[href="https://sequential.com/rev2.pdf"]')).toBeTruthy();
    specsDlg.close();
  });

  it('renders 3-level collapsible Brand > Model > Bank tree with name-only leaves, auto-fits width, collapses, and drags splitter', () => {
    const mModal = new UnifiedBankModal({
      modelId: 'multi',
      useTreeView: true,
      modelCatalog: [
        { modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12' },
        { modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' },
      ],
      banks: [
        { relPath: 'Behringer/DeepMind 12/Banks/User/dm.abdbank', name: 'DM User Very Long Synth Preset Bank Name Alpha', modelId: 'behringer-deepmind12', brand: 'Behringer', modelName: 'DeepMind 12', origin: 'user' },
        { relPath: 'Korg/MS2000/Banks/User/ms.abdbank', name: 'MS User', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user' },
      ],
    });
    mModal.open();
    const mDlg = mModal.dialog.dialog;
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-brand')).toHaveLength(2);
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(2);
    expect(mDlg.querySelectorAll('.abd-ubm-banks-col > .abd-ubm-bank-row')).toHaveLength(0);
    // Bank leaves are name-only (no star or props button inside the tree leaf)
    const leaf = mDlg.querySelector('.abd-ubm-tree-bank');
    expect(leaf.textContent.trim()).toBe('DM User Very Long Synth Preset Bank Name Alpha');
    expect(leaf.querySelector('[data-act="props"]')).toBeNull();
    expect(leaf.querySelector('.abd-ubm-star-btn')).toBeNull();

    // Auto-fits sidebar width to longest label
    const splitEl = mDlg.querySelector('.abd-ubm-split');
    const autoW = parseInt(splitEl.style.getPropertyValue('--ubm-sidebar-w'), 10);
    expect(autoW).toBeGreaterThan(280);

    // Collapses & expands sidebar to the left
    mDlg.querySelector('[data-act="toggle-sidebar"]').click();
    expect(mDlg.querySelector('.abd-ubm-split.is-sidebar-collapsed')).toBeTruthy();
    mDlg.querySelector('[data-act="toggle-sidebar"]').click();
    expect(mDlg.querySelector('.abd-ubm-split.is-sidebar-collapsed')).toBeNull();

    // Dragging splitter manually changes width, dblclick resets to auto-fit
    const splitter = mDlg.querySelector('[data-el="splitter"]');
    splitter.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 300 }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 360 }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    const draggedW = parseInt(mDlg.querySelector('.abd-ubm-split').style.getPropertyValue('--ubm-sidebar-w'), 10);
    expect(draggedW).toBe(autoW + 60);
    splitter.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(parseInt(mDlg.querySelector('.abd-ubm-split').style.getPropertyValue('--ubm-sidebar-w'), 10)).toBe(autoW);

    // Collapse Korg MS2000 model -> hides MS User bank, keeps DM User
    mDlg.querySelector('[data-act="toggle-model"][data-toggle-model="korg-ms2000"]').click();
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(1);
    expect(mDlg.querySelector('.abd-ubm-tree-bank')?.dataset.rel).toBe('Behringer/DeepMind 12/Banks/User/dm.abdbank');

    // Expand Korg MS2000 back -> restores both
    mDlg.querySelector('[data-act="toggle-model"][data-toggle-model="korg-ms2000"]').click();
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(2);

    // Collapse Behringer brand -> hides DeepMind 12 model and DM User bank
    mDlg.querySelector('[data-act="toggle-brand"][data-toggle-brand="Behringer"]').click();
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-item')).toHaveLength(1);
    expect(mDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(1);
    mModal.close();

    // Embedded 1 brand + 2 compatible models -> omits Brand level, shows Model > Bank
    const embBrandModal = new UnifiedBankModal({
      modelId: 'korg-ms2000',
      useTreeView: true,
      modelCatalog: [
        { modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' },
        { modelId: 'korg-microkorg', brand: 'Korg', modelName: 'microKORG' },
      ],
      banks: [
        { relPath: 'Korg/MS2000/Banks/User/a.abdbank', name: 'MS A', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user' },
        { relPath: 'Korg/microKORG/Banks/User/b.abdbank', name: 'MK B', modelId: 'korg-microkorg', brand: 'Korg', modelName: 'microKORG', origin: 'user' },
      ],
    });
    embBrandModal.open();
    const ebDlg = embBrandModal.dialog.dialog;
    expect(ebDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-brand')).toHaveLength(0);
    expect(ebDlg.querySelector('[data-brand="Korg"]')).toBeNull();
    expect(ebDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-model')).toHaveLength(2);
    expect(ebDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(2);
    ebDlg.querySelector('[data-act="toggle-model"][data-toggle-model="korg-ms2000"]').click();
    expect(ebDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-bank')).toHaveLength(1);
    embBrandModal.close();

    // Embedded single model -> omits Brand & Model levels, shows flat banks directly
    const embSingleModal = new UnifiedBankModal({
      modelId: 'abd-modular',
      useTreeView: true,
      modelCatalog: [{ modelId: 'abd-modular', brand: 'ABDSynths', modelName: 'ABDModular' }],
      banks: [{ relPath: 'ABDSynths/ABDModular/Banks/User/patch.abdbank', name: 'Mod User', modelId: 'abd-modular', brand: 'ABDSynths', modelName: 'ABDModular', origin: 'user' }],
    });
    embSingleModal.open();
    const esDlg = embSingleModal.dialog.dialog;
    expect(esDlg.querySelectorAll('.abd-ubm-tree [data-brand]')).toHaveLength(0);
    expect(esDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-model')).toHaveLength(0);
    expect(esDlg.querySelectorAll('.abd-ubm-tree .abd-ubm-tree-banks.is-flat .abd-ubm-tree-bank')).toHaveLength(1);
    embSingleModal.close();
  });

  it('preserves focus and cursor position in search input while typing across re-renders', () => {
    const modal = new UnifiedBankModal({
      modelId: 'multi',
      useTreeView: true,
      banks: [
        { relPath: 'Korg/MS2000/Banks/User/lead.abdbank', name: 'Lead Pack', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user' },
        { relPath: 'Korg/MS2000/Banks/User/bass.abdbank', name: 'Bass Pack', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user' },
      ],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    const inp = dlg.querySelector('[data-el="search"]');
    inp.focus();
    inp.value = 'lea';
    inp.setSelectionRange(3, 3);
    inp.dispatchEvent(new Event('input', { bubbles: true }));

    const nextInp = dlg.querySelector('[data-el="search"]');
    expect(document.activeElement).toBe(nextInp);
    expect(nextInp.value).toBe('lea');
    expect(nextInp.selectionStart).toBe(3);
    expect(nextInp.selectionEnd).toBe(3);
    modal.close();
  });

  it('searches presets via dedicated preset-search preserving focus and shows No Results cleanly without leaving custom models stuck', async () => {
    const modal = new UnifiedBankModal({
      modelId: 'multi',
      useTreeView: true,
      locale: 'es',
      modelCatalog: [
        { modelId: 'custom-synth', brand: 'ABDSynths', modelName: 'ABDCustom', custom: true },
        { modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' },
      ],
      banks: [
        {
          relPath: 'Korg/MS2000/Banks/User/fac.abdbank', name: 'MS Bank', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user',
          presets: [
            { index: 0, slotLabel: 'A001', name: 'Warm Lead', category: 'Lead', author: 'AJ' },
            { index: 1, slotLabel: 'A002', name: 'Sub Bass', category: 'Bass', author: 'Korg' },
          ],
        },
      ],
    });
    modal.open();
    const dlg = modal.dialog.dialog;

    // 1) Select bank and search inside patches via [data-el="preset-search"]
    dlg.querySelector('.abd-ubm-tree-bank[data-rel="Korg/MS2000/Banks/User/fac.abdbank"]').click();
    await new Promise((r) => setTimeout(r, 0));
    const pInp = dlg.querySelector('[data-el="preset-search"]');
    expect(pInp).toBeTruthy();
    pInp.focus();
    pInp.value = 'warm';
    pInp.setSelectionRange(4, 4);
    pInp.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-preset-row .abd-ds-name')?.textContent).toBe('Warm Lead');
    expect(document.activeElement).toBe(dlg.querySelector('[data-el="preset-search"]'));
    expect(dlg.querySelector('[data-el="preset-search"]').selectionStart).toBe(4);

    // Search non-matching patch -> shows Sin resultados.
    const pInp2 = dlg.querySelector('[data-el="preset-search"]');
    pInp2.value = 'zzzz';
    pInp2.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(0);
    expect(dlg.querySelector('.abd-ubm-presets-grid .abd-ubm-empty')?.textContent).toBe('Sin resultados.');

    // 2) Global search for non-existent query clears tree & right canvas (no custom model left stuck)
    const gInp = dlg.querySelector('[data-el="search"]');
    gInp.focus();
    gInp.value = 'zzzzz';
    gInp.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dlg.querySelectorAll('.abd-ubm-tree-brand')).toHaveLength(0);
    expect(dlg.querySelectorAll('.abd-ubm-model-card')).toHaveLength(0);
    expect(dlg.querySelector('.abd-ubm-tree .abd-ubm-empty')?.textContent).toBe('Sin resultados.');
    expect(dlg.querySelector('.abd-ubm-cards-grid .abd-ubm-empty')?.textContent).toBe('Sin resultados.');
    modal.close();
  });

  it('finds patches across unloaded banks via presetNames[] and auto-fills preset-search when opening that bank', async () => {
    const bankPresetsMap = {
      'Korg/MS2000/Banks/User/bank1.abdbank': [
        { index: 0, name: 'Soft Keys', category: 'Keys' },
        { index: 1, name: 'Deep Nebula Pad', category: 'Pad' },
      ],
      'Roland/D-50/Banks/User/bank2.abdbank': [
        { index: 0, name: 'Fantasia', category: 'Bell' },
      ],
    };
    const modal = new UnifiedBankModal({
      modelId: 'multi',
      useTreeView: true,
      locale: 'es',
      modelCatalog: [
        { modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000' },
        { modelId: 'roland-d50', brand: 'Roland', modelName: 'D-50' },
      ],
      banks: [
        { relPath: 'Korg/MS2000/Banks/User/bank1.abdbank', name: 'Bank Uno', modelId: 'korg-ms2000', brand: 'Korg', modelName: 'MS2000', origin: 'user', presetNames: ['Soft Keys Keys', 'Deep Nebula Pad Pad'] },
        { relPath: 'Roland/D-50/Banks/User/bank2.abdbank', name: 'Bank Dos', modelId: 'roland-d50', brand: 'Roland', modelName: 'D-50', origin: 'user', presetNames: ['Fantasia Bell'] },
      ],
      getBankPresets: async (b) => bankPresetsMap[b.relPath] || [],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    const gInp = dlg.querySelector('[data-el="search"]');
    gInp.focus();
    gInp.value = 'nebula';
    gInp.dispatchEvent(new Event('input', { bubbles: true }));

    // Only Bank Uno matches via presetNames[], Bank Dos is hidden, and tree leaf is marked is-search-hit
    const visibleLeaves = dlg.querySelectorAll('.abd-ubm-tree-bank');
    expect(visibleLeaves).toHaveLength(1);
    expect(visibleLeaves[0].dataset.rel).toBe('Korg/MS2000/Banks/User/bank1.abdbank');
    expect(visibleLeaves[0].classList.contains('is-search-hit')).toBe(true);

    // Clicking Bank Uno loads presets, auto-filters preset-search, and highlights <mark class="abd-ubm-hl"> + .is-search-hit
    visibleLeaves[0].click();
    await new Promise((r) => setTimeout(r, 10));
    expect(dlg.querySelector('[data-el="preset-search"]').value).toBe('nebula');
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    expect(dlg.querySelector('.abd-ubm-preset-row.is-search-hit .abd-ds-name mark.abd-ubm-hl')?.textContent).toBe('Nebula');

    // Searching by brand/bank name ('Korg') highlights matching brand node in tree
    const gInp2 = dlg.querySelector('[data-el="search"]');
    gInp2.value = 'Korg';
    gInp2.dispatchEvent(new Event('input', { bubbles: true }));
    expect(dlg.querySelector('.abd-ubm-tree-brand-btn mark.abd-ubm-hl')?.textContent).toBe('Korg');

    // Searching by bank name ('Bank Dos') does NOT auto-filter inside its patches
    const gInp3 = dlg.querySelector('[data-el="search"]');
    gInp3.value = 'Bank Dos';
    gInp3.dispatchEvent(new Event('input', { bubbles: true }));
    dlg.querySelector('.abd-ubm-tree-bank[data-rel="Roland/D-50/Banks/User/bank2.abdbank"]').click();
    await new Promise((r) => setTimeout(r, 10));
    expect(dlg.querySelector('[data-el="preset-search"]').value).toBe('');
    expect(dlg.querySelectorAll('.abd-ubm-preset-row')).toHaveLength(1);
    modal.close();
  });

  it('supports global keyboard shortcuts (?, Arrow navigation, Ctrl+Z/Ctrl+Y, Escape) and parseClipboardHexBytes', async () => {
    expect(parseClipboardHexBytes('F0 42 30 58 F7')).toEqual(new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0xf7]));
    expect(parseClipboardHexBytes('0xF0, 0x7E, 0x7F, 0xF7')).toEqual(new Uint8Array([0xf0, 0x7e, 0x7f, 0xf7]));
    expect(parseClipboardHexBytes('hello world')).toBeNull();
    expect(parseClipboardHexBytes('F0 4')).toBeNull();

    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      locale: 'es',
      banks: [{
        relPath: 'Behringer/DeepMind 12/Banks/User/u.abdbank',
        name: 'User Keys',
        origin: 'user',
        presets: [{ index: 0, name: 'Patch 1' }, { index: 1, name: 'Patch 2' }],
      }],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(dlg.querySelector('.abd-ubm-preset-row.is-selected')?.dataset.presetIdx).toBe('0');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(dlg.querySelector('.abd-ubm-preset-row.is-selected')?.dataset.presetIdx).toBe('1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    const keysDlg = Array.from(document.querySelectorAll('dialog[open]')).find((d) => d.id.startsWith('abd-bank-shortcuts-'));
    expect(keysDlg).toBeTruthy();
    expect(keysDlg.textContent).toContain('Atajos de teclado');
    keysDlg.querySelector('.abd-modal-close, button')?.click();
    keysDlg.remove();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dlg.querySelector('.abd-ubm-preset-row.is-selected')).toBeNull();
    modal.close();
  });

  it('compares two presets side-by-side (params + hex diff, swap, copy B -> A, CSV)', async () => {
    const rawA = new Uint8Array(267);
    rawA.set([0xf0, 0x00, 0x20, 0x33, 0x01, 0x10, 0x10, 0x00, 0x00]);
    rawA[9 + 40] = 30; // Filter 1 Cutoff = 30
    rawA[266] = 0xf7;
    const rawB = new Uint8Array(rawA);
    rawB[9 + 40] = 115; // Filter 1 Cutoff = 115

    const schema = getContractParameterSchema('access-virus-b');
    const diff = buildPresetComparison({
      itemA: { bank: { name: 'Bank A', modelId: 'access-virus-b' }, preset: { name: 'Patch A', slotLabel: 'A01' }, slotIdx: 0, bytes: rawA },
      itemB: { bank: { name: 'Bank B', modelId: 'access-virus-b' }, preset: { name: 'Patch B', slotLabel: 'A02' }, slotIdx: 1, bytes: rawB },
      parameterSchemaA: schema,
      parameterSchemaB: schema,
    });
    expect(diff.changedParamCount).toBe(1);
    expect(diff.changedByteCount).toBe(1);
    const csv = comparisonToCsv(diff.paramRows, { preset: { name: 'Patch A' } }, { preset: { name: 'Patch B' } });
    expect(csv).toContain('Filter 1 Cutoff');

    const edits = [];
    const modal = new UnifiedBankModal({
      modelId: 'access-virus-b',
      locale: 'es',
      onEditPreset: vi.fn(async (_bank, idx, patch) => edits.push({ idx, patch })),
      banks: [{
        relPath: 'Access Music/Virus/Banks/User/u.abdbank',
        name: 'Virus User',
        modelId: 'access-virus-b',
        origin: 'user',
        isBuiltIn: false,
        presets: [
          { index: 0, name: 'Patch A', rawData: rawA },
          { index: 1, name: 'Patch B', rawData: rawB },
        ],
      }],
    });
    modal.open();
    const dlg = modal.dialog.dialog;
    const menus = dlg.querySelectorAll('[data-act="preset-menu"]');
    menus[0].click();
    document.querySelector('[data-menu-act="compare"]').click();
    expect(dlg.querySelector('[data-el="compare-bar"]')?.textContent).toContain('Patch A');

    dlg.querySelectorAll('[data-act="preset-menu"]')[1].click();
    document.querySelector('[data-menu-act="compare"]').click();
    const cmpDlg = Array.from(document.querySelectorAll('dialog[open]')).find((d) => d.id.startsWith('abd-preset-compare-'));
    expect(cmpDlg).toBeTruthy();
    expect(cmpDlg.querySelector('[data-param-id="cutoff1"]')?.textContent).toContain('30');
    expect(cmpDlg.querySelector('[data-param-id="cutoff1"]')?.textContent).toContain('115');

    cmpDlg.querySelector('[data-act="swap-compare"]').click();
    expect(cmpDlg.querySelector('.abd-ubm-diff-row strong:nth-child(2)')?.textContent).toContain('Patch B');
    cmpDlg.querySelector('[data-act="swap-compare"]').click();

    cmpDlg.querySelector('[data-act="copy-b-to-a"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(edits).toHaveLength(1);
    expect(edits[0].idx).toBe(0);
    expect(edits[0].patch.name).toBe('Patch B');

    cmpDlg.querySelector('.abd-modal-close, button')?.click();
    cmpDlg.remove();
    modal.close();
  });

  it('openHardwareTransferModal sends bank SysEx and imports fetched hardware dumps', async () => {
    const raw = new Uint8Array(242); raw[0] = 55;
    const sent = [];
    let inputCb = null;
    const mockFactory = () => ({
      init: async () => true,
      getInputs: () => [{ portIndex: 1, name: 'DM12 In' }],
      getOutputs: () => [{ portIndex: 1, name: 'DM12 Out' }],
      onMidiInput: (cb) => { inputCb = cb; return () => { inputCb = null; }; },
      sendRaw: (_p, bytes) => {
        sent.push(bytes);
        if (inputCb) queueMicrotask(() => inputCb(1, behringerDm12Contract.buildPatchSysEx(raw, 0, 1)));
        return true;
      },
      dispose: vi.fn(),
    });

    const sendDlg = await openHardwareTransferModal({
      mode: 'send',
      bank: { name: 'Live User', modelId: 'behringer-deepmind12' },
      presets: [{ index: 0, name: 'Pad 1', rawData: raw }],
      contract: behringerDm12Contract,
      allContracts: [behringerDm12Contract],
      midiServiceFactory: mockFactory,
      locale: 'es',
    });
    sendDlg.dialog.querySelector('[data-act="tx-run"]').click();
    await new Promise((r) => setTimeout(r, 20));
    expect(sent.length).toBeGreaterThanOrEqual(1);
    expect(sendDlg.dialog.querySelector('[data-el="tx-status"]')?.textContent).toContain('Enviado OK');
    sendDlg.close();

    const imported = [];
    const fetchDlg = await openHardwareTransferModal({
      mode: 'fetch',
      contract: behringerDm12Contract,
      allContracts: [behringerDm12Contract],
      midiServiceFactory: mockFactory,
      onImportSysexBytes: async (bytes, meta) => imported.push({ bytes, meta }),
      locale: 'es',
    });
    fetchDlg.dialog.querySelector('[data-act="tx-run"]').click();
    await new Promise((r) => setTimeout(r, 1300));
    expect(imported).toHaveLength(1);
    expect(imported[0].bytes.length).toBeGreaterThan(200);
    fetchDlg.close();
  });

  it('openWorkspaceBackupModal creates scoped backup, inspects conflicts, restores and wires onOpenBackup', async () => {
    const onOpenBackup = vi.fn();
    const modal = new UnifiedBankModal({
      modelId: 'behringer-deepmind12',
      onOpenBackup,
      banks: [{ relPath: 'Behringer/DeepMind 12/Banks/User/u.abdbank', name: 'DM12 Live', modelId: 'behringer-deepmind12', origin: 'user', presets: [] }],
    });
    modal.open();
    const bkBtn = modal.dialog.dialog.querySelector('[data-act="open-backup"]');
    expect(bkBtn).toBeTruthy();
    bkBtn.click();
    expect(onOpenBackup).toHaveBeenCalledTimes(1);
    modal.close();

    const created = [];
    const applied = [];
    const onRestored = vi.fn();
    const dlg = openWorkspaceBackupModal({
      scopeModels: ['behringer-deepmind12'],
      locale: 'es',
      banks: [
        { relPath: 'Behringer/DeepMind 12/Banks/User/u.abdbank', name: 'DM12 Live', modelId: 'behringer-deepmind12', modelName: 'DeepMind 12' },
        { relPath: 'Korg/MS2000/Banks/User/k.abdbank', name: 'MS Bank', modelId: 'korg-ms2000', modelName: 'MS2000' },
      ],
      onCreateBackup: async (args) => { created.push(args); return new Uint8Array([80, 75, 5, 6]); },
      onInspectBackupPlan: async () => ({
        manifest: { schemaVersion: 1 },
        entries: [
          { relPath: 'Behringer/DeepMind 12/Banks/User/u.abdbank', status: 'conflict', backupRev: '2', currentRev: '3' },
          { relPath: 'Behringer/DeepMind 12/Banks/User/n.abdbank', status: 'new', backupRev: '1', currentRev: '' },
        ],
      }),
      onApplyBackup: async (args) => { applied.push(args); return { applied: ['Behringer/DeepMind 12/Banks/User/n.abdbank'], skipped: [], errors: [] }; },
      onRestored,
    });
    expect(dlg.dialog.textContent).toContain('behringer-deepmind12');
    expect(dlg.dialog.querySelectorAll('[data-bk-rel]')).toHaveLength(1);
    dlg.dialog.querySelector('[data-act="create-backup"]').click();
    await new Promise((r) => setTimeout(r, 0));
    expect(created[0].scopeModels).toEqual(['behringer-deepmind12']);

    dlg.dialog.querySelector('[data-btab="restore"]').click();
    const fileInp = dlg.dialog.querySelector('[data-el="backup-file"]');
    Object.defineProperty(fileInp, 'files', { value: [{ arrayBuffer: async () => new Uint8Array([80, 75, 5, 6]).buffer }] });
    fileInp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 10));
    expect(dlg.dialog.textContent).toContain('Conflicto');
    expect(dlg.dialog.textContent).toContain('Nuevo');

    dlg.dialog.querySelector('[data-act="apply-restore"]').click();
    await new Promise((r) => setTimeout(r, 10));
    expect(applied[0].conflictStrategy).toBe('skip');
    expect(onRestored).toHaveBeenCalledTimes(1);
    dlg.close();
  });
});
