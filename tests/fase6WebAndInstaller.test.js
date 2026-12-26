import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileSuiteCatalog } from '../Scripts/web/product_catalog_compiler.mjs';
import { packageProduct } from '../Scripts/installer/synth_packager.mjs';
import { getSuiteInstallStatus, installOrUpdateProducts } from '../Scripts/installer/suite_installer.mjs';
import { handleInstallerRoutes } from '../Scripts/webui/web_hub_installer_api.mjs';

const SHARED_ROOT = path.resolve(import.meta.dirname, '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

describe('Fase 6: Web Declarativa, Packager y Suite Installer', () => {
  it('compila el catalogo declarativo de los 24 productos', () => {
    const catalog = compileSuiteCatalog(SHARED_ROOT);
    expect(catalog.length).toBe(24);
    const rd50 = catalog.find((p) => p.productId === 'abdrd50');
    expect(rd50).toBeTruthy();
    expect(rd50.icon).toContain('abdrd50_512.png');
    expect(rd50.contractSummary.paramCount).toBeGreaterThan(100);
    expect(rd50.releases.manifestUrl).toContain('abdrd50.json');
  }, 15000);

  it('empaqueta e instala en raiz temporal verificando SHA-256', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abd-inst-test-'));
    try {
      const fakeSuite = path.join(tmp, 'suite');
      const fakeBuild = path.join(fakeSuite, 'ABDRD50', 'build', 'Release');
      fs.mkdirSync(fakeBuild, { recursive: true });
      fs.writeFileSync(path.join(fakeBuild, 'ABDRD50.clap'), 'CLAP_BINARY_TEST');
      fs.mkdirSync(path.join(fakeBuild, 'ABDRD50.vst3'), { recursive: true });
      fs.writeFileSync(path.join(fakeBuild, 'ABDRD50.vst3', 'ABDRD50.dll'), 'VST3_TEST');

      const pkg = packageProduct(
        { productId: 'abdrd50', repo: 'ABDRD50' },
        {
          sharedRoot: SHARED_ROOT,
          suiteRoot: fakeSuite,
          stagingDir: path.join(tmp, 'staging'),
          releasesDir: path.join(SUITE_ROOT, 'ABDSynths-releases'),
          channel: 'beta',
          version: '1.0.0-beta.2',
        }
      );
      expect(pkg.formatsFound).toContain('clap');
      expect(pkg.formatsFound).toContain('vst3');
      expect(pkg.sha256).toMatch(/^[a-f0-9]{64}$/);

      const manifestsDir = path.join(tmp, 'manifests');
      fs.mkdirSync(manifestsDir, { recursive: true });
      fs.writeFileSync(path.join(manifestsDir, 'abdrd50.json'), JSON.stringify({
        product: 'abdrd50',
        version: '1.0.0-beta.2',
        channels: {
          beta: { version: '1.0.0-beta.2', sha256: { [pkg.os]: pkg.sha256 } },
        },
      }));

      const installRoot = path.join(tmp, 'installed');
      const out = installOrUpdateProducts(
        [{ productId: 'abdrd50', repo: 'ABDRD50' }],
        {
          sharedRoot: SHARED_ROOT,
          suiteRoot: fakeSuite,
          stagingDir: path.join(tmp, 'staging'),
          manifestDir: manifestsDir,
          installRoot,
          channel: 'beta',
          formats: ['clap', 'vst3'],
          withBanks: false,
        }
      );
      expect(out.results[0].ok).toBe(true);
      expect(out.results[0].shaVerified).toBe(true);
      expect(fs.existsSync(path.join(installRoot, 'CLAP', 'ABDRD50.clap'))).toBe(true);
      expect(fs.existsSync(path.join(installRoot, 'VST3', 'ABDRD50.vst3', 'ABDRD50.dll'))).toBe(true);

      const status = getSuiteInstallStatus({ sharedRoot: SHARED_ROOT, suiteRoot: fakeSuite, installRoot, channel: 'beta' });
      const row = status.rows.find((r) => r.productId === 'abdrd50');
      expect(row.installedFormats).toEqual(['clap', 'vst3']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 15000);

  it('expone /api/installer/status con los 24 productos', () => {
    let statusCode = 0;
    let body = '';
    const res = {
      writeHead(code) { statusCode = code; },
      end(txt) { body = txt; },
    };
    const u = new URL('http://127.0.0.1/api/installer/status?channel=prod');
    const handled = handleInstallerRoutes(u, { method: 'GET' }, res, { sharedRoot: SHARED_ROOT, suiteRoot: SUITE_ROOT });
    expect(handled).toBe(true);
    expect(statusCode).toBe(200);
    const parsed = JSON.parse(body);
    expect(parsed.rows.length).toBe(24);
  }, 15000);
});
