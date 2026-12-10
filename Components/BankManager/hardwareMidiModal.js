/**
 * @file hardwareMidiModal.js
 * @brief Panel compacto de puertos MIDI In/Out, escucha SysEx en tiempo real y captura al workspace.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { createWebMidiService } from '../../Utils/Midi/webMidiService.js';
import { analyzeSysexHeader } from '../../Code/BankManager/Core/sysexAnalyzer.js';
import { spacedHex } from '../../Code/BankManager/Core/hexDump.js';

const INQUIRY_BYTES = new Uint8Array([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]);

export async function openHardwareMidiModal({
  contracts = [], midiServiceFactory = null, onReceiveSysex = null, onStatusChange = null, L,
}) {
  const service = typeof midiServiceFactory === 'function' ? midiServiceFactory() : createWebMidiService({ sysex: true });
  let unsubDev = null;
  let unsubIn = null;
  let listening = false;
  let selIn = 1;
  let selOut = 1;
  const captured = [];

  const dlg = createModalDialog({
    id: `abd-hw-midi-${Date.now()}`, badge: 'MIDI', size: 'lg', mode: 'modal', closedby: 'any',
    title: L.hwMidiTitle, closeLabel: L.close,
    onClose: () => {
      unsubIn?.(); unsubDev?.();
      service.dispose?.();
      dlg.destroy();
    },
  });

  const render = (statusMsg = '') => {
    const inputs = service.getInputs?.() || [];
    const outputs = service.getOutputs?.() || [];
    if (inputs.length && !inputs.some((p) => p.portIndex === selIn)) selIn = inputs[0].portIndex;
    if (outputs.length && !outputs.some((p) => p.portIndex === selOut)) selOut = outputs[0].portIndex;
    const inOpts = inputs.length ? inputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selIn ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts)}</option>`;
    const outOpts = outputs.length ? outputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selOut ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts)}</option>`;

    const logHtml = captured.length
      ? captured.map((item, idx) => `
          <div class="abd-ubm-un-row">
            <div class="abd-ubm-ficha" style="justify-content:space-between;padding:4px 8px">
              <span><strong>${escHtml(item.header.matchedDisplayName || item.header.manufacturerName || 'SysEx')}</strong> · ${item.bytes.length} ${escHtml(L.bytesLabel)}</span>
              ${onReceiveSysex ? `<button type="button" class="abd-ubm-mini-btn is-primary" data-save-idx="${idx}">${escHtml(L.saveCaptured)}</button>` : ''}
            </div>
            <div class="abd-ubm-hex">${escHtml(spacedHex(item.bytes.subarray(0, 24)))}</div>
          </div>`).join('')
      : `<div class="abd-ubm-empty">${escHtml(L.capturedSysex)}: 0</div>`;

    dlg.body.innerHTML = `
      <div class="abd-ubm-form">
        <label class="abd-ubm-field"><span>${escHtml(L.midiInput)}</span><select class="abd-ubm-input" data-el="midi-in">${inOpts}</select></label>
        <label class="abd-ubm-field"><span>${escHtml(L.midiOutput)}</span><select class="abd-ubm-input" data-el="midi-out">${outOpts}</select></label>
        <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:flex-start">
          <button type="button" class="abd-ubm-btn" data-act="refresh-ports">${escHtml(L.refreshPorts)}</button>
          <button type="button" class="abd-ubm-btn${listening ? ' is-danger' : ' is-primary'}" data-act="toggle-listen">${escHtml(listening ? L.stopListen : L.listenSysex)}</button>
          <button type="button" class="abd-ubm-btn" data-act="send-inquiry"${outputs.length ? '' : ' disabled'}>${escHtml(L.sendInquiry)}</button>
        </div>
        <div class="abd-ubm-field--full" style="max-height:240px;overflow:auto">${logHtml}</div>
        <div class="abd-ubm-field--full abd-ubm-status" data-el="midi-status">${escHtml(statusMsg)}</div>
      </div>`;
  };

  const ok = await service.init?.();
  if (!ok) {
    dlg.body.innerHTML = `<div class="abd-ubm-empty">${escHtml(L.midiUnsupported)}</div>`;
    dlg.open();
    return dlg;
  }

  unsubDev = service.onDeviceChange?.(() => {
    render('');
    const outs = service.getOutputs?.() || [];
    onStatusChange?.({ connected: outs.length > 0, deviceName: outs[0]?.name || '' });
  });

  unsubIn = service.onMidiInput?.((portIdx, data) => {
    if (!listening) return;
    if (selIn && portIdx !== selIn) return;
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
    if (!bytes.length || bytes[0] !== 0xf0) return;
    captured.unshift({ bytes, header: analyzeSysexHeader(bytes, contracts) });
    if (captured.length > 30) captured.pop();
    render(`${L.capturedSysex}: ${captured.length}`);
  });

  dlg.body.addEventListener('change', (ev) => {
    if (ev.target.matches?.('[data-el="midi-in"]')) selIn = Number(ev.target.value) || 0;
    if (ev.target.matches?.('[data-el="midi-out"]')) selOut = Number(ev.target.value) || 0;
  });

  dlg.body.addEventListener('click', async (ev) => {
    const saveEl = ev.target.closest?.('[data-save-idx]');
    if (saveEl && onReceiveSysex) {
      const entry = captured[Number(saveEl.dataset.saveIdx)];
      if (entry) await onReceiveSysex(entry.bytes, entry.header);
      return;
    }
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'refresh-ports') { render(''); return; }
    if (act === 'toggle-listen') { listening = !listening; render(''); return; }
    if (act === 'send-inquiry' && selOut) { service.sendRaw?.(selOut, INQUIRY_BYTES); render(L.sendInquiry); }
  });

  render('');
  dlg.open();
  return dlg;
}
