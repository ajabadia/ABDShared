/**
 * @file hardwareTransferModal.js
 * @brief Modal de transferencia MIDI activa (Enviar banco a HW / Recibir volcado desde HW).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { createWebMidiService } from '../../Utils/Midi/webMidiService.js';
import {
  executeHardwareBankFetch,
  executeHardwareBankSend,
  extractHardwareTargetsForModel,
} from '../../Code/BankManager/Core/hardwareMidiTransfer.js';
import { resolveContractMeta } from './contractBankHelper.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';

const readPref = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const writePref = (k, v) => { try { if (v) localStorage.setItem(k, v); } catch { /* ignore */ } };

function resolvePreferredPort(ports = [], key, fallback = 1) {
  if (!ports.length) return 0;
  const saved = readPref(key);
  const hit = saved ? ports.find((p) => p.name === saved) : null;
  return hit ? hit.portIndex : (ports.some((p) => p.portIndex === fallback) ? fallback : ports[0].portIndex);
}

export async function openHardwareTransferModal({
  mode = 'send', bank = null, presets = [], contract = null, allContracts = [],
  midiServiceFactory = null, selectedTarget = null, onImportSysexBytes = null, locale = 'en', L: customL,
}) {
  const isEs = locale === 'es';
  const L = customL || getUnifiedBankLabels(locale);
  const isFetch = mode === 'fetch';
  const service = typeof midiServiceFactory === 'function' ? midiServiceFactory() : createWebMidiService({ sysex: true });

  const candidates = extractHardwareTargetsForModel(contract, allContracts)
    .filter((c) => (isFetch ? typeof c?.buildDumpRequest === 'function' : typeof c?.buildPatchSysEx === 'function'));
  let selModelId = candidates.find((c) => c.modelId === contract?.modelId)?.modelId || candidates[0]?.modelId || contract?.modelId || '';
  let selTargetId = selectedTarget?.id || 'all';
  let selIn = 1;
  let selOut = 1;
  let running = false;
  let abortCtrl = null;
  let statusMsg = '';

  const dlg = createModalDialog({
    id: `abd-hw-transfer-${Date.now()}`, badge: isFetch ? 'FETCH' : 'SEND', size: 'md', mode: 'modal', closedby: 'any',
    title: isFetch ? (L.fetchHwBtn || (isEs ? 'Recibir de HW' : 'Fetch from HW')) : (L.hwConfirmTitle || 'Hardware Transfer'),
    closeLabel: L.close,
    onClose: () => { abortCtrl?.abort?.(); service.dispose?.(); dlg.destroy(); },
  });

  const activeContract = () => candidates.find((c) => c.modelId === selModelId) || contract;
  const targetsForContract = (c) => {
    if (!c) return [];
    const meta = resolveContractMeta(c);
    return meta.hardwareTargets.filter((t) => isFetch || t.writable !== false);
  };

  const render = () => {
    const inputs = service.getInputs?.() || [];
    const outputs = service.getOutputs?.() || [];
    if (inputs.length && !inputs.some((p) => p.portIndex === selIn)) selIn = inputs[0].portIndex;
    if (outputs.length && !outputs.some((p) => p.portIndex === selOut)) selOut = outputs[0].portIndex;
    const c = activeContract();
    const hwTargets = targetsForContract(c);
    if (!isFetch && selTargetId === 'all') selTargetId = hwTargets[0]?.id || 'all';
    if (selTargetId !== 'all' && hwTargets.length && !hwTargets.some((t) => t.id === selTargetId)) selTargetId = hwTargets[0].id;

    const modelOpts = candidates.length
      ? candidates.map((m) => `<option value="${escAttr(m.modelId)}"${m.modelId === selModelId ? ' selected' : ''}>${escHtml(m.displayName || m.modelId)}</option>`).join('')
      : `<option value="">${escHtml(isEs ? 'Sin contrato SysEx compatible' : 'No compatible SysEx contract')}</option>`;
    const targetOpts = [
      ...(isFetch ? [`<option value="all"${selTargetId === 'all' ? ' selected' : ''}>${escHtml(isEs ? 'Memoria completa' : 'Full memory')} (${c?.bankCapacity || 128})</option>`] : []),
      ...hwTargets.map((t) => `<option value="${escAttr(t.id)}"${t.id === selTargetId ? ' selected' : ''}>${escHtml(t.label)} (${t.slotCount})</option>`),
    ].join('');
    const inOpts = inputs.length ? inputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selIn ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts || 'None')}</option>`;
    const outOpts = outputs.length ? outputs.map((p) => `<option value="${p.portIndex}"${p.portIndex === selOut ? ' selected' : ''}>${escHtml(p.name)}</option>`).join('') : `<option value="0">${escHtml(L.noPorts || 'None')}</option>`;

    const sysexCount = presets.filter((p) => (p?.rawData || p?.patchData?.rawData)?.length).length;
    const infoLine = isFetch
      ? (isEs ? `Recibirá un volcado SysEx desde MIDI In y lo guardará en el workspace.` : `Receives SysEx dump via MIDI In and imports it into the workspace.`)
      : `${escHtml(bank?.name || '')} · ${sysexCount}/${presets.length} ${escHtml(L.presetsCount || 'presets')}`;
    const canGo = !running && Boolean(c && selOut && (isFetch ? selIn && typeof c.buildDumpRequest === 'function' : sysexCount > 0 && typeof c.buildPatchSysEx === 'function'));

    dlg.body.innerHTML = `
      <div class="abd-ubm-form">
        <div class="abd-ubm-field abd-ubm-field--full"><strong>${infoLine}</strong></div>
        <label class="abd-ubm-field"><span>${escHtml(L.modelLabel || 'Model')}</span><select class="abd-ubm-input" data-el="tx-model"${running ? ' disabled' : ''}>${modelOpts}</select></label>
        <label class="abd-ubm-field"><span>${escHtml(L.hwTargetLabel || 'Target')}</span><select class="abd-ubm-input" data-el="tx-target"${running ? ' disabled' : ''}>${targetOpts}</select></label>
        <label class="abd-ubm-field"><span>${escHtml(L.midiOutput || 'MIDI Out')}</span><select class="abd-ubm-input" data-el="tx-out"${running ? ' disabled' : ''}>${outOpts}</select></label>
        ${isFetch ? `<label class="abd-ubm-field"><span>${escHtml(L.midiInput || 'MIDI In')}</span><select class="abd-ubm-input" data-el="tx-in"${running ? ' disabled' : ''}>${inOpts}</select></label>` : ''}
        <div class="abd-ubm-field--full abd-ubm-pane-acts" style="justify-content:flex-end">
          ${running ? `<button type="button" class="abd-ubm-btn is-danger" data-act="tx-cancel">${escHtml(L.cancelBtn || 'Cancel')}</button>` : ''}
          <button type="button" class="abd-ubm-btn is-primary" data-act="tx-run"${canGo ? '' : ' disabled'}>${escHtml(isFetch ? (L.fetchHwBtn || 'Fetch from HW') : (L.hwConfirmSendBtn || 'Dump to Hardware'))}</button>
        </div>
        <div class="abd-ubm-field--full abd-ubm-status" data-el="tx-status">${escHtml(statusMsg)}</div>
      </div>`;
  };

  const ok = await service.init?.();
  if (!ok) {
    dlg.body.innerHTML = `<div class="abd-ubm-empty">${escHtml(L.midiUnsupported || 'Web MIDI unavailable')}</div>`;
    dlg.open();
    return dlg;
  }
  selIn = resolvePreferredPort(service.getInputs?.() || [], 'abdsynths.midiInPort', 1);
  selOut = resolvePreferredPort(service.getOutputs?.() || [], 'abdsynths.midiOutPort', 1);

  dlg.body.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.matches?.('[data-el="tx-model"]')) { selModelId = t.value; render(); }
    else if (t.matches?.('[data-el="tx-target"]')) { selTargetId = t.value; }
    else if (t.matches?.('[data-el="tx-out"]')) { selOut = Number(t.value) || 0; writePref('abdsynths.midiOutPort', service.getOutputs?.().find((p) => p.portIndex === selOut)?.name || ''); render(); }
    else if (t.matches?.('[data-el="tx-in"]')) { selIn = Number(t.value) || 0; writePref('abdsynths.midiInPort', service.getInputs?.().find((p) => p.portIndex === selIn)?.name || ''); render(); }
  });

  dlg.body.addEventListener('click', async (ev) => {
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'tx-cancel') { abortCtrl?.abort(); return; }
    if (act !== 'tx-run' || running) return;
    const c = activeContract();
    const tgt = targetsForContract(c).find((x) => x.id === selTargetId);
    const slotOffset = tgt ? tgt.slotOffset : 0;
    const count = tgt ? tgt.slotCount : (c?.bankCapacity || 128);
    running = true; abortCtrl = new AbortController();
    statusMsg = isEs ? 'Transfiriendo...' : 'Transferring...';
    render();
    try {
      if (isFetch) {
        const res = await executeHardwareBankFetch({
          service, outPortIdx: selOut, inPortIdx: selIn, contract: c, slotOffset, count, signal: abortCtrl.signal,
          onProgress: ({ received, total }) => { const el = dlg.body.querySelector('[data-el="tx-status"]'); if (el) el.textContent = `${received}/${total}...`; },
        });
        statusMsg = res.summary.message;
        if (res.sysexBytes.length && typeof onImportSysexBytes === 'function') {
          const slug = String(c?.modelId || 'fetch').replace(/[^a-z0-9_-]+/gi, '-');
          await onImportSysexBytes(res.sysexBytes, { contract: c, suggestedName: `${slug}_${tgt?.id || 'dump'}_${Date.now()}.syx`, summary: res.summary });
        }
      } else {
        const res = await executeHardwareBankSend({
          service, outPortIdx: selOut, contract: c, presets, slotOffset, signal: abortCtrl.signal,
          onProgress: ({ sent, total, name }) => { const el = dlg.body.querySelector('[data-el="tx-status"]'); if (el) el.textContent = `${sent}/${total}: ${name}`; },
        });
        statusMsg = res.cancelled ? (isEs ? `Cancelado (${res.sent}/${res.total})` : `Cancelled (${res.sent}/${res.total})`) : (isEs ? `Enviado OK (${res.sent}/${res.total})` : `Sent OK (${res.sent}/${res.total})`);
      }
    } catch (err) {
      statusMsg = err?.message || 'MIDI transfer failed';
    } finally {
      running = false; abortCtrl = null; render();
    }
  });

  render(); dlg.open();
  return dlg;
}
