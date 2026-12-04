/**
 * effectsWrapperDelegation.mjs — T7.6: deja de fiarse de una revision a mano.
 *
 * Para cada envoltorio de `ABDEep/Source/DSP/FX` (el `.cpp` que define
 * `<Clase>::process`, sin `FXEngine*`, `FXSlot*`, `FXBase` ni los tests):
 *
 *   1. saca el cuerpo real de `process()` por emparejamiento de llaves, con los
 *      comentarios ya borrados (mencionar un motor en un comentario no cuenta);
 *   2. lee del `.h` los miembros declarados con tipo `abd::dsp::...`;
 *   3. exige que el cuerpo llame a uno de esos miembros (`motor.process(...)`,
 *      `motor_.processFrame(...)`, `ringMod.processSample(...)`, ...).
 *
 * Un envoltorio compuesto (hoy solo `FXHybridReverb`) puede delegar en otro
 * envoltorio de la carpeta por `std::unique_ptr<FX...>`; ese otro se comprueba
 * por su cuenta, asi que la cadena acaba siempre en un motor `abd::dsp`.
 *
 * Que el numero de envoltorios sea 44 es parte de la afirmacion del catalogo
 * (`EFECTOS_CATALOGO_EMULACION.md`): si aparece o desaparece uno, el gate lo dice.
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const NO_ENVOLTORIO = /^FX(?:Engine|Slot|Base|UnitTests)/;
const ESPERADOS = 44;

const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

/** Cuerpo entre llaves que empieza en la primera `{` posterior a `from`. */
function cuerpoDesde(texto, from) {
  const abre = texto.indexOf("{", from);
  if (abre < 0) return null;
  let nivel = 0;
  for (let i = abre; i < texto.length; i++) {
    if (texto[i] === "{") nivel++;
    else if (texto[i] === "}" && --nivel === 0) return texto.slice(abre + 1, i);
  }
  return null;
}

/** Miembros del `.h`: motores `abd::dsp::...` y envoltorios compuestos. */
function miembros(dir, clase) {
  const ruta = join(dir, clase + ".h");
  if (!existsSync(ruta)) return null;
  const texto = sinComentarios(readFileSync(ruta, "utf8"));
  const motores = [...texto.matchAll(/abd::dsp::[\w:]+(?:\s*<[^;{}]*>)?\s+(\w+)\s*;/g)].map((m) => m[1]);
  const compuestos = [...texto.matchAll(/std::unique_ptr\s*<\s*(FX\w+)\s*>\s+(\w+)\s*;/g)]
    .map((m) => ({ clase: m[1], nombre: m[2] }));
  return { motores, compuestos };
}

export function checkEffectsWrapperDelegation(dir, { fail, ok }) {
  if (!existsSync(dir)) { fail(`T7.6 carpeta FX inexistente: ${dir}`); return; }
  const procesos = new Map(); // Clase -> { fichero, cuerpo }
  for (const fichero of readdirSync(dir).filter((f) => f.endsWith(".cpp")).sort()) {
    const texto = sinComentarios(readFileSync(join(dir, fichero), "utf8"));
    for (const m of texto.matchAll(/([\w:]+)::process\s*\(/g)) {
      const clase = m[1];
      if (NO_ENVOLTORIO.test(clase)) continue;
      const cuerpo = cuerpoDesde(texto, m.index + m[0].length);
      if (cuerpo !== null && !procesos.has(clase)) procesos.set(clase, { fichero, cuerpo });
    }
  }

  let delegados = 0;
  for (const [clase, { fichero, cuerpo }] of [...procesos].sort((a, b) => a[0].localeCompare(b[0]))) {
    const mem = miembros(dir, clase);
    if (!mem) { fail(`T7.6 ${clase}: sin ${clase}.h`); continue; }
    const llama = (nombre) => new RegExp(`\\b${nombre}\\s*(?:\\.|->)\\s*\\w+\\s*\\(`).test(cuerpo);
    const directo = mem.motores.filter(llama);
    const compuesto = mem.compuestos.filter((c) => llama(c.nombre) && procesos.has(c.clase));
    if (directo.length || compuesto.length) { delegados++; continue; }
    fail(`T7.6 ${clase}::process() (${fichero}) no llama a ningun motor abd::dsp`);
  }

  if (procesos.size !== ESPERADOS)
    fail(`T7.6 envoltorios FX: ${procesos.size} (esperado ${ESPERADOS})`);
  if (delegados) ok(`envoltorios FX=${procesos.size} con motor abd::dsp en process()=${delegados}`);
}
