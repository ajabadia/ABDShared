/**
 * @file GlobalSettingsModal.js
 * @brief Modal universal de configuración de audio/MIDI, idioma, tema y directorio sobre WebFrame v2.
 * Strictly < 160 lines.
 */

import './global-settings.css';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { DEFAULT_SETTINGS_LABELS, renderGlobalSettingsBody } from './globalSettingsViews.js';

function parseDeviceValue(raw) {
  const n = Number(raw);
  return raw !== '' && Number.isFinite(n) && String(n) === raw ? n : raw;
}

export function createGlobalSettingsModal(options = {}) {
  const labels = { ...DEFAULT_SETTINGS_LABELS, ...(options.labels || {}) };
  let state = {
    workingDirectory: options.initialState?.workingDirectory ?? '',
    banksRootDir: options.initialState?.banksRootDir ?? '',
    banksRootChanged: false,
    locale: options.initialState?.locale ?? options.getLocale?.() ?? 'en',
    colorScheme: options.initialState?.colorScheme ?? options.getScheme?.() ?? 'dark',
    themeFamily: options.initialState?.themeFamily ?? options.getThemeFamily?.() ?? 'ms2000',
    ...(options.initialState || {}),
  };

  let shell = null;

  const commit = (partial = {}) => {
    state = { ...state, ...partial };
    options.onCommit?.(state);
  };

  const emitAudioChange = (audioCfg, partial) => {
    const payload = {
      audioDevice: partial.audioDevice ?? audioCfg?.currentAudioDevice,
      sampleRate: partial.sampleRate ?? audioCfg?.currentSampleRate ?? options.getSampleRate?.() ?? 48000,
      bufferSize: partial.bufferSize ?? audioCfg?.currentBufferSize,
    };
    options.onAudioConfigChange?.(payload);
  };

  const render = () => {
    if (!shell) return;
    const midi = options.getMidiDevices?.() ?? options.bridge?.getMidiDevices?.() ?? { inputs: [], outputs: [] };
    const audioConfig = options.getAudioConfig?.() ?? null;
    const sr = Math.round(audioConfig?.currentSampleRate || options.getSampleRate?.() || 48000);
    const isNative = Boolean(options.isNative?.() ?? options.bridge?.isNative);
    const isStandalone = audioConfig?.isStandalone ?? midi.isStandalone ?? true;
    const interactiveInputs = Boolean(options.interactiveMidiInputs ?? (isNative && isStandalone));
    const engineSummary = `${isNative ? labels.engineNative : labels.engineWasm} (${sr} Hz)`;
    const extraHtml = typeof options.renderExtraSections === 'function' ? String(options.renderExtraSections(state) || '') : '';

    shell.body.innerHTML = renderGlobalSettingsBody({
      state, labels, engineSummary, audioConfig, midi, interactiveInputs, sections: options.sections || {}, extraHtml,
    });

    const dirInput = shell.body.querySelector('#abd-set-workdir');
    dirInput?.addEventListener('change', () => commit({ workingDirectory: dirInput.value.trim() }));

    shell.body.querySelector('#abd-btn-browse')?.addEventListener('click', async () => {
      const picked = await options.chooseWorkingDir?.();
      if (picked && dirInput) {
        dirInput.value = picked;
        commit({ workingDirectory: picked });
      }
    });

    shell.body.querySelector('#abd-btn-pick-banks-root')?.addEventListener('click', async () => {
      const prev = state.banksRootDir;
      let res = null;
      if (typeof options.pickBanksRootDir === 'function') res = await options.pickBanksRootDir();
      else if (typeof globalThis.window?.__ABD_BRIDGE__?.banksFs === 'function') res = await globalThis.window.__ABD_BRIDGE__.banksFs('banksFs.pickBanksRootDir', {});
      else if (typeof globalThis.window?.__abdBanksFs === 'function') res = JSON.parse(await globalThis.window.__abdBanksFs('banksFs.pickBanksRootDir', '{}') || '{}');
      const nextDir = typeof res === 'string' ? res : res?.banksRootDir;
      if (nextDir && nextDir !== prev) {
        state = { ...state, banksRootDir: nextDir, banksRootChanged: true };
        options.onBanksRootChange?.(nextDir);
        commit({ banksRootDir: nextDir });
        render();
      }
    });

    shell.body.querySelector('#abd-set-locale')?.addEventListener('change', (ev) => {
      options.onLocaleChange?.(ev.target.value);
      commit({ locale: ev.target.value });
    });

    shell.body.querySelector('#abd-set-scheme')?.addEventListener('change', (ev) => {
      options.onSchemeChange?.(ev.target.value);
      commit({ colorScheme: ev.target.value });
    });

    shell.body.querySelector('#abd-set-theme')?.addEventListener('change', (ev) => {
      options.onThemeFamilyChange?.(ev.target.value);
      commit({ themeFamily: ev.target.value });
    });

    shell.body.querySelector('#abd-set-audio-device')?.addEventListener('change', (ev) => {
      const audioDevice = parseDeviceValue(ev.target.value);
      options.onSelectAudioDevice?.(audioDevice);
      emitAudioChange(audioConfig, { audioDevice });
    });

    shell.body.querySelector('#abd-set-sample-rate')?.addEventListener('change', (ev) => {
      const sampleRate = Number(ev.target.value);
      options.onSelectSampleRate?.(sampleRate);
      emitAudioChange(audioConfig, { sampleRate });
    });

    shell.body.querySelector('#abd-set-buffer-size')?.addEventListener('change', (ev) => {
      const bufferSize = Number(ev.target.value);
      options.onSelectBufferSize?.(bufferSize);
      emitAudioChange(audioConfig, { bufferSize });
    });

    shell.body.querySelector('#abd-btn-refresh-midi')?.addEventListener('click', () => {
      options.onRefreshMidi?.();
      render();
    });

    for (const row of shell.body.querySelectorAll('[data-midi-input-id]')) {
      const toggle = () => {
        const enabled = row.getAttribute('data-enabled') === '1';
        const id = row.getAttribute('data-midi-input-id') || '';
        options.onSelectMidiInput?.(enabled ? '' : id);
      };
      row.addEventListener('click', toggle);
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggle();
        }
      });
    }
  };

  const open = () => {
    if (!shell) {
      shell = createModalDialog({
        id: options.id || 'abd-global-settings-dialog',
        badge: labels.badge,
        title: labels.title,
        className: 'abd-global-settings-dialog',
        size: options.size || 'md',
        mode: 'modal',
        closedby: 'any',
        closeLabel: labels.close,
        onClose: () => { options.onClose?.(); },
      });
    }
    render();
    shell.open();
    if (!state.banksRootDir) {
      const loadCfg = options.getBanksRootDir
        ? Promise.resolve(options.getBanksRootDir())
        : (typeof globalThis.window?.__ABD_BRIDGE__?.banksFs === 'function'
            ? globalThis.window.__ABD_BRIDGE__.banksFs('banksFs.getConfig', {})
            : (typeof globalThis.window?.__abdBanksFs === 'function'
                ? globalThis.window.__abdBanksFs('banksFs.getConfig', '{}').then((r) => JSON.parse(r || '{}'))
                : null));
      loadCfg?.then((res) => {
        const dir = typeof res === 'string' ? res : res?.banksRootDir;
        if (dir && dir !== state.banksRootDir) {
          state = { ...state, banksRootDir: dir };
          if (shell?.isOpen?.()) render();
        }
      }).catch(() => {});
    }
  };

  const syncFromHost = (next = {}) => {
    if (!next || typeof next !== 'object') return;
    state = { ...state, ...next };
    if (next.locale) options.onLocaleChange?.(next.locale);
    if (next.colorScheme) options.onSchemeChange?.(next.colorScheme);
    if (next.themeFamily) options.onThemeFamilyChange?.(next.themeFamily);
    if (shell?.isOpen?.()) render();
  };

  const destroy = () => {
    shell?.destroy?.();
    shell = null;
  };

  return {
    open,
    close: () => shell?.close?.(),
    render,
    syncFromHost,
    destroy,
    getState: () => ({ ...state }),
    getDialogShell: () => shell,
  };
}
