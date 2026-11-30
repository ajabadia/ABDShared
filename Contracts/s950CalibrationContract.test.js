/**
 * La tabla `calibrationCurves[]` de `Code/SynthCore/S950Calibration.h` es la fuente
 * autoritativa de la FORMA de las seis curvas del Akai S950. Este test es lo que
 * impide que las copias se separen: el contrato (`s950_calibration.json`) y el
 * esquema (`s950-calibration.schema.json`) se comparan contra el header, no contra
 * su vecino.
 *
 * POR QUE UN TEST Y NO UN GENERADOR CON `--check`. La direccion de una curva ya se
 * contradijo una vez en los tres sitios a la vez: la tabla decia `true` para el
 * tiempo de envolvente y las otras dos copias decian `false`. El contrato es un
 * documento —su `description` y sus `notes` explican decisiones que ningun generador
 * puede deducir del C++—, y ademas el esquema dice en prosa que curvas suben con el
 * byte. Un generador del contrato solo podria comprobar el contrato; la mitad del
 * problema esta en el esquema. Y esto corre en el mismo `npm test` que ya corre CI,
 * sin un segundo lenguaje ni un paso que alguien tenga que acordarse de ejecutar.
 *
 * SI EL PARSER NO ENTIENDE EL HEADER, ESTE TEST FALLA. No se salta la fila ni se
 * compara contra una lista vacia: un test que se calla cuando no entiende el fichero
 * es peor que no tener test, porque parece que avisa.
 */

import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const contractsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.dirname(contractsDir);

const HEADER_PATH = path.join(repoRoot, 'Code', 'SynthCore', 'S950Calibration.h');
const CONTRACT_PATH = path.join(contractsDir, 's950_calibration.json');
const SCHEMA_PATH = path.join(contractsDir, 's950-calibration.schema.json');

/** Las columnas de la tabla que el contrato repite, con el mismo nombre. */
const CURVE_FIELDS = [
  'code',
  'name',
  'unit',
  'axisLabel',
  'storedLo',
  'storedHi',
  'risesWithStored',
  'logarithmic',
  'positiveOnly',
  'allowExtrapolation',
];

/** Una fila de la tabla tiene una columna por campo declarado, mas el id del enum. */
const ROW_COLUMNS = CURVE_FIELDS.length + 1;

/**
 * Trocea una fila por comas de PRIMER nivel. Las comas dentro de una cadena no
 * cuentan: hoy no hay ninguna, y el dia que la haya esta funcion no tiene que
 * cambiar para que el test siga mirando lo mismo.
 * @param {string} row
 * @param {string} where
 * @returns {string[]}
 */
