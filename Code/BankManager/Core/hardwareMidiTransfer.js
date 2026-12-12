/**
 * @file hardwareMidiTransfer.js
 * @brief Flujo puro de envío (Send) y volcado activo (Fetch) SysEx MIDI conducido por ModelContract.
 */

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (!ms || ms <= 0) { resolve(); return; }
  if (signal?.aborted) { reject(new Error('Aborted')); return; }
  const t = setTimeout(() => { signal?.removeEventListener?.('abort', onAbort); resolve(); }, ms);
  const onAbort = () => { clearTimeout(t); reject(new Error('Aborted')); };
  signal?.addEventListener?.('abort', onAbort, { once: true });
});

export function splitSysexFrames(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const out = [];
  let start = -1;
  for (let i = 0; i < u.length; i += 1) {
    if (u[i] === 0xf0) start = i;
    else if (u[i] === 0xf7 && start >= 0) { out.push(u.subarray(start, i + 1)); start = -1; }
  }
  return out;
}

export function planBankFetch({ contract = null, software = false } = {}) {
  const count = Math.max(1, Number(contract?.bankCapacity) || 128);
  const canAll = Boolean(contract?.buildDumpRequest && (software || contract?.parseDumpResponse));
  return { mode: canAll ? 'bulk' : 'perSlot', count };
}

export function summarizeBankFetch({ patches = [], expected, getProgramAddress = null } = {}) {
  const received = patches.length;
  const total = Number.isFinite(expected) && expected > 0 ? expected : received;
  const addr = typeof getProgramAddress === 'function' ? getProgramAddress : null;
  const from = received > 0 && addr ? addr(patches[0]?.slot ?? 0) : '';
  const to = received > 0 && addr ? addr(patches[received - 1]?.slot ?? received - 1) : '';
  const range = from && to ? ` (${from}–${to})` : '';
  if (!received) return { level: 'error', received, expected: total, range, message: 'Fetch returned no slots' };
  if (received < total) return { level: 'warning', received, expected: total, range, message: `Fetch: ${received}/${total}${range}` };
  return { level: 'success', received, expected: total, range, message: `Fetch OK: ${received}/${total}${range}` };
}

export function extractHardwareTargetsForModel(contract, allContracts = []) {
  if (!contract) return [];
  const byId = new Map((allContracts || []).filter(Boolean).map((c) => [c.modelId, c]));
  const ids = Array.from(new Set([contract.modelId, ...(contract.compatibleModels || [])].filter(Boolean)));
  return ids.map((id) => byId.get(id) || (id === contract.modelId ? contract : null)).filter(Boolean);
}

export async function executeHardwareBankSend({
  service, outPortIdx, contract, presets = [], slotOffset = 0,
  channel = contract?.midi?.defaultChannel ?? 1, delayMs = null, signal = null, onProgress = null,
}) {
  if (!service?.sendRaw || !outPortIdx || !contract?.buildPatchSysEx) throw new Error('MIDI output or contract SysEx writer missing');
  const valid = presets
    .map((p, i) => ({
      slot: slotOffset + (Number.isFinite(Number(p?.index)) ? Number(p.index) : i),
      name: p?.name || `Patch ${i + 1}`,
      rawData: p?.rawData || p?.patchData?.rawData,
    }))
    .filter((p) => p.rawData && p.rawData.length)
    .map((p) => ({ ...p, rawData: p.rawData instanceof Uint8Array ? p.rawData : new Uint8Array(p.rawData) }));

  if (!valid.length) throw new Error('Bank has no SysEx-compatible presets to send');
  const stepDelay = delayMs !== null ? Number(delayMs) : Math.max(5, Number(contract.interMessageDelayMs) || 20);
  let sent = 0;
  for (let i = 0; i < valid.length; i += 1) {
    if (signal?.aborted) return { sent, total: valid.length, cancelled: true };
    const p = valid[i];
    const msg = contract.buildPatchSysEx(p.rawData, p.slot, channel);
    if (!service.sendRaw(outPortIdx, msg)) throw new Error(`Failed sending slot ${p.slot}`);
    sent += 1;
    onProgress?.({ sent, total: valid.length, slot: p.slot, name: p.name });
    if (i + 1 < valid.length && stepDelay > 0) {
      try { await sleep(stepDelay, signal); } catch { return { sent, total: valid.length, cancelled: true }; }
    }
  }
  return { sent, total: valid.length, cancelled: false };
}

