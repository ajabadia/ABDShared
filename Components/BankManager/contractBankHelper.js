/**
 * @file contractBankHelper.js
 * @brief Utilidades genéricas basadas en ModelContract para cualquier sintetizador de la suite.
 */

import { extractSysexFromSmf } from '../../Code/BankManager/Core/midiSmfExport.js';

function deriveBankLabels(contract, banksCount, programsPerBank) {
  const labels = [];
  for (let i = 0; i < banksCount; i += 1) {
    const addr = typeof contract.getProgramAddress === 'function'
      ? String(contract.getProgramAddress(i * programsPerBank) || '')
      : '';
    const lead = addr.match(/^([A-Za-z]+)/)?.[1];
    labels.push(lead && !labels.includes(lead) ? lead : `Bank ${i + 1}`);
  }
  return labels.length ? labels : ['A'];
}

function deriveHardwareTargets(contract, bankLabels, programsPerBank) {
  const declared = contract.transport?.hardware?.memoryTargets;
  if (Array.isArray(declared) && declared.length) {
    return declared.map((t, i) => ({
      id: String(t.id ?? bankLabels[i] ?? i),
      label: String(t.label ?? `Bank ${t.id ?? bankLabels[i] ?? i + 1}`),
      slotOffset: Math.max(0, Number(t.slotOffset) || 0),
      slotCount: Math.max(1, Number(t.slotCount) || programsPerBank),
      writable: t.writable !== false,
    }));
  }
  return bankLabels.map((label, i) => ({
    id: label,
    label: bankLabels.length > 1 ? `Bank ${label}` : label,
    slotOffset: i * programsPerBank,
    slotCount: programsPerBank,
    writable: true,
  }));
}

export function resolveContractMeta(contract, softwareContract = null) {
  if (!contract || typeof contract !== 'object') {
    throw new Error('ModelContract is required');
  }
  const bankCapacity = Math.max(1, Number(contract.bankCapacity) || 128);
  const banksCount = Math.max(1, Number(contract.banksCount) || 1);
  const programsPerBank = Math.max(1, Number(contract.programsPerBank) || Math.floor(bankCapacity / banksCount));
  const bankLabels = deriveBankLabels(contract, banksCount, programsPerBank);
  const hardwareTargets = deriveHardwareTargets(contract, bankLabels, programsPerBank);
  const scopeModels = Array.from(new Set([
    contract.modelId,
    softwareContract?.modelId,
    ...(contract.compatibleModels || []),
    ...(softwareContract?.compatibleModels || []),
  ].filter(Boolean)));
  const supportsHardwareBulk = Boolean(contract.transport?.hardware?.bulk || contract.transport?.hardware?.write);
  const supportsHardwareDumpRequest = Boolean(contract.transport?.hardware?.dumpRequest);
  const presetSystems = softwareContract?.transport?.software?.systems
    || contract.transport?.software?.systems
    || (contract.transport?.hardware ? ['sysex'] : ['native']);
  const supportsNativeMode = presetSystems.includes('native');
  const supportsSysexMode = presetSystems.includes('sysex');

  return {
    modelId: contract.modelId,
    displayName: contract.displayName || contract.modelId,
    manufacturer: contract.manufacturer || '',
    thumbnail: contract.thumbnail || '',
    bankCapacity,
    banksCount,
    programsPerBank,
    bankLabels,
    hardwareTargets,
    scopeModels,
    supportsHardwareBulk,
    supportsHardwareDumpRequest,
    presetSystems,
    supportsNativeMode,
    supportsSysexMode,
    getProgramAddress: (idx) => {
      if (typeof contract.getProgramAddress === 'function') {
        return contract.getProgramAddress(idx);
      }
      return String(idx + 1).padStart(3, '0');
    },
  };
}

/**
 * Detecta si hay un sintetizador hardware conectado.
 * Prioriza el hook del anfitrión (`getHardwareStatus`) y usa `WebMidiDiscovery` como fallback en standalone.
 */
