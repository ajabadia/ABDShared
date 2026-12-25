#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PERFORMANCE_DECK,
  registerPatchCommonParams,
  registerToneCommonParams,
} from './roland_d50_contract_defs.mjs';
import { registerPartialParams } from './roland_d50_partial_defs.mjs';

const CONTRACTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_OUT = path.join(CONTRACTS_DIR, 'roland_d50_parameter_spec.json');

const specParams = [];

function addParam(cfg) {
  const idx = specParams.length;
  const nrpnMsb = (idx >> 7) & 0x7f;
  const nrpnLsb = idx & 0x7f;
  const cc = cfg.cc ?? null;
  const bp = cfg.byteOffset !== undefined ? {
    byteOffset: cfg.byteOffset,
    byteSize: 1,
    encoding: cfg.encoding || 'Unsigned',
    ...(cfg.bitShift !== undefined ? { bitShift: cfg.bitShift, bitMask: 1 } : {}),
  } : undefined;
  const sMin = cfg.specMin ?? cfg.min;
  const sMax = cfg.specMax ?? cfg.max;
  const sDef = cfg.specDefault ?? cfg.default;
  const hasHostOverride = cfg.specMin !== undefined || cfg.specMax !== undefined || cfg.specDefault !== undefined;
  const wire = cc !== null ? 'CC' : (bp ? 'SysEx' : 'Nrpn');

  specParams.push({
    id: cfg.id,
    name: cfg.name,
    group: cfg.group,
    scope: cfg.scope || 'global',
    ...(cfg.role ? { semanticRole: cfg.role } : {}),
    type: cfg.type,
    min: sMin,
    max: sMax,
    default: sDef,
    ...(hasHostOverride ? { hostMin: cfg.min, hostMax: cfg.max, hostDefault: cfg.default } : {}),
    domainMin: cfg.domainMin ?? cfg.min,
    domainMax: cfg.domainMax ?? cfg.max,
    unit: cfg.unit || 'normalized',
    curve: cfg.curve || 'Linear',
    wire,
    wireCodec: cfg.wireCodec || (cfg.type === 'choice' ? 'Enum' : 'Value'),
    ...(cfg.wireZeroCenter !== undefined ? { wireZeroCenter: cfg.wireZeroCenter } : {}),
    ...(cc !== null ? { cc } : {}),
    nrpnMsb,
    nrpnLsb,
    sysex: cfg.sysex !== false,
    ...(cfg.choices ? { choices: cfg.choices } : {}),
    ...(bp ? { binaryPacking: bp } : {}),
  });
}

registerPatchCommonParams(addParam);
registerToneCommonParams(addParam);
registerPartialParams(addParam);

const fullSpec = {
  $schema: './parameter_dictionary.schema.json',
  schemaVersion: '2.0.0',
  id: 'roland_d50',
  synth: 'ABDRD50',
  version: '1.0.0',
  displayName: 'Roland D-50 / D-550 Linear Arithmetic Parameter Spec',
  topology: 'multi_part',
  totalParameters: specParams.length,
  engineId: 'la50_synth',
  parts: [
    { id: 'patch', name: 'Patch Common', scope: 'global', cardinality: 1 },
    { id: 'tone', name: 'Upper / Lower Tone', scope: 'part', cardinality: 2, idPrefix: 'u_' },
    { id: 'partial', name: 'WG / TVF / TVA Partial', scope: 'zone', cardinality: 4 },
  ],
  parameters: specParams,
  performanceDeck: PERFORMANCE_DECK,
};

fs.writeFileSync(SPEC_OUT, `${JSON.stringify(fullSpec, null, 2)}\n`, 'utf8');
console.log(`Generated ${specParams.length} parameters -> roland_d50_parameter_spec.json`);
