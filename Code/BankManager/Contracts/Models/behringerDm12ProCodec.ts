/**
 * ABDShared — Behringer DeepMind 12 / AbyssMind Pro Extended Preset Codec
 * Preserves extended `patch.params` (`vcf_model`, FX 36..56, ModMatrix 9..32, LFO Ext)
 * inside opaque `native` payloads while allowing lossless 242B downgrade for DM12 SysEx.
 */

import type { ContractFileParse } from '../ModelContract';

export const ABYSSMIND_PRO_ENVELOPE_FORMAT = 'abyssmind-pro-v1';

export interface AbyssMindProNativePayload {
  format: string;
  name: string;
  unpackedBytes: number[];
  params: Record<string, number>;
  meta?: Record<string, unknown>;
}

function normalizeUnpacked242(raw: unknown): Uint8Array {
  const out = new Uint8Array(242);
  if (!Array.isArray(raw) && !(raw instanceof Uint8Array)) return out;
  const len = Math.min(242, raw.length);
  for (let i = 0; i < len; i++) {
    out[i] = Number(raw[i]) & 0xFF;
  }
  return out;
}

export function encodeAbyssMindProNativePayload(input: {
  name?: string;
  unpackedBytes?: Uint8Array | number[];
  params?: Record<string, number>;
  meta?: Record<string, unknown>;
}): Uint8Array {
  const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : 'AbyssMind Patch';
  const unpacked = normalizeUnpacked242(input.unpackedBytes);
  const params = input.params && typeof input.params === 'object' ? { ...input.params } : {};
  const payload: AbyssMindProNativePayload = {
    format: ABYSSMIND_PRO_ENVELOPE_FORMAT,
    name,
    unpackedBytes: Array.from(unpacked),
    params,
    ...(input.meta && typeof input.meta === 'object' ? { meta: input.meta } : {}),
  };
  return new TextEncoder().encode(JSON.stringify(payload));
}

export function decodeAbyssMindProNativePayload(bytes: Uint8Array): {
  name: string;
  unpackedBytes: Uint8Array;
  params: Record<string, number>;
  meta?: Record<string, unknown>;
} | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 3 || bytes[0] !== 0x7B) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<AbyssMindProNativePayload> & {
      parameterState?: Record<string, number>;
    };
    if (!parsed || typeof parsed !== 'object') return null;
    const hasBytes = Array.isArray(parsed.unpackedBytes);
    const rawParams = parsed.params || parsed.parameterState;
    const hasParams = !!rawParams && typeof rawParams === 'object';
    if (!hasBytes && !hasParams) return null;
    const params: Record<string, number> = {};
    if (rawParams && typeof rawParams === 'object') {
      for (const [k, v] of Object.entries(rawParams)) {
        if (typeof v === 'number' && Number.isFinite(v)) params[k] = v;
      }
    }
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      unpackedBytes: normalizeUnpacked242(parsed.unpackedBytes),
      params,
      ...(parsed.meta && typeof parsed.meta === 'object' ? { meta: parsed.meta } : {}),
    };
  } catch {
    return null;
  }
}

export function parseAbyssMindProJsonFile(
  data: Uint8Array,
  filename: string,
  modelId: string,
  getProgramAddress: (index: number) => string,
): ContractFileParse | null {
  if (!(data instanceof Uint8Array) || data.length < 3) return null;
  try {
    const obj = JSON.parse(new TextDecoder().decode(data)) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return null;

    const rawEntries = Array.isArray(obj.patches) ? obj.patches : null;
    const isSingle = !rawEntries && (Array.isArray(obj.unpackedBytes) || (typeof obj.params === 'object' && obj.params !== null));
    if (!rawEntries && !isSingle) return null;

    const list = rawEntries ?? [obj];
    const nowIso = new Date().toISOString();
    const patches = list
      .map((entry, idx) => {
        if (!entry || typeof entry !== 'object') return null;
        const rec = entry as Record<string, unknown>;
        const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : getProgramAddress(idx);
        const params = (rec.params || rec.parameterState || {}) as Record<string, number>;
        const meta = (rec.meta && typeof rec.meta === 'object' ? rec.meta : undefined) as Record<string, unknown> | undefined;
        const unpackedBytes = normalizeUnpacked242(rec.unpackedBytes);
        return {
          name,
          category: typeof meta?.category === 'string' && meta.category ? meta.category : 'Other',
          author: 'AbyssMind Pro',
          tags: [] as string[],
          notes: '',
          originAddress: getProgramAddress(idx),
          rawData: encodeAbyssMindProNativePayload({ name, unpackedBytes, params, meta }),
          isFavorite: Boolean(meta?.favorite),
          creationDate: nowIso,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    if (patches.length === 0) return null;
    const bankName = typeof obj.bankName === 'string' && obj.bankName.trim()
      ? obj.bankName.trim()
      : filename.replace(/\.(abyssbank\.json|abyss\.json|json)$/i, '') || 'AbyssMind Pro Bank';
    return { modelId, bankName, patches, warnings: [] };
  } catch {
    return null;
  }
}
