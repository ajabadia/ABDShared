// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getContract, listContracts, listSchemas } from './index.js';
import {
  POLITICA,
  POLITICAS,
  auditar,
  comprobarContraElEsquema,
  contratoDerivaIgual,
  esRetenido,
  esquemaAplica,
  motivoDe,
  motivoParaMostrar,
  ningunEsquemaAplica,
} from '../Utils/quarantine.js';

describe('@abdsynths/contracts — quarantine gate', () => {
  it('validates schema quarantine enum alignment across all contract schemas', () => {
    const schemas = listSchemas().map((name) => [name, getContract(name)]);
    expect(ningunEsquemaAplica(schemas.map(([, schema]) => schema))).toBe(false);

    const applicable = schemas.filter(([, schema]) => esquemaAplica(schema));
    expect(applicable.length).toBeGreaterThanOrEqual(1);
    for (const [name, schema] of applicable) {
      expect(comprobarContraElEsquema(schema), name).toEqual([]);
    }
  });

  it('audits all JSON contracts in ABDShared/Contracts with zero violations', () => {
    const files = listContracts();
    expect(files.length).toBeGreaterThanOrEqual(25);

    for (const file of files) {
      const data = getContract(file);
      expect(auditar(file, data), file).toEqual([]);
    }

    const airaSubmodules = getContract('roland_aira_submodules.json');
    expect(esRetenido(airaSubmodules)).toBe(true);
    expect(motivoDe(airaSubmodules)?.length).toBeGreaterThan(10);
  });

  it('detects unknown status, missing/invalid statusReason, and schema derivation drift', () => {
    expect(auditar('bad-status.json', { status: 'draft' }).length).toBeGreaterThan(0);

    const noReason = { status: POLITICA.valorEstado };
    expect(auditar('no-reason.json', noReason).length).toBeGreaterThan(0);
    expect(motivoParaMostrar(noReason)).toBe(POLITICA.motivoPorDefecto);

    expect(auditar('bad-type.json', { status: POLITICA.valorEstado, statusReason: 123 }).length).toBeGreaterThan(0);
    expect(contratoDerivaIgual(POLITICAS)).toEqual([]);
    expect(contratoDerivaIgual([{ campoEstado: 'estado', valorEstado: 'quarantined', campoMotivo: 'statusReason' }]).length).toBeGreaterThan(0);
  });
});
