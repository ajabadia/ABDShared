/**
 * @abdsynths/contracts — MIDI router del contrato NEURONiK
 * ============================================================================
 * Traduce un controlador MIDI (CC 0..127) al parámetro del contrato
 * `neuronik_parameter_spec.json` y al revés.
 *
 * El contrato no guarda números de CC: cada parámetro declara un
 * `semanticRole`, y el CC por defecto sale de ese rol con
 * `getDefaultMidiCC` (tabla GM/GS/XG de semanticRoles.ts). Así la tabla de
 * roles es la única fuente y este fichero no repite ni un número.
 *
 * El router solo ENRUTA: devuelve el parámetro y el valor normalizado 0..1.
 * Pasar ese normalizado al dominio físico (Hz, s, dB) es trabajo de
 * MidiTranslationEngine.
 */

import { getDefaultMidiCC } from './semanticRoles.ts';

const CC_MIN = 0;
const CC_MAX = 127;

/** CC entero y dentro de rango; un valor no numérico cae a 0. */
function clampCc(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return CC_MIN;
  return Math.max(CC_MIN, Math.min(CC_MAX, Math.round(number)));
}

/**
 * Construye el router de un contrato de parámetros.
 * @param {{ parameters?: Array<{ id?: string, semanticRole?: string }> }} spec
 * @returns {{
 *   parameterCount: number,
 *   mappedCount: number,
 *   ccNumbers: () => number[],
 *   unassigned: () => string[],
 *   collisions: () => Array<{ cc: number, kept: string, dropped: string }>,
 *   paramForCc: (cc: number) => string | null,
 *   ccFor: (id: string) => number | null,
 *   routeCc: (cc: number, value?: number) => { id: string, cc: number, raw: number, normalized: number } | null
 * }}
 */
export function createMidiRouter(spec) {
  const parameters = Array.isArray(spec?.parameters) ? spec.parameters : [];

  const ccToParam = new Map();
  const paramToCc = new Map();
  const unassigned = [];
  const collisions = [];

  for (const parameter of parameters) {
    const id = parameter?.id;
    if (!id) continue;

    const cc = getDefaultMidiCC(parameter.semanticRole);
    if (cc === null || cc < CC_MIN || cc > CC_MAX) {
      unassigned.push(id);
      continue;
    }

    const owner = ccToParam.get(cc);
    if (owner !== undefined) {
      // Dos parámetros con el mismo CC: se queda el primero y el choque se
      // declara. Es un defecto del contrato, no un valor que inventar aquí.
      collisions.push({ cc, kept: owner, dropped: id });
      continue;
    }

    ccToParam.set(cc, id);
    paramToCc.set(id, cc);
  }

  return {
    parameterCount: parameters.length,
    mappedCount: paramToCc.size,

    /** CC asignados, de menor a mayor. */
    ccNumbers: () => [...ccToParam.keys()].sort((a, b) => a - b),

    /** Parámetros sin CC por defecto (rol sin mapeo, NRPN o SysEx). */
    unassigned: () => [...unassigned],

    /** Choques de CC detectados al construir el router. */
    collisions: () => collisions.map((collision) => ({ ...collision })),

    /** Parámetro que atiende ese CC, o null. */
    paramForCc: (cc) => ccToParam.get(clampCc(cc)) ?? null,

    /** CC del parámetro, o null si su rol no tiene CC por defecto. */
    ccFor: (id) => paramToCc.get(id) ?? null,

    /**
     * Traduce un mensaje CC completo.
     * @returns {{ id: string, cc: number, raw: number, normalized: number } | null}
     *          null si el CC no está enrutado.
     */
    routeCc(cc, value = CC_MAX) {
      const routedCc = clampCc(cc);
      const id = ccToParam.get(routedCc);
      if (id === undefined) return null;

      const raw = clampCc(value);
      return { id, cc: routedCc, raw, normalized: raw / CC_MAX };
    },
  };
}