export async function detectHardwareStatus({
  modelIds = [],
  contracts = [],
  getHardwareStatus = null,
  useWebMidiFallback = false,
  discoveryFactory = null,
} = {}) {
  if (typeof getHardwareStatus === 'function') {
    try {
      const res = await getHardwareStatus();
      if (res?.connected) {
        return { connected: true, deviceName: String(res.deviceName || '') };
      }
      if (!useWebMidiFallback) {
        return { connected: false, deviceName: String(res?.deviceName || '') };
      }
    } catch {
      if (!useWebMidiFallback) return { connected: false, deviceName: '' };
    }
  }
  if (!useWebMidiFallback) return { connected: false, deviceName: '' };
  try {
    let discovery = typeof discoveryFactory === 'function' ? discoveryFactory({ modelIds, contracts }) : null;
    if (!discovery) {
      const { WebMidiDiscovery } = await import('../../Utils/Midi/webMidiDiscovery.js');
      discovery = new WebMidiDiscovery({ contracts, preferredIds: modelIds });
    }
    const results = await discovery.scan?.(250);
    discovery.dispose?.();
    const list = Array.isArray(results) ? results : [];
    const norm = (v) => String(v || '').toLowerCase().replace(/[-_]/g, '');
    const targetIds = Array.isArray(modelIds) ? modelIds.map(norm).filter(Boolean) : [];
    const matched = targetIds.length
      ? list.find((r) => { const hid = norm(r?.hardwareId); return targetIds.includes(hid) || targetIds.some((id) => hid.includes(id)); })
      : list[0];
    return matched
      ? { connected: true, deviceName: String(matched.portName || matched.displayName || matched.hardwareId || '') }
      : { connected: false, deviceName: '' };
  } catch {
    return { connected: false, deviceName: '' };
  }
}

function matchesContractSysex(bytes, contract) {
  const mfr = contract?.sysexManufacturerId;
  if (!Array.isArray(mfr) || !mfr.length) return false;
  if (bytes.length < 2 + mfr.length || bytes[0] !== 0xf0) return false;
  for (let i = 0; i < mfr.length; i += 1) {
    if (bytes[1 + i] !== mfr[i]) return false;
  }
  const mid = contract.sysexModelId;
  if (!mid) return true;
  if (bytes.length <= mid.offset || !Array.isArray(mid.values)) return false;
  if (!mid.values.includes(bytes[mid.offset])) return false;
  if (Array.isArray(mid.multiByte) && mid.multiByte.length) {
    if (bytes.length <= mid.offset + mid.multiByte.length) return false;
    for (let j = 0; j < mid.multiByte.length; j += 1) {
      if (bytes[mid.offset + 1 + j] !== mid.multiByte[j]) return false;
    }
  }
  return true;
}

function safeParsePatches(c, syxBytes, name) {
  try {
    const p = c?.parseFile?.(syxBytes, name || 'bank.syx');
    return Array.isArray(p?.patches) && p.patches.length ? p.patches : undefined;
  } catch { return undefined; }
}

export function createContractSysexDetector(contracts = []) {
  const list = Array.isArray(contracts) ? contracts.filter(Boolean) : [];
  return (bytes, ctx = {}) => {
    if (!bytes || bytes.length < 4) return null;
    if (bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64) {
      const frames = extractSysexFromSmf(bytes);
      for (const frame of frames) {
        for (const c of list) if (matchesContractSysex(frame, c)) {
          const joined = new Uint8Array(frames.reduce((s, f) => s + f.length, 0));
          let o = 0; for (const f of frames) { joined.set(f, o); o += f.length; }
          return { modelId: c.modelId, confidence: 'high', patches: safeParsePatches(c, joined, ctx?.name) };
        }
      }
      return null;
    }
    if (bytes[0] !== 0xf0) return null;
    for (const c of list) {
      if (matchesContractSysex(bytes, c)) return { modelId: c.modelId, confidence: 'high', patches: safeParsePatches(c, bytes, ctx?.name) };
    }
    return null;
  };
}

export function buildModelCatalogFromContracts(contracts = [], { brandLogos = {}, modelCovers = {} } = {}) {
  const list = Array.isArray(contracts) ? contracts.filter(Boolean) : [];
  return list.map((c) => {
    const brand = String(c.manufacturer || 'ABDSynths');
    const brandLogoUrl = brandLogos[brand] || brandLogos[brand.toLowerCase()] || '';
    const thumb = typeof c.thumbnail === 'string' && /^(data:|blob:|https?:|\/)/i.test(c.thumbnail) ? c.thumbnail : '';
    const modelCoverUrl = modelCovers[c.modelId] || thumb;
    return {
      modelId: c.modelId,
      brand,
      modelName: String(c.displayName || c.modelId),
      compatibleModels: Array.isArray(c.compatibleModels) ? [...c.compatibleModels] : [],
      brandLogoUrl,
      modelCoverUrl,
    };
  });
}
