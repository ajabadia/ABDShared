// @vitest-environment jsdom
import { describe, expect, it, afterEach, vi } from 'vitest';
import { createGlobalSettingsModal } from './GlobalSettingsModal.js';

describe('GlobalSettingsModal — Audio Output Device, Sample Rate & Buffer Size', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders Audio Device, Sample Rate, and Buffer Size selectors in standalone mode', () => {
    const onAudioConfigChange = vi.fn();
    const modal = createGlobalSettingsModal({
      initialState: { locale: 'en', colorScheme: 'dark', themeFamily: 'virus-snow' },
      isNative: () => true,
      getAudioConfig: () => ({
        isStandalone: true,
        audioDevices: [
          { index: 0, name: 'Primary DAC', isDefault: true },
          { index: 1, name: 'ASIO Studio', isDefault: false },
        ],
        currentAudioDevice: 0,
        sampleRates: [44100, 48000, 96000],
        currentSampleRate: 48000,
        bufferSizes: [128, 256, 512],
        currentBufferSize: 256,
      }),
      onAudioConfigChange,
    });

    modal.open();
    const dlg = modal.getDialogShell().dialog;
    const devSel = dlg.querySelector('#abd-set-audio-device');
    const srSel = dlg.querySelector('#abd-set-sample-rate');
    const bufSel = dlg.querySelector('#abd-set-buffer-size');

    expect(devSel).toBeTruthy();
    expect(srSel.value).toBe('48000');
    expect(bufSel.value).toBe('256');
    expect(devSel.disabled).toBe(false);

    devSel.value = '1';
    devSel.dispatchEvent(new Event('change'));
    expect(onAudioConfigChange).toHaveBeenCalledWith({
      audioDevice: 1,
      sampleRate: 48000,
      bufferSize: 256,
    });

    srSel.value = '96000';
    srSel.dispatchEvent(new Event('change'));
    expect(onAudioConfigChange).toHaveBeenCalledWith({
      audioDevice: 0,
      sampleRate: 96000,
      bufferSize: 256,
    });

    bufSel.value = '128';
    bufSel.dispatchEvent(new Event('change'));
    expect(onAudioConfigChange).toHaveBeenCalledWith({
      audioDevice: 0,
      sampleRate: 48000,
      bufferSize: 128,
    });

    modal.destroy();
  });

  it('disables audio selectors and displays DAW note when hosted (isStandalone: false)', () => {
    const modal = createGlobalSettingsModal({
      isNative: () => true,
      getAudioConfig: () => ({
        isStandalone: false,
        audioDevices: [{ index: 0, name: 'DAW Output', isDefault: true }],
        currentAudioDevice: 0,
        sampleRates: [48000],
        currentSampleRate: 48000,
        bufferSizes: [256],
        currentBufferSize: 256,
      }),
    });

    modal.open();
    const dlg = modal.getDialogShell().dialog;
    expect(dlg.querySelector('#abd-set-audio-device').disabled).toBe(true);
    expect(dlg.querySelector('#abd-set-sample-rate').disabled).toBe(true);
    expect(dlg.querySelector('#abd-set-buffer-size').disabled).toBe(true);
    expect(dlg.querySelector('#abd-audio-daw-note')).toBeTruthy();
    modal.destroy();
  });

  it('displays Suite Banks Folder and updates path + notice on pickBanksRootDir', async () => {
    const onBanksRootChange = vi.fn();
    const modal = createGlobalSettingsModal({
      initialState: { banksRootDir: 'C:/Users/demo/Documents/ABDSynths/Banks' },
      pickBanksRootDir: async () => ({ banksRootDir: 'D:/Studio/ABDBanks' }),
      onBanksRootChange,
    });

    modal.open();
    const dlg = modal.getDialogShell().dialog;
    expect(dlg.querySelector('#abd-set-banks-root').value).toBe('C:/Users/demo/Documents/ABDSynths/Banks');
    expect(dlg.querySelector('#abd-banks-root-notice').hasAttribute('hidden')).toBe(true);

    dlg.querySelector('#abd-btn-pick-banks-root').click();
    await new Promise((r) => setTimeout(r, 0));

    expect(dlg.querySelector('#abd-set-banks-root').value).toBe('D:/Studio/ABDBanks');
    expect(dlg.querySelector('#abd-banks-root-notice').hasAttribute('hidden')).toBe(false);
    expect(onBanksRootChange).toHaveBeenCalledWith('D:/Studio/ABDBanks');
    modal.destroy();
  });

  it('hides duplicated sections when options.sections disables them', () => {
    const modal = createGlobalSettingsModal({
      sections: { workingDir: false, banksRoot: true, appearance: false, dspEngine: false, midi: false },
      initialState: { banksRootDir: 'D:/Studio/WORKING FOLDER' },
    });
    modal.open();
    const dlg = modal.getDialogShell().dialog;
    expect(dlg.querySelector('#abd-set-banks-root')).toBeTruthy();
    expect(dlg.querySelector('#abd-set-workdir')).toBeNull();
    expect(dlg.querySelector('#abd-set-locale')).toBeNull();
    expect(dlg.querySelector('#abd-set-theme')).toBeNull();
    expect(dlg.querySelector('#abd-btn-refresh-midi')).toBeNull();
    modal.destroy();
  });
});
