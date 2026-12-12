/**
 * @file globalSettingsViews.js
 * @brief Renderers HTML puros para GlobalSettingsModal (Apariencia, Audio Output/SR/Buffer y MIDI).
 * Strictly < 160 lines. 0 #hex/rgb literals.
 */

import { THEME_FAMILIES } from '../Theme/themeCatalog.js';
import { escHtml, escAttr } from '../../Utils/escape.js';

export const DEFAULT_SETTINGS_LABELS = {
  badge: 'SETTINGS',
  title: 'Audio & MIDI Settings',
  close: 'Close',
  workDirLabel: 'Working Directory',
  workDirPlaceholder: 'Select presets / banks folder...',
  browseBtn: 'Browse',
  banksRootLabel: 'Suite Banks Folder',
  banksRootPlaceholder: 'Default Documents/ABDSynths/Banks',
  banksRootPickBtn: 'Change folder...',
  banksRootChangedNote: 'Suite banks folder updated. Existing plugins will use this path on next refresh.',
  localeLabel: 'Language',
  schemeLabel: 'Appearance',
  schemeDark: 'Dark',
  schemeLight: 'Light',
  themeLabel: 'Theme Family',
  engineLabel: 'DSP Engine',
  engineNative: 'Native Host',
  engineWasm: 'WebAssembly AudioWorklet',
  audioDeviceLabel: 'Audio Output Device',
  audioDefaultTag: 'Default',
  sampleRateLabel: 'Sample Rate',
  bufferSizeLabel: 'Buffer Size',
  samplesUnit: 'samples',
  dawControlledNote: 'Audio output, sample rate and buffer size are managed by the DAW host.',
  midiSection: 'MIDI Devices',
  midiRefresh: 'Refresh',
  midiInputs: 'Inputs',
  midiOutputs: 'Outputs',
  midiConnected: 'Active',
  midiDisconnected: 'Inactive',
  midiEmpty: 'No devices detected',
};

export function renderMidiCol(list, heading, labels, interactive = false) {
  const rows = Array.isArray(list) && list.length
    ? list.map((d) => {
        const cls = interactive ? 'abd-midi-row abd-midi-row--btn' : 'abd-midi-row';
        const attrs = interactive
          ? ` data-midi-input-id="${escAttr(d.id ?? '')}" data-enabled="${d.enabled ? '1' : '0'}" role="button" tabindex="0"`
          : '';
        const statusText = d.enabled ? labels.midiConnected : labels.midiDisconnected;
        return `<div class="${cls}"${attrs}><span class="abd-midi-name" title="${escAttr(d.name ?? '')}">${escHtml(d.name ?? '')}</span><span class="abd-midi-state">${escHtml(statusText)}</span></div>`;
      }).join('')
    : `<p class="abd-midi-empty">${escHtml(labels.midiEmpty)}</p>`;
  return `<div class="abd-midi-col"><span class="abd-midi-col__title">${escHtml(heading)}</span>${rows}</div>`;
}

export function renderAudioSelectorsHtml(audioCfg, labels) {
  if (!audioCfg || typeof audioCfg !== 'object') return '';
  const disabledAttr = audioCfg.isStandalone === false ? ' disabled' : '';
  const devices = Array.isArray(audioCfg.audioDevices) ? audioCfg.audioDevices : [];
  const rates = Array.isArray(audioCfg.sampleRates) ? audioCfg.sampleRates : [];
  const buffers = Array.isArray(audioCfg.bufferSizes) ? audioCfg.bufferSizes : [];
  const parts = [];

  if (devices.length > 0) {
    const cur = audioCfg.currentAudioDevice;
    const opts = devices.map((d, idx) => {
      const val = d.index ?? d.id ?? idx;
      const selected = String(val) === String(cur) || (cur === undefined && d.isDefault) ? ' selected' : '';
      const name = d.isDefault ? `${d.name} (${labels.audioDefaultTag})` : d.name;
      return `<option value="${escAttr(String(val))}"${selected}>${escHtml(String(name ?? ''))}</option>`;
    }).join('');
    parts.push(`<label class="abd-settings-field abd-settings-field--full"><span class="abd-settings-label">${escHtml(labels.audioDeviceLabel)}</span><select class="abd-settings-select" id="abd-set-audio-device"${disabledAttr}>${opts}</select></label>`);
  }

  if (rates.length > 0) {
    const curSr = Number(audioCfg.currentSampleRate);
    const opts = rates.map((r) => {
      const selected = Number(r) === curSr ? ' selected' : '';
      return `<option value="${escAttr(String(r))}"${selected}>${escHtml(`${r} Hz`)}</option>`;
    }).join('');
    parts.push(`<label class="abd-settings-field"><span class="abd-settings-label">${escHtml(labels.sampleRateLabel)}</span><select class="abd-settings-select" id="abd-set-sample-rate"${disabledAttr}>${opts}</select></label>`);
  }

  if (buffers.length > 0) {
    const curBuf = Number(audioCfg.currentBufferSize);
    const opts = buffers.map((b) => {
      const selected = Number(b) === curBuf ? ' selected' : '';
      return `<option value="${escAttr(String(b))}"${selected}>${escHtml(`${b} ${labels.samplesUnit}`)}</option>`;
    }).join('');
    parts.push(`<label class="abd-settings-field"><span class="abd-settings-label">${escHtml(labels.bufferSizeLabel)}</span><select class="abd-settings-select" id="abd-set-buffer-size"${disabledAttr}>${opts}</select></label>`);
  }

  if (audioCfg.isStandalone === false && parts.length > 0) {
    parts.push(`<p class="abd-midi-empty abd-settings-field--full" id="abd-audio-daw-note">${escHtml(labels.dawControlledNote)}</p>`);
  }

  return parts.join('');
}

