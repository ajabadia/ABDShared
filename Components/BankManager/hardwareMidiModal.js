/**
 * @file hardwareMidiModal.js
 * @brief Botón transversal + panel MIDI: autodetección hardware, puertos In/Out y captura SysEx.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { createWebMidiService } from '../../Utils/Midi/webMidiService.js';
import { WebMidiDiscovery } from '../../Utils/Midi/webMidiDiscovery.js';
import { analyzeSysexHeader } from '../../Code/BankManager/Core/sysexAnalyzer.js';
import { spacedHex } from '../../Code/BankManager/Core/hexDump.js';
import { detectHardwareStatus } from './contractBankHelper.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';

const INQUIRY_BYTES = new Uint8Array([0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7]);

export async function openHardwareMidiModal({
  contracts = [], midiServiceFactory = null, discoveryFactory = null, onReceiveSysex = null, onStatusChange = null, locale = 'en', L: customL,
}) {
  const L = customL || getUnifiedBankLabels(locale);
  const service = typeof midiServiceFactory === 'function' ? midiServiceFactory() : createWebMidiService({ sysex: true });
  let unsubDev = null;
  let unsubIn = null;
  let listening = false;
  let selIn = 1;
  let selOut = 1;
  const captured = [];
  let detected = [];

  const dlg = createModalDialog({
    id: `abd-hw-midi-${Date.now()}`, badge: 'MIDI', size: 'lg', mode: 'modal', closedby: 'any',
    title: L.hwMidiTitle, closeLabel: L.close,
    onClose: () => { unsubIn?.(); unsubDev?.(); service.dispose?.(); dlg.destroy(); },
  });

  const scanHardware = async () => {
    try {
      const disc = typeof discoveryFactory === 'function' ? discoveryFactory() : new WebMidiDiscovery({ contracts });
      const res = await disc.scan?.(250);
      disc.dispose?.();
      detected = Array.isArray(res) ? res : [];
    } catch { detected = []; }
    if (detected.length) onStatusChange?.({ connected: true, deviceName: detected[0]?.portName || detected[0]?.displayName || '' });
    render(detected.length ? `${L.detectedHardwareTitle}: ${detected.length}` : L.noHardwareDetected);
  };

  const render = (statusMsg = '') => {
    const inputs = service.getInputs?.() || [];
    const outputs = service.getOutputs?.() || [];
    if (inputs.length && !inputs.some((p) => p.portIndex === selIn)) selIn = inputs[0].portIndex;
    if (outputs.length && !outputs.some((p) => p.portIndex === selOut)) selOut = outputs[0].portIndex;
    const inOpts = inputs.length ? inputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selIn ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts)}</option>`;
    const outOpts = outputs.length ? outputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selOut ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts)}</option>`;
    const detHtml = detected.length
      ? detected.map((d) => `<span class="abd-ubm-tag is-pro">${escHtml(d.displayName || d.hardwareId || 'HW')} (${escHtml(d.portName || '')})</span>`).join('')
      : `<span class="abd-ubm-card-sub">${escHtml(L.noHardwareDetected)}</span>`;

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
        <div class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.detectedHardwareTitle)}</span><div class="abd-ubm-chips">${detHtml}</div></div>
        <label class="abd-ubm-field"><span>${escHtml(L.midiInput)}</span><select class="abd-ubm-input" data-el="midi-in">${inOpts}</select></label>
        <label class="abd-ubm-field"><span>${escHtml(L.midiOutput)}</span><select class="abd-ubm-input" data-el="midi-out">${outOpts}</select></label>
        <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:flex-start">
          <button type="button" class="abd-ubm-btn is-primary" data-act="scan-hw">${escHtml(L.scanHardwareBtn)}</button>
          <button type="button" class="abd-ubm-btn" data-act="refresh-ports">${escHtml(L.refreshPorts)}</button>
          <button type="button" class="abd-ubm-btn${listening ? ' is-danger' : ''}" data-act="toggle-listen">${escHtml(listening ? L.stopListen : L.listenSysex)}</button>
          <button type="button" class="abd-ubm-btn" data-act="send-inquiry"${outputs.length ? '' : ' disabled'}>${escHtml(L.sendInquiry)}</button>
        </div>
        <div class="abd-ubm-field--full" style="max-height:220px;overflow:auto">${logHtml}</div>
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
    if (!listening || (selIn && portIdx !== selIn)) return;
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
    if (!bytes.length || bytes[0] !== 0xf0) return;
    captured.unshift({ bytes, header: analyzeSysexHeader(bytes, contracts) });
    if (captured.length > 30) captured.pop();
    render(`${L.capturedSysex}: ${captured.length}`);
  });

  dlg.body.addEventListener('change', (ev) => {
    if (ev.target.matches?.('[data-el="midi-in"]')) {
      selIn = Number(ev.target.value) || 0;
      const name = (service.getInputs?.() || []).find((p) => p.portIndex === selIn)?.name || '';
      try { if (name) localStorage.setItem('abdsynths.midiInPort', name); } catch { /* ignore */ }
    }
    if (ev.target.matches?.('[data-el="midi-out"]')) {
      selOut = Number(ev.target.value) || 0;
      const name = (service.getOutputs?.() || []).find((p) => p.portIndex === selOut)?.name || '';
      try { if (name) localStorage.setItem('abdsynths.midiOutPort', name); } catch { /* ignore */ }
      if (selOut > 0 && name) onStatusChange?.({ connected: true, deviceName: name });
    }
  });

  dlg.body.addEventListener('click', async (ev) => {
    const saveEl = ev.target.closest?.('[data-save-idx]');
    if (saveEl && onReceiveSysex) {
      const entry = captured[Number(saveEl.dataset.saveIdx)];
      if (entry) await onReceiveSysex(entry.bytes, entry.header);
      return;
    }
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'scan-hw') { await scanHardware(); return; }
    if (act === 'refresh-ports') { render(''); return; }
    if (act === 'toggle-listen') { listening = !listening; render(''); return; }
    if (act === 'send-inquiry' && selOut) { service.sendRaw?.(selOut, INQUIRY_BYTES); render(L.sendInquiry); }
  });

  render('');
  dlg.open();
  return dlg;
}

export function createHardwareMidiButton({ contracts = [], onReceiveSysex = null, onStatusChange = null, locale = 'en', discoveryFactory = null } = {}) {
  const L = getUnifiedBankLabels(locale);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'abd-ubm-hw-pill';
  btn.textContent = L.midiHardwareBtn || 'MIDI';

  const applyStatus = (st) => {
    const online = Boolean(st?.connected);
    btn.classList.toggle('is-online', online);
    btn.title = online ? (st.deviceName || L.hwConnected) : L.hwDisconnected;
    onStatusChange?.({ connected: online, deviceName: String(st?.deviceName || '') });
  };
  const refreshStatus = async () => {
    const st = await detectHardwareStatus({ contracts, useWebMidiFallback: true, discoveryFactory });
    applyStatus(st);
    return st;
  };
  btn.addEventListener('click', () => openHardwareMidiModal({ contracts, onReceiveSysex, onStatusChange: applyStatus, discoveryFactory, locale }));
  refreshStatus();
  return { element: btn, refreshStatus };
}