function splitRow(row, where) {
  const tokens = [];
  let current = '';
  let inString = false;

  for (let i = 0; i < row.length; i++) {
    const char = row[i];

    if (inString) {
      current += char;
      if (char === '\\') {
        current += row[++i] ?? '';
        continue;
      }
      if (char === '"') inString = false;
      continue;
    }

    if (char === '"') {
      inString = true;
      current += char;
      continue;
    }

    if (char === ',') {
      tokens.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (inString) throw new Error(`${where}: una cadena sin cerrar`);
  if (current.trim() !== '') tokens.push(current.trim());
  return tokens;
}

/**
 * Parsea `calibrationCurves[]` linea a linea. Lanza en vez de devolver una fila a
 * medias, por el mismo motivo que el test existe.
 * @param {string} source
 * @returns {Array<Record<string, string | number | boolean>>}
 */
function parseHeaderCurves(source) {
  const table = source.match(/inline constexpr CalCurveInfo calibrationCurves\[\]\s*=\s*\{([\s\S]*?)\n\s*\};/);
  if (table === null)
    throw new Error('S950Calibration.h: no se encuentra `inline constexpr CalCurveInfo calibrationCurves[] = {...};`');

  const rows = [...table[1].matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]);
  if (rows.length === 0) throw new Error('S950Calibration.h: la tabla calibrationCurves[] esta vacia');

  return rows.map((row, index) => {
    const where = `S950Calibration.h, fila ${index + 1}`;
    const tokens = splitRow(row, where);

    if (tokens.length !== ROW_COLUMNS)
      throw new Error(`${where}: ${tokens.length} columnas, se esperaban ${ROW_COLUMNS}: ${row.trim()}`);

    const id = tokens[0].match(/^CalCurveId::([A-Za-z0-9_]+)$/);
    if (id === null) throw new Error(`${where}: la primera columna no es un CalCurveId: ${tokens[0]}`);

    const text = (token, column) => {
      if (!token.startsWith('"') || !token.endsWith('"'))
        throw new Error(`${where}: la columna ${column} no es una cadena: ${token}`);
      return JSON.parse(token);
    };

    const integer = (token, column) => {
      if (!/^-?\d+$/.test(token))
        throw new Error(`${where}: la columna ${column} no es un entero: ${token}`);
      return Number(token);
    };

    const boolean = (token, column) => {
      if (token !== 'true' && token !== 'false')
        throw new Error(`${where}: la columna ${column} no es true/false: ${token}`);
      return token === 'true';
    };

    return {
      enumId: id[1],
      code: text(tokens[1], 'code'),
      name: text(tokens[2], 'name'),
      unit: text(tokens[3], 'unit'),
      axisLabel: text(tokens[4], 'axisLabel'),
      storedLo: integer(tokens[5], 'storedLo'),
      storedHi: integer(tokens[6], 'storedHi'),
      risesWithStored: boolean(tokens[7], 'risesWithStored'),
      logarithmic: boolean(tokens[8], 'logarithmic'),
      positiveOnly: boolean(tokens[9], 'positiveOnly'),
      allowExtrapolation: boolean(tokens[10], 'allowExtrapolation'),
    };
  });
}

/** Conectores que pueden separar dos codigos dentro de la frase. */
const CONNECTORS = new Set(['y', 'e', 'o', 'u']);

/**
 * Las curvas que la prosa nombra detras de "es <valor> en ...". Se corta cuando
 * empieza la explicacion, para que el motivo de la frase no se lea como un codigo.
 * @param {string} flat
 * @param {'true' | 'false'} value
 * @param {Set<string>} known
 * @returns {string[] | null} null si la frase no existe.
 */
function codesAfterClaim(flat, value, known) {
  const marker = new RegExp(`\\bes ${value} en\\s+`, 'i');
  const match = marker.exec(flat);
  if (match === null) return null;

  const rest = flat.slice(match.index + match[0].length);
  const found = [];

  for (let i = 0; i < rest.length; ) {
    if (/[\s,]/.test(rest[i])) {
      i += 1;
      continue;
    }

    const word = /^[A-Za-z][A-Za-z0-9]*/.exec(rest.slice(i));
    if (word === null) break;

    if (known.has(word[0])) {
      found.push(word[0]);
      i += word[0].length;
      continue;
    }

    if (CONNECTORS.has(word[0])) {
      i += word[0].length;
      continue;
    }

    break;
  }

  return found;
}

/**
 * Las dos listas de una frase de direccion, sin suponer que este bien escrita.
 * @param {string} label
 * @param {string} text
 * @param {Set<string>} known
 * @returns {{ truthy: string[], falsy: string[] }}
 */
function claimsFor(label, text, known) {
  const flat = text.replace(/\s+/g, ' ');
  const truthy = codesAfterClaim(flat, 'true', known);
  const falsy = codesAfterClaim(flat, 'false', known);

  if (truthy === null || falsy === null)
    throw new Error(`${label}: falta la frase "es true en ..." o "es false en ..."`);

  for (const [value, list] of [
    ['true', truthy],
    ['false', falsy],
  ]) {
    if (list.length === 0)
      throw new Error(`${label}: "es ${value} en ..." no nombra ni una curva del header`);
    if (new Set(list).size !== list.length)
      throw new Error(`${label}: "es ${value} en ..." repite una curva (${list.join(', ')})`);
  }

  const both = truthy.filter((code) => falsy.includes(code));
  if (both.length > 0) throw new Error(`${label}: ${both.join(', ')} esta en las dos listas`);

  return { truthy, falsy };
}

const headerSource = readFileSync(HEADER_PATH, 'utf8');
const curves = parseHeaderCurves(headerSource);
const contract = JSON.parse(readFileSync(CONTRACT_PATH, 'utf8'));
const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
const curveSchema = schema.properties.curves.items;
const knownCodes = new Set(curves.map((curve) => curve.code));

/** Compara una frase de direccion con lo que dice la tabla. */
function expectDirectionMatchesHeader(label, text) {
  const { truthy, falsy } = claimsFor(label, text, knownCodes);

  expect([...truthy].sort(), `${label}: curvas que suben con el byte`).toEqual(
    curves.filter((curve) => curve.risesWithStored).map((curve) => curve.code).sort()
  );
  expect([...falsy].sort(), `${label}: curvas que bajan con el byte`).toEqual(
    curves.filter((curve) => !curve.risesWithStored).map((curve) => curve.code).sort()
  );
}

describe('el contrato S950 contra la tabla del header', () => {
  it('el header se parsea entero: una curva por fila, y sin codigos repetidos', () => {
    expect(curves.length).toBeGreaterThan(0);
    expect(new Set(curves.map((curve) => curve.code)).size).toBe(curves.length);
    for (const curve of curves) {
      expect(curve.storedLo, `${curve.code}: storedLo < storedHi`).toBeLessThan(curve.storedHi);
      expect(curve.unit, `${curve.code}: unidad`).not.toBe('');
    }
  });

  it('el contrato repite la tabla, columna a columna y en el mismo orden', () => {
    expect(contract.curves, 'numero de curvas').toHaveLength(curves.length);

    curves.forEach((row, index) => {
      const copy = contract.curves[index];
      const where = `contrato, curva ${index + 1} (${row.code})`;

      for (const field of CURVE_FIELDS) expect(copy[field], `${where}: ${field}`).toEqual(row[field]);
    });

    // El orden es parte del contrato: el motor indexa sus puntos con el entero del
    // enum, y una tabla reordenada haria que cada curva leyera los de otra.
    expect(contract.curves.map((curve) => curve.code)).toEqual(curves.map((curve) => curve.code));
  });

  it('cada curva del contrato tiene exactamente las claves que exige el esquema', () => {
    const required = [...curveSchema.required].sort();

    for (const curve of contract.curves)
      expect(Object.keys(curve).sort(), `claves de ${curve.code}`).toEqual(required);

    // `additionalProperties: false` no lo ejecuta nadie sin un validador de esquemas:
    // esta es la comprobacion que lo hace de verdad.
    expect(curveSchema.additionalProperties).toBe(false);
  });

  it('el esquema admite los rangos de panel y las unidades que declara el header', () => {
    const lo = curveSchema.properties.storedLo;
    const hi = curveSchema.properties.storedHi;

    for (const curve of curves) {
      expect(curve.storedLo, `${curve.code}: storedLo por debajo del minimo del esquema`).toBeGreaterThanOrEqual(lo.minimum);
      expect(curve.storedLo, `${curve.code}: storedLo por encima del maximo del esquema`).toBeLessThanOrEqual(lo.maximum);
      expect(curve.storedHi, `${curve.code}: storedHi por debajo del minimo del esquema`).toBeGreaterThanOrEqual(hi.minimum);
      expect(curve.storedHi, `${curve.code}: storedHi por encima del maximo del esquema`).toBeLessThanOrEqual(hi.maximum);
    }

    // El VCF amount llega a +-50 y es la razon de que almacenar "lo que cubre" y no
    // "0..99" sea un campo del contrato y no una constante.
    expect([...curveSchema.properties.unit.enum].sort()).toEqual([...new Set(curves.map((curve) => curve.unit))].sort());
  });

  it('el esquema dice que suben las mismas curvas que la tabla', () => {
    expectDirectionMatchesHeader(
      's950-calibration.schema.json: risesWithStored.description',
      curveSchema.properties.risesWithStored.description
    );
  });

  it('las notas del contrato dicen que suben las mismas curvas que la tabla', () => {
    const notes = contract.notes.filter((note) => /risesWithStored/i.test(note));
    expect(notes, 'una sola nota, y es la del sentido').toHaveLength(1);
    expectDirectionMatchesHeader('s950_calibration.json: notes', notes[0]);
  });

  it('el contrato declara las curvas sin medir, como la tabla', () => {
    for (const curve of contract.curves) {
      expect(curve.measured, `${curve.code}: measured`).toBe(false);
      expect(curve.pointCount, `${curve.code}: pointCount`).toBe(curve.points.length);
      expect(curve.pointCount, `${curve.code}: pointCount`).toBe(0);
      expect(curve.measuredRange, `${curve.code}: measuredRange`).toBeNull();
    }

    // Las tres cotas del esquema son las que hacen imposible inventar un punto sin
    // tocar el esquema primero, que es un cambio visible en el diff.
    expect(curveSchema.properties.measured.enum).toEqual([false]);
    expect(curveSchema.properties.pointCount.maximum).toBe(0);
    expect(curveSchema.properties.points.maxItems).toBe(0);
  });

  it('los dos ficheros siguen nombrando el header que este test parsea', () => {
    expect(existsSync(HEADER_PATH), HEADER_PATH).toBe(true);
    expect(contract.generatedFrom, 'generatedFrom == sourceOfTruth').toBe(contract.sourceOfTruth);
    expect(schema.properties.generatedFrom.enum).toEqual([contract.generatedFrom]);
    expect(schema.properties.sourceOfTruth.enum).toEqual([contract.sourceOfTruth]);
    expect(contract.generatedFrom).toMatch(/(^|\/)SynthCore\/S950Calibration\.h$/);
  });
});
