/**
 * @file RecordWavModal.js
 * @brief Modal movible generico (WebFrame v2) para configurar y lanzar una grabacion WAV en vivo.
 */

import { createModalDialog } from './WebFrame/ModalDialog.js';

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

const LABELS = {
  es: {
    title: 'Grabar audio WAV',
    subtitle: 'Captura en vivo de la salida',
    filename: 'Nombre del archivo',
    bitDepth: 'Formato',
    bit16: 'WAV 16-bit PCM',
    bit32: 'WAV 32-bit float',
    channels: 'Canales',
    stereo: 'Estéreo (2 ch)',
    mono: 'Mono (1 ch)',
    maxSeconds: 'Duración máxima (s)',
    hint: 'La grabación comenzará al instante. Pulsa Detener WAV en la barra para descargar el archivo.',
    cancel: 'Cancelar',
    start: 'Iniciar grabación',
    close: 'Cerrar',
  },
  en: {
    title: 'Record WAV Audio',
    subtitle: 'Live output capture',
    filename: 'File name',
    bitDepth: 'Format',
    bit16: 'WAV 16-bit PCM',
    bit32: 'WAV 32-bit float',
    channels: 'Channels',
    stereo: 'Stereo (2 ch)',
    mono: 'Mono (1 ch)',
    maxSeconds: 'Max duration (s)',
    hint: 'Recording starts immediately. Click Stop WAV in the toolbar to download the file.',
    cancel: 'Cancel',
    start: 'Start recording',
    close: 'Close',
  },
};

export function openRecordWavModal({
  defaultName = 'recording',
  defaultBitDepth = 16,
  defaultChannels = 2,
  defaultMaxSeconds = 600,
  locale = 'en',
  labels: customLabels = null,
  onStart,
} = {}) {
  if (typeof document === 'undefined') return null;
  const lang = String(locale).toLowerCase().startsWith('es') ? 'es' : 'en';
  const txt = { ...LABELS[lang], ...(customLabels || {}) };

  const body = document.createElement('div');
  body.className = 'abd-record-wav-body';
  body.innerHTML = `
    <label class="abd-record-wav-field abd-record-wav-field--full">
      <span>${esc(txt.filename)}</span>
      <input id="abd-rec-name" class="abd-record-wav-input" type="text" value="${esc(defaultName)}" />
    </label>
    <div class="abd-record-wav-grid">
      <label class="abd-record-wav-field">
        <span>${esc(txt.bitDepth)}</span>
        <select id="abd-rec-bits" class="abd-record-wav-input">
          <option value="16"${Number(defaultBitDepth) === 32 ? '' : ' selected'}>${esc(txt.bit16)}</option>
          <option value="32"${Number(defaultBitDepth) === 32 ? ' selected' : ''}>${esc(txt.bit32)}</option>
        </select>
      </label>
      <label class="abd-record-wav-field">
        <span>${esc(txt.channels)}</span>
        <select id="abd-rec-ch" class="abd-record-wav-input">
          <option value="2"${Number(defaultChannels) === 1 ? '' : ' selected'}>${esc(txt.stereo)}</option>
          <option value="1"${Number(defaultChannels) === 1 ? ' selected' : ''}>${esc(txt.mono)}</option>
        </select>
      </label>
    </div>
    <label class="abd-record-wav-field">
      <span>${esc(txt.maxSeconds)}</span>
      <input id="abd-rec-max" class="abd-record-wav-input" type="number" min="10" max="3600" step="10" value="${Math.min(3600, Math.max(10, Number(defaultMaxSeconds) || 600))}" />
    </label>
    <p class="abd-record-wav-hint">${esc(txt.hint)}</p>
  `;

  const footer = document.createElement('div');
  footer.className = 'abd-record-wav-foot';
  footer.innerHTML = `
    <button type="button" class="abd-kit-btn" data-cancel>${esc(txt.cancel)}</button>
    <button type="button" class="abd-kit-btn is-primary" data-start>${esc(txt.start)}</button>
  `;

  let shell = null;
  shell = createModalDialog({
    title: txt.title,
    subtitle: txt.subtitle,
    badge: 'WAV',
    size: 'sm',
    mode: 'modal',
    closedby: 'any',
    draggable: true,
    closeLabel: txt.close,
    content: body,
    footer,
    onClose: () => queueMicrotask(() => shell?.destroy?.()),
  });

  const nameEl = body.querySelector('#abd-rec-name');
  const bitsEl = body.querySelector('#abd-rec-bits');
  const chEl = body.querySelector('#abd-rec-ch');
  const maxEl = body.querySelector('#abd-rec-max');

  footer.querySelector('[data-cancel]').addEventListener('click', () => shell.close());
  footer.querySelector('[data-start]').addEventListener('click', async () => {
    const options = {
      filename: nameEl.value.trim() || defaultName,
      bitDepth: Number(bitsEl.value) === 32 ? 32 : 16,
      channels: Number(chEl.value) === 1 ? 1 : 2,
      maxSeconds: Math.min(3600, Math.max(10, Number(maxEl.value) || 600)),
    };
    shell.close();
    await onStart?.(options);
  });

  shell.open();
  nameEl?.select?.();
  return shell;
}
