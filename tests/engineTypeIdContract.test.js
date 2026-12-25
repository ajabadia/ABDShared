/**
 * ABDShared — tests/engineTypeIdContract.test.js
 * El C++ (getEngineTypeId) es la fuente de verdad del typeId; toda superficie JS
 * (engineMetadata, ENGINE_BINDINGS, ENGINE_DRAWER_CAPABILITIES, paneles
 * registrados y specs CDD de Contracts/) debe usar exactamente esos ids.
 * Un typeId mal escrito, o una superficie nueva con un id inventado, falla aqui.
 * Strict line limit: < 200 lines.
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { DEFAULT_ENGINE_METADATA } from '../Components/SynthEngines/engineMetadata.js';
import {
  ENGINE_BINDINGS,
  ENGINE_DRAWER_CAPABILITIES,
} from '../Components/SynthEngines/Common/unifiedEngineControlSpecs.js';
import { listRegisteredEnginePanels } from '../Components/SynthEngines/enginePanelRegistry.js';
import { getParameterSpec, resolveCanonicalSpecId } from '../Contracts/parameterSpecCatalog.js';
import '../Components/SynthEngines/index.js'; // ejecuta los registerEnginePanel de cada panel

const SYNTH_DIR = path.resolve(process.cwd(), 'Code', 'SynthEngines');
const CONTRACTS_DIR = path.resolve(process.cwd(), 'Contracts');

/** Motores que solo existen como entrada de host, sin ISoundEngine en ABDShared. */
const HOST_ONLY_IDS = new Set(['external_midi', 'juno601_synth', 'ms2000_synth']);

/**
 * Specs de plugins standalone con motor propio fuera de Code/SynthEngines (no son
 * motores seleccionables en el catalogo compartido): NEURONiK vive en ABDNeural.
 */
const STANDALONE_SPEC_IDS = new Set(['neuronik_synth']);

const TYPE_ID_PATTERN = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

/** Lee los literales devueltos por getEngineTypeId() en cada cabecera de motor. */
function collectCppTypeIds() {
  const ids = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'Tests') walk(full);
        continue;
      }
      if (!entry.name.endsWith('.h')) continue;
      const source = readFileSync(full, 'utf8');
      const marker = source.indexOf('getEngineTypeId() const noexcept override');
      if (marker < 0) continue;
      const body = source.slice(marker, source.indexOf('}', marker) + 1);
      for (const match of body.matchAll(/"([a-z0-9_]+)"/g)) ids.add(match[1]);
    }
  };
  walk(SYNTH_DIR);
  return ids;
}

/** engineId -> ficheros de spec que lo declaran. */
function collectSpecEngineIds() {
  const byEngine = new Map();
  for (const file of readdirSync(CONTRACTS_DIR)) {
    if (!file.endsWith('_parameter_spec.json')) continue;
    const spec = JSON.parse(readFileSync(path.join(CONTRACTS_DIR, file), 'utf8'));
    if (!spec.engineId || STANDALONE_SPEC_IDS.has(spec.engineId)) continue;
    byEngine.set(spec.engineId, [...(byEngine.get(spec.engineId) ?? []), file]);
  }
  return byEngine;
}

const cppIds = collectCppTypeIds();
const metadataIds = new Set(Object.keys(DEFAULT_ENGINE_METADATA));
const bindingIds = new Set(Object.keys(ENGINE_BINDINGS));
const drawerIds = new Set(Object.keys(ENGINE_DRAWER_CAPABILITIES));
const panelIds = new Set(listRegisteredEnginePanels());
const specIds = collectSpecEngineIds();

const SURFACES = {
  'engineMetadata': metadataIds,
  'ENGINE_BINDINGS': bindingIds,
  'ENGINE_DRAWER_CAPABILITIES': drawerIds,
  'paneles registrados': panelIds,
  'specs de Contracts/': new Set(specIds.keys()),
};

const unknownIds = (ids) => [...ids].filter((id) => !cppIds.has(id) && !HOST_ONLY_IDS.has(id)).sort();
const missingIn = (ids, container) => [...ids].filter((id) => !container.has(id)).sort();

describe('engineTypeId contract — C++ vs superficies JS', () => {
  it('el C++ declara los typeIds implementados en formato canonico', () => {
    expect(cppIds.size).toBeGreaterThanOrEqual(15);
    for (const id of cppIds) expect(id).toMatch(TYPE_ID_PATTERN);
    expect([...cppIds]).toEqual(expect.arrayContaining([
      'structured_rompler', 'jv880_synth', 'la50_synth', 'cm32_synth',
      'tb303_synth', 'mcs48_synth', 'emax_synth', 'eos_synth',
      'akai_s3k_synth', 'akai_s56_synth', 'akai_s950_synth', 'akai_z48_synth',
      'roland_s7xx_synth', 'abyssmind_synth',
    ]));
  });

  it('ninguna superficie inventa un typeId que el C++ no implementa', () => {
    for (const [surface, ids] of Object.entries(SURFACES)) {
      expect({ surface, unknown: unknownIds(ids) }).toEqual({ surface, unknown: [] });
    }
  });

  it('todo motor C++ tiene metadata, y las superficies derivadas apuntan a ella', () => {
    expect(missingIn(cppIds, metadataIds)).toEqual([]);
    expect(missingIn(bindingIds, metadataIds)).toEqual([]);
    expect(missingIn(drawerIds, metadataIds)).toEqual([]);
    expect(missingIn(panelIds, metadataIds)).toEqual([]);
    expect(missingIn(specIds.keys(), metadataIds)).toEqual([]);
  });

  it('los motores TR y MinMg existen en C++, metadata, bindings, panel y spec', () => {
    const required = ['engineMetadata', 'ENGINE_BINDINGS', 'paneles registrados', 'specs de Contracts/'];
    for (const typeId of ['tr808_synth', 'tr909_synth', 'tr_digital_synth', 'minimoog_synth']) {
      expect({ typeId, inCpp: cppIds.has(typeId) }).toEqual({ typeId, inCpp: true });
      for (const surface of required) {
        expect({ surface, typeId, present: SURFACES[surface].has(typeId) }).toEqual({ surface, typeId, present: true });
      }
    }
    // Las cajas TR declaran caps de cajon propias; el resto cae al set generico FULL.
    for (const typeId of ['tr808_synth', 'tr909_synth', 'tr_digital_synth']) {
      expect({ typeId, caps: drawerIds.has(typeId) }).toEqual({ typeId, caps: true });
    }
  });

  it('cada spec CDD resuelve al mismo engineId en el catalogo', () => {
    for (const [engineId, files] of specIds) {
      expect(files.length).toBeGreaterThan(0);
      const canonical = resolveCanonicalSpecId(engineId);
      if (!canonical) continue; // spec presente en Contracts/ pero aun no catalogado
      expect(files.map((file) => file.replace(/_parameter_spec.json$/, ""))).toContain(canonical);
      expect(getParameterSpec(engineId).engineId).toBe(engineId);
      expect(getParameterSpec(canonical).engineId).toBe(engineId);
    }
  });

  it('un typeId mal escrito no pasa el contrato', () => {
    for (const typo of ['tr808', 'tr909', 'tr_digital', 'minmg_synth', 'akai_s3000_synth']) {
      expect(unknownIds(new Set([typo]))).toEqual([typo]);
    }
    for (const malformed of ['tr-808_synth', ' tr808_synth', 'TR808_SYNTH', 'minimoog_synth ']) {
      expect(malformed).not.toMatch(TYPE_ID_PATTERN);
    }
  });
});