function collectIncomingFrames({ service, inPortIdx, idleMs, maxWaitMs, expectedCount, parser, signal, onFrame }) {
  return new Promise((resolve) => {
    const items = [];
    const seenSlots = new Set();
    let settled = false;
    let idleTimer = null;
    const hardTimer = setTimeout(finish, maxWaitMs);
    function finish() {
      if (settled) return;
      settled = true;
      clearTimeout(idleTimer);
      clearTimeout(hardTimer);
      signal?.removeEventListener?.('abort', finish);
      unsub?.();
      resolve(items);
    }
    const bumpIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(finish, idleMs);
    };
    const unsub = service.onMidiInput?.((portIdx, data) => {
      if (inPortIdx && portIdx && portIdx !== inPortIdx) return;
      for (const frame of splitSysexFrames(data)) {
        const parsedList = parser(frame);
        if (!parsedList.length) continue;
        for (const p of parsedList) {
          const slotKey = Number.isFinite(Number(p.slot)) ? Number(p.slot) : items.length;
          if (seenSlots.has(slotKey)) continue;
          seenSlots.add(slotKey);
          items.push({ ...p, slot: slotKey, frame });
        }
        onFrame?.(items.length);
        if (expectedCount > 0 && items.length >= expectedCount) { finish(); return; }
        bumpIdle();
      }
    });
    signal?.addEventListener?.('abort', finish, { once: true });
    bumpIdle();
  });
}

export async function executeHardwareBankFetch({
  service, outPortIdx, inPortIdx = 0, contract, slotOffset = 0, count = null,
  channel = contract?.midi?.defaultChannel ?? 1, timeoutMs = null, delayMs = 20, signal = null, onProgress = null,
}) {
  if (!service?.sendRaw || !outPortIdx || !contract?.buildDumpRequest) throw new Error('MIDI ports or dump request missing');
  const plan = planBankFetch({ contract });
  const total = Math.max(1, Number(count) || plan.count);
  const effTimeout = timeoutMs || contract.dumpTimeoutMs || 3500;
  let captured = [];

  if (plan.mode === 'bulk' && typeof contract.parseDumpResponse === 'function') {
    const req = contract.buildDumpRequest('all', channel);
    const waiter = collectIncomingFrames({
      service, inPortIdx, idleMs: Math.min(1200, effTimeout), maxWaitMs: Math.max(effTimeout, 6000),
      expectedCount: total, parser: (f) => contract.parseDumpResponse(f) || [], signal,
      onFrame: (n) => onProgress?.({ received: n, total }),
    });
    service.sendRaw(outPortIdx, req);
    captured = await waiter;
  } else if (typeof contract.parsePatchSysEx === 'function') {
    for (let i = 0; i < total; i += 1) {
      if (signal?.aborted) break;
      const slot = slotOffset + i;
      const waiter = collectIncomingFrames({
        service, inPortIdx, idleMs: Math.min(600, effTimeout), maxWaitMs: effTimeout,
        expectedCount: 1, parser: (f) => { const p = contract.parsePatchSysEx(f); return p ? [p] : []; }, signal,
      });
      service.sendRaw(outPortIdx, contract.buildDumpRequest(slot, channel));
      const got = await waiter;
      if (got.length) captured.push(...got);
      onProgress?.({ received: captured.length, total, slot });
      if (delayMs > 0 && i + 1 < total) { try { await sleep(delayMs, signal); } catch { break; } }
    }
  }

  const frames = captured.map((c) => c.frame);
  const sysexBytes = new Uint8Array(frames.reduce((s, f) => s + f.length, 0));
  let off = 0;
  for (const f of frames) { sysexBytes.set(f, off); off += f.length; }
  const summary = summarizeBankFetch({ patches: captured, expected: total, getProgramAddress: contract.getProgramAddress });
  return { patches: captured, sysexBytes, summary, cancelled: Boolean(signal?.aborted) };
}
