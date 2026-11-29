// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E3SampleNumberRepair.ts
//
// Reparación derivada de los bits altos perdidos del número de muestra en
// bancos EIIX/ESI de los CD-ROM de librería. Regla propia: se conserva el
// número almacenado cuando tiene evidencia de nombre; si no, se prueba cada
// página de 256 slots y se elige la única con evidencia estrictamente mejor.
// Es una inferencia, no una medición: measuredHardware=false, sin medir.
// ─────────────────────────────────────────────────────────

const PAGE = 256;
const STRONG = 3; // coincidencia de token del preset basta para conservar
const PITCH = 2;
const TOKEN = 3;
const STOP = new Set(['SAMPLE', 'PRESET', 'EMULAT', 'STRING', 'STRINGS']);

type Variant = 'e3b' | 'e3x' | 'esi';

export interface E3RepairLayout {
  bytes: Uint8Array;
  variant: Variant;
  sampleTable: number;
  sampleArea: number;
  sampleCount: number;
}

export type E3SampleNumberRepair = (
  rawSampleNumber: number,
  originalKey: number,
  presetName: string,
) => number;

const u8 = (b: Uint8Array, o: number): number => (o >= 0 && o < b.length ? b[o] : 0);
const u32 = (b: Uint8Array, o: number): number =>
  (u8(b, o) | (u8(b, o + 1) << 8) | (u8(b, o + 2) << 16) | (u8(b, o + 3) << 24)) >>> 0;

function ascii16(b: Uint8Array, o: number): string {
  let out = '';
  for (let i = 0; i < 16; ++i) {
    const c = u8(b, o + i);
    if (c === 0) break;
    if (c >= 32 && c <= 126) out += String.fromCharCode(c);
  }
  return out.trim();
}

/** Clases de nota presentes en un nombre como `Octave Wave E4` o `C-2`. */
function pitchClasses(name: string): Set<number> {
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const out = new Set<number>();
  for (const m of name.toUpperCase().matchAll(/([A-G])([#B]?)(-?\d)/g)) {
    const v = (base[m[1]] ?? 0) + (m[2] === '#' ? 1 : m[2] === 'B' ? -1 : 0);
    out.add(((v % 12) + 12) % 12);
  }
  return out;
}

/** Tokens del preset con al menos 4 caracteres; evita coincidencias triviales. */
function presetTokens(name: string): string[] {
  return (name.toUpperCase().match(/[A-Z0-9]{4,}/g) ?? []).filter((t) => !STOP.has(t));
}

/**
 * Construye el reparador. EIII clásico no se toca: el hardware lee sólo el byte
 * bajo y el byte siguiente es otro parámetro. Sólo se aplica a e3x/esi con más
 * de 256 muestras, que son los bancos con el número escrito a 8 bits.
 */
export function createE3SampleNumberRepair(layout: E3RepairLayout): E3SampleNumberRepair {
  if (layout.variant === 'e3b') return (raw) => raw & 0xff;

  let maxSlot = 0;
  for (let slot = 1; slot <= layout.sampleCount; ++slot) {
    if (u32(layout.bytes, layout.sampleTable + (slot - 1) * 4) !== 0) maxSlot = slot;
  }
  if (maxSlot <= PAGE) return (raw) => raw & 0x3fff;

  const sampleName = (slot: number): string | null => {
    const raw = u32(layout.bytes, layout.sampleTable + (slot - 1) * 4);
    if (raw === 0 || raw < 0x400000) return null;
    const off = layout.sampleArea + raw - 0x400000;
    if (off < 0 || off + 16 > layout.bytes.length) return null;
    return ascii16(layout.bytes, off);
  };

  const evidence = (slot: number, pc: number, tokens: string[]): number => {
    if (slot < 1 || slot > maxSlot) return -1;
    const name = sampleName(slot);
    if (name === null) return -1;
    let score = pitchClasses(name).has(pc) ? PITCH : 0;
    if (tokens.some((t) => name.toUpperCase().includes(t))) score += TOKEN;
    return score;
  };

  return (raw, originalKey, presetName): number => {
    const stored = raw & 0x3fff;
    const pc = (21 + originalKey) % 12;
    const tokens = presetTokens(presetName);
    let bestScore = evidence(stored, pc, tokens);
    if (bestScore >= STRONG) return stored;
    let best = stored;
    for (let page = 0; page <= Math.floor(maxSlot / PAGE); ++page) {
      const slot = (raw & 0xff) + page * PAGE;
      if (slot === stored) continue;
      const score = evidence(slot, pc, tokens);
      // Un slot ocupado sin coincidencia de nota ni de nombre no es evidencia:
      // ante la duda se conserva el número almacenado.
      if (score >= PITCH && score > bestScore) {
        best = slot;
        bestScore = score;
      }
    }
    return best;
  };
}
