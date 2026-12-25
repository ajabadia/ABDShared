import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { describe, expect, it, vi } from 'vitest';
import { runRegistryCli } from '../Scripts/registry/cli.mjs';

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

describe('Fase F2: Contrato Único SSOT, synth.manifest, realtimeSync y ModMatrix v1.1', () => {
  it('valida ABDRD50/synth.manifest.json contra synth_manifest.schema.json y suite_products.json', () => {
    const manifestSchema = readJson(path.resolve('Contracts', 'synth_manifest.schema.json'));
    const manifest = readJson(path.resolve('..', 'ABDRD50', 'synth.manifest.json'));

    for (const req of manifestSchema.required) {
      expect(manifest[req], `missing ${req}`).toBeDefined();
    }
    expect(manifest.schemaVersion).toBe('1.0.0');
    expect(manifestSchema.properties.archetype.enum).toContain(manifest.archetype);
    expect(manifestSchema.properties.theme.properties.defaultPolarity.enum).toContain(manifest.theme.defaultPolarity);
    expect(manifestSchema.properties.hardwareBridge.properties.defaultMode.enum).toContain(manifest.hardwareBridge.defaultMode);

    const catalog = readJson(path.resolve('Contracts', 'suite_products.json'));
    const prod = catalog.products.find((p) => p.productId === manifest.productId);
    expect(prod).toBeDefined();
    expect(prod.engineTypeId).toBe(manifest.engine.typeId);

    const spec = readJson(path.resolve('Contracts', `${manifest.engine.parameterSpecId}.json`));
    expect(spec.id).toBe(manifest.engine.contractId);
  });

  it('valida realtimeSync en roland_d50.json y behringer_pro800.json contra hardware_profile.schema.json', () => {
    const hwSchema = readJson(path.resolve('Contracts', 'hardware_profile.schema.json'));
    const rtProps = hwSchema.properties.realtimeSync.properties;
    for (const fn of ['roland_d50.json', 'behringer_pro800.json']) {
      const hw = readJson(path.resolve('Contracts', fn));
      expect(hw.realtimeSync).toBeDefined();
      expect(rtProps.txProtocol.enum).toContain(hw.realtimeSync.txProtocol);
      expect(rtProps.addressEncoding.enum).toContain(hw.realtimeSync.addressEncoding);
      expect(typeof hw.realtimeSync.rxEnabled).toBe('boolean');
      expect(hw.realtimeSync.paramThrottleMs).toBeGreaterThanOrEqual(0);
      expect(hw.realtimeSync.echoSuppressionWindowMs).toBeGreaterThanOrEqual(0);
    }
  });

  it('valida modulation_matrix.schema.json v1.1 con contratos existentes y capacidades no lineales', () => {
    const modSchema = readJson(path.resolve('Contracts', 'modulation_matrix.schema.json'));
    expect(modSchema.properties.schemaVersion.enum).toContain('1.1');
    expect(modSchema.properties.capabilities.properties.supportsViaSource.type).toBe('boolean');
    expect(modSchema.properties.capabilities.properties.supportsRouteCurve.type).toBe('boolean');
    const destProps = modSchema.properties.destinations.items.properties;
    expect(destProps.combineMode.enum).toEqual(['additive', 'multiplicative', 'replace', 'exponential_octaves']);
    expect(destProps.responseCurve.enum).toEqual(['linear', 'exponential', 'logarithmic', 's_curve', 'lut']);

    for (const fn of ['abdeep_modulation_matrix.json', 'neuronik_modulation_matrix.json', 'abdms2000_modulation_matrix.json']) {
      const doc = readJson(path.resolve('Contracts', fn));
      for (const req of modSchema.required) expect(doc[req]).toBeDefined();
      expect(modSchema.properties.schemaVersion.enum).toContain(doc.schemaVersion);
    }
  });

  it('registry/cli.mjs genera kParamLaws y respeta hostMin/hostMax/hostDefault en roland_d50_parameter_spec.json', () => {
    const paramSchema = readJson(path.resolve('Contracts', 'parameter_dictionary.schema.json'));
    expect(paramSchema.definitions.ParameterEntry.properties.hostMin).toBeDefined();
    expect(paramSchema.definitions.ParameterEntry.properties.hostMax).toBeDefined();
    expect(paramSchema.definitions.ParameterEntry.properties.hostDefault).toBeDefined();

    const specPath = path.resolve('Contracts', 'roland_d50_parameter_spec.json');
    const spec = readJson(specPath);
    const afterBendSpec = spec.parameters.find((p) => p.id === 'afterBend');
    expect(afterBendSpec.min).toBe(0);
    expect(afterBendSpec.max).toBe(24);
    expect(afterBendSpec.hostMin).toBe(-12);
    expect(afterBendSpec.hostMax).toBe(12);
    expect(afterBendSpec.hostDefault).toBe(0);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-f2-reg-'));
    try {
      const cppOut = path.join(tmp, 'ParameterRegistry.gen.h');
      const jsOut = path.join(tmp, 'registry.gen.js');
      const io = { log: vi.fn(), error: vi.fn() };
      expect(runRegistryCli(['--input', specPath, '--cpp', cppOut, '--js', jsOut, '--namespace', 'ABDRD50::Registry'], io)).toBe(0);
      expect(runRegistryCli(['--input', specPath, '--cpp', cppOut, '--js', jsOut, '--namespace', 'ABDRD50::Registry', '--check'], io)).toBe(0);
      const cppText = fs.readFileSync(cppOut, 'utf8');
      expect(cppText).toContain('struct ParamLawEntry');
      expect(cppText).toContain('kParamLaws');
      expect(cppText).toContain('"afterBend"');
      expect(cppText).toContain('-12.0f, 12.0f, 0.0f');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
