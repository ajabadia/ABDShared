/**
 * @file deduplication.js
 * @brief Huellas SHA-256 y deteccion de presets duplicados en importacion y dentro de bancos.
 */

export const FINGERPRINT_VERSION = 1;

function extractPresetBytes(preset) {
  const raw = preset?.rawData || preset?.sysex || preset?.patchData?.rawData || preset?.patchData?.sysex;
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (Array.isArray(raw) || ArrayBuffer.isView(raw)) return new Uint8Array(raw);
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  return null;
}

function stableJsonPayload(preset) {
  const src = preset?.patchData && typeof preset.patchData === 'object' ? preset.patchData : preset;
  if (!src || typeof src !== 'object') return null;
  const clone = { ...src };
  delete clone.name;
  delete clone.index;
  delete clone.slotLabel;
  delete clone.isFavorite;
  const keys = Object.keys(clone).sort();
  if (!keys.length) return null;
  return new TextEncoder().encode(JSON.stringify(clone, keys));
}

export async function calculateFingerprint(rawData, contract = null) {
  if (!rawData || rawData.length === 0) return '';
  const bytes = contract?.extractSoundBytes ? contract.extractSoundBytes(rawData) : rawData;
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const hashBuffer = await crypto.subtle.digest('SHA-256', view);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function checkDuplicate(fingerprint, existingPatches) {
  if (!fingerprint) return { isDuplicate: false, existingPatch: null };
  const match = existingPatches.find((p) => p.fingerprint === fingerprint);
  return { isDuplicate: !!match, existingPatch: match || null };
}

export function partitionDuplicates(importedPatches, existingPatches, mode = 'allow') {
  if (mode === 'allow') return { accepted: importedPatches, duplicates: [] };
  const accepted = [];
  const duplicates = [];
  const seen = [...existingPatches];

  for (const patch of importedPatches) {
    const duplicate = checkDuplicate(patch.fingerprint, seen);
    if (duplicate.isDuplicate) {
      duplicates.push({ patch, existingPatch: duplicate.existingPatch });
    } else {
      accepted.push(patch);
      seen.push(patch);
    }
  }
  return { accepted, duplicates };
}

export async function computePresetFingerprint(preset, contract = null) {
  if (!preset) return '';
  if (preset.fingerprint) return preset.fingerprint;
  const raw = extractPresetBytes(preset);
  if (raw && raw.length) return calculateFingerprint(raw, contract);
  const jsonBytes = stableJsonPayload(preset);
  if (jsonBytes && jsonBytes.length) return calculateFingerprint(jsonBytes, null);
  return '';
}

/**
 * Agrupa presets duplicados dentro de un banco por huella de SysEx o payload JSON.
 * @returns {Promise<Array<{ fingerprint: string, indices: number[], names: string[] }>>}
 */
export async function findBankDuplicates(presets = [], contract = null) {
  const groups = new Map();
  for (let i = 0; i < presets.length; i++) {
    const p = presets[i];
    const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : i;
    const fp = await computePresetFingerprint(p, contract);
    if (!fp) continue;
    const g = groups.get(fp) || { fingerprint: fp, indices: [], names: [] };
    g.indices.push(slotIdx);
    g.names.push(p?.name || `Patch ${slotIdx + 1}`);
    groups.set(fp, g);
  }
  return Array.from(groups.values()).filter((g) => g.indices.length > 1);
}

/**
 * Busca duplicados entre multiples bancos ({ bank: { relPath, name }, presets }).
 * @returns {Promise<Array<{ fingerprint: string, isCrossBank: boolean, occurrences: Array<{ bankRel: string, bankName: string, slotIdx: number, name: string }> }>>}
 */
export async function findCrossBankDuplicates(bankEntries = [], contract = null) {
  const groups = new Map();
  for (const entry of bankEntries) {
    const bank = entry?.bank || {};
    const bankRel = bank.relPath || bank.name || '';
    const bankName = bank.name || bankRel;
    const list = Array.isArray(entry?.presets) ? entry.presets : [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const slotIdx = Number.isFinite(Number(p?.index)) ? Number(p.index) : i;
      const fp = await computePresetFingerprint(p, contract);
      if (!fp) continue;
      const g = groups.get(fp) || { fingerprint: fp, bankRels: new Set(), occurrences: [] };
      g.bankRels.add(bankRel);
      g.occurrences.push({ bankRel, bankName, slotIdx, name: p?.name || `Patch ${slotIdx + 1}` });
      groups.set(fp, g);
    }
  }
  return Array.from(groups.values())
    .filter((g) => g.occurrences.length > 1)
    .map((g) => ({ fingerprint: g.fingerprint, isCrossBank: g.bankRels.size > 1, occurrences: g.occurrences }));
}
