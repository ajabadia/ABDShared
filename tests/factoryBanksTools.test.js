import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildMicroFixtureBytes, generateMicroFixtureFile } from '../Scripts/banks/generate_micro_fixture.mjs';
import { hydrateFactoryBanks } from '../Scripts/banks/hydrate_factory_banks.mjs';

const tempDirs = [];
function makeTmpDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

function readZipEntry(zipBytes, entryName) {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  let pos = 0;
  const dec = new TextDecoder();
  while (pos + 30 <= zipBytes.length && view.getUint32(pos, true) === 0x04034b50) {
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = dec.decode(zipBytes.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    if (name === entryName) return zipBytes.subarray(dataStart, dataStart + compSize);
    pos = dataStart + compSize;
  }
  return null;
}

describe('ABDFactoryBanks & CLI de bancos (F1.3)', () => {
  it('ABDFactoryBanks/factory_banks_catalog.json tiene hashes SHA-256 reales para todas las semillas light', () => {
    const fbDir = path.resolve('..', 'ABDFactoryBanks');
    const catalog = JSON.parse(fs.readFileSync(path.join(fbDir, 'factory_banks_catalog.json'), 'utf8'));
    expect(catalog.seeds.length).toBeGreaterThanOrEqual(2);
    for (const seed of catalog.seeds.filter((s) => s.tier === 'light')) {
      const fullPath = path.join(fbDir, seed.seedRelPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect(buf.length).toBeLessThan(catalog.maxLightSeedBytes);
      expect(buf.length).toBe(seed.sizeBytes);
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      expect(sha).toBe(seed.sha256);
    }
  });

  it('banks:micro-fixture genera un .abdbank ZIP_STORED < 50 KB conforme a abd_structured_rompler', () => {
    const outDir = makeTmpDir('abd-micro-');
    const outPath = path.join(outDir, 'ci_fixture.abdbank');
    const res = generateMicroFixtureFile({ outPath, bankName: 'CI Unit Bank', targetHardwareFamily: 'CI-Test' });
    expect(res.sizeBytes).toBeLessThan(50 * 1024);

    const bytes = new Uint8Array(fs.readFileSync(outPath));
    expect(bytes.length).toBe(buildMicroFixtureBytes({ bankName: 'CI Unit Bank', targetHardwareFamily: 'CI-Test' }).length);
    const manifestRaw = readZipEntry(bytes, 'manifest.json');
    const wavRaw = readZipEntry(bytes, 'samples/w_0000.wav');
    expect(manifestRaw).not.toBeNull();
    expect(wavRaw).not.toBeNull();
    expect(String.fromCharCode(...wavRaw.subarray(0, 4))).toBe('RIFF');

    const manifest = JSON.parse(new TextDecoder().decode(manifestRaw));
    expect(manifest.schemaVersion).toBe('1.0.0');
    expect(manifest.formatId).toBe('abd_structured_rompler');
    expect(manifest.wavePool).toHaveLength(2);
    expect(manifest.tones).toHaveLength(2);
    expect(manifest.drumKits).toHaveLength(1);
  });

  it('hydrateFactoryBanks hidrata, verifica y detecta corrupción SHA-256 en un workspace temporal', () => {
    const wsDir = makeTmpDir('abd-ws-');
    const fbDir = path.resolve('..', 'ABDFactoryBanks');
    const first = hydrateFactoryBanks({ workspaceDir: wsDir, factoryRepoDir: fbDir, tier: 'light' });
    expect(first.ok).toBe(true);
    expect(fs.existsSync(path.join(wsDir, '_pending'))).toBe(true);
    expect(first.results.every((r) => r.status === 'hydrated')).toBe(true);

    const second = hydrateFactoryBanks({ workspaceDir: wsDir, factoryRepoDir: fbDir, tier: 'light' });
    expect(second.ok).toBe(true);
    expect(second.results.every((r) => r.status === 'verified')).toBe(true);

    const d50Path = path.join(wsDir, 'ABDSynths', 'ABDRD50', 'Banks', 'Factory', 'Roland_D50.abdbank');
    fs.writeFileSync(d50Path, 'corrupt-data');
    const broken = hydrateFactoryBanks({ workspaceDir: wsDir, factoryRepoDir: fbDir, productId: 'abdrd50' });
    expect(broken.ok).toBe(false);
    expect(broken.results[0].status).toBe('hash_mismatch');
  });
});
