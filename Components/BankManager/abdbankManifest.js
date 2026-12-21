/**
 * ABDShared — Components/BankManager/abdbankManifest.js
 * Lightweight reader for uncompressed manifest.json inside .abdbank ZIP archives.
 * Strictly < 80 lines. Zero external dependencies.
 */

export function readAbdbankManifest(input) {
  const bytes = input instanceof Uint8Array
    ? input
    : (input instanceof ArrayBuffer ? new Uint8Array(input) : null);
  if (!bytes || bytes.length < 30) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const method = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const dataStart = offset + 30 + nameLen + extraLen;
    if (dataStart + compSize > bytes.length) break;

    const name = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLen));
    if (method === 0 && (name === 'manifest.json' || name.endsWith('/manifest.json')) && compSize > 0 && compSize < 8 * 1024 * 1024) {
      try {
        return JSON.parse(decoder.decode(bytes.subarray(dataStart, dataStart + compSize)));
      } catch {
        return null;
      }
    }
    offset = dataStart + compSize;
  }
  return null;
}

export function decodeAbdbankForRegistry(bytes, hints, fallbackModelId, defaultCategory = 'ROM') {
  const rel = String(hints?.relPath || '');
  const fallbackName = rel.split('/').pop() || `${fallbackModelId} Bank`;
  const manifest = readAbdbankManifest(bytes);
  if (!manifest || typeof manifest !== 'object') {
    return {
      modelId: hints?.folderModelId || fallbackModelId,
      confidence: 'high',
      bankName: fallbackName,
      author: 'ABDSynths',
      presetCount: 0,
      presets: [],
      formatId: 'abd_structured_rompler',
    };
  }

  const tones = Array.isArray(manifest.tones) ? manifest.tones : [];
  const kits = Array.isArray(manifest.kits)
    ? manifest.kits
    : (Array.isArray(manifest.drumKits) ? manifest.drumKits : []);
  const presets = [
    ...tones.map((t, idx) => ({
      index: idx,
      programIndex: Number.isFinite(Number(t?.index)) ? Number(t.index) : idx,
      name: String(t?.name || `Tone ${idx + 1}`),
      category: String(t?.category || defaultCategory),
    })),
    ...kits.map((k, idx) => ({
      index: tones.length + idx,
      programIndex: Number.isFinite(Number(k?.index)) ? Number(k.index) : tones.length + idx,
      name: String(k?.name || `Kit ${idx + 1}`),
      category: 'Drums',
    })),
  ];

  const coverDataUrl = manifest.coverWebpDataUrl || manifest.coverDataUrl || manifest.coverUrl || '';
  return {
    modelId: hints?.folderModelId || fallbackModelId,
    confidence: 'high',
    bankName: String(manifest.bankName || fallbackName),
    author: String(manifest.author || 'Roland / ABDSynths'),
    presetCount: presets.length,
    presetNames: presets.map((p) => p.name),
    presets,
    isStructuredRompler: true,
    ...(coverDataUrl ? { coverDataUrl } : {}),
    formatId: 'abd_structured_rompler',
  };
}