export function renderGlobalSettingsBody({
  state,
  labels,
  engineSummary,
  audioConfig,
  midi,
  interactiveInputs,
  sections = {},
  extraHtml = '',
}) {
  const showWorkingDir = sections.workingDir !== false;
  const showBanksRoot = sections.banksRoot !== false;
  const showAppearance = sections.appearance !== false;
  const showDspEngine = sections.dspEngine !== false;
  const showMidi = sections.midi !== false;
  const themeOpts = THEME_FAMILIES.map(
    (f) => `<option value="${escAttr(f.family)}"${state.themeFamily === f.family ? ' selected' : ''}>${escHtml(f.label)}</option>`
  ).join('');
  const workDirHtml = showWorkingDir ? `
      <div class="abd-settings-field abd-settings-field--full">
        <label class="abd-settings-label" for="abd-set-workdir">${escHtml(labels.workDirLabel)}</label>
        <div class="abd-settings-row">
          <input type="text" class="abd-settings-input" id="abd-set-workdir" value="${escAttr(state.workingDirectory)}" placeholder="${escAttr(labels.workDirPlaceholder)}" />
          <button type="button" class="abd-kit-btn" id="abd-btn-browse">${escHtml(labels.browseBtn)}</button>
        </div>
      </div>` : '';
  const banksRootHtml = showBanksRoot ? `
      <div class="abd-settings-field abd-settings-field--full">
        <label class="abd-settings-label" for="abd-set-banks-root">${escHtml(labels.banksRootLabel)}</label>
        <div class="abd-settings-row">
          <input type="text" class="abd-settings-input" id="abd-set-banks-root" value="${escAttr(state.banksRootDir || '')}" placeholder="${escAttr(labels.banksRootPlaceholder)}" readonly />
          <button type="button" class="abd-kit-btn" id="abd-btn-pick-banks-root">${escHtml(labels.banksRootPickBtn)}</button>
        </div>
        <p class="abd-midi-empty" id="abd-banks-root-notice" ${state.banksRootChanged ? '' : 'hidden'}>${escHtml(labels.banksRootChangedNote)}</p>
      </div>` : '';
  const appearanceHtml = showAppearance ? `
      <label class="abd-settings-field">
        <span class="abd-settings-label">${escHtml(labels.localeLabel)}</span>
        <select class="abd-settings-select" id="abd-set-locale">
          <option value="es"${state.locale === 'es' ? ' selected' : ''}>Español (ES)</option>
          <option value="en"${state.locale === 'en' ? ' selected' : ''}>English (EN)</option>
        </select>
      </label>
      <label class="abd-settings-field">
        <span class="abd-settings-label">${escHtml(labels.schemeLabel)}</span>
        <select class="abd-settings-select" id="abd-set-scheme">
          <option value="dark"${state.colorScheme === 'dark' ? ' selected' : ''}>${escHtml(labels.schemeDark)}</option>
          <option value="light"${state.colorScheme === 'light' ? ' selected' : ''}>${escHtml(labels.schemeLight)}</option>
        </select>
      </label>
      <label class="abd-settings-field abd-settings-field--full">
        <span class="abd-settings-label">${escHtml(labels.themeLabel)}</span>
        <select class="abd-settings-select" id="abd-set-theme">${themeOpts}</select>
      </label>` : '';
  const engineHtml = showDspEngine ? `
      <div class="abd-settings-field abd-settings-field--full">
        <span class="abd-settings-label">${escHtml(labels.engineLabel)}</span>
        <div class="abd-settings-pill">${escHtml(engineSummary)}</div>
      </div>
      ${renderAudioSelectorsHtml(audioConfig, labels)}` : '';
  const midiHtml = showMidi ? `
      <div class="abd-settings-field abd-settings-field--full">
        <div class="abd-settings-row">
          <span class="abd-settings-label">${escHtml(labels.midiSection)}</span>
          <button type="button" class="abd-kit-btn" id="abd-btn-refresh-midi">${escHtml(labels.midiRefresh)}</button>
        </div>
        <div class="abd-midi-grid">
          ${renderMidiCol(midi.inputs, labels.midiInputs, labels, interactiveInputs)}
          ${renderMidiCol(midi.outputs, labels.midiOutputs, labels, false)}
        </div>
      </div>` : '';
  return `<div class="abd-settings-grid">${workDirHtml}${banksRootHtml}${appearanceHtml}${engineHtml}${midiHtml}${extraHtml}</div>`;
}
