// @vitest-environment node
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SUITE_PRODUCTS,
  allocateNextDevPort,
  getSuiteProduct,
  listSuiteProducts,
} from './suiteProductsCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = path.resolve(__dirname, '..', '..');
const TUID_RE = /^[0-9A-Fa-f]{32}$/;
const AU_RE = /^[A-Za-z0-9]{4}$/;

function readFirstExisting(paths) {
  for (const fp of paths) {
    if (fs.existsSync(fp)) return fs.readFileSync(fp, 'utf8');
  }
  return '';
}

describe('@abdsynths/contracts — suite_products.json anti-collision registry', () => {
  it('enforces uniqueness and valid format across all registered products', () => {
    expect(SUITE_PRODUCTS.length).toBeGreaterThanOrEqual(20);
    const ids = new Set();
    const repos = new Set();
    const badges = new Set();
    const ports = new Set();
    const bundles = new Set();
    const tuids = new Set();
    const subtypes = new Set();

    for (const p of SUITE_PRODUCTS) {
      expect(ids.has(p.productId), `duplicate productId: ${p.productId}`).toBe(false);
      ids.add(p.productId);
      expect(repos.has(p.repo), `duplicate repo: ${p.repo}`).toBe(false);
      repos.add(p.repo);
      expect(badges.has(p.shortBadge), `duplicate shortBadge: ${p.shortBadge}`).toBe(false);
      badges.add(p.shortBadge);
      expect(ports.has(p.devPort), `duplicate devPort: ${p.devPort}`).toBe(false);
      ports.add(p.devPort);

      if (p.archetype !== 'suite_tool') {
        expect(p.bundleId, `${p.repo} missing bundleId`).toBeTruthy();
        expect(bundles.has(p.bundleId), `duplicate bundleId: ${p.bundleId}`).toBe(false);
        bundles.add(p.bundleId);

        expect(p.vst3Tuid, `${p.repo} invalid VST3_TUID`).toMatch(TUID_RE);
        const normTuid = p.vst3Tuid.toUpperCase();
        expect(tuids.has(normTuid), `duplicate VST3_TUID: ${p.vst3Tuid}`).toBe(false);
        tuids.add(normTuid);

        expect(p.auSubtype, `${p.repo} invalid auSubtype`).toMatch(AU_RE);
        expect(subtypes.has(p.auSubtype), `duplicate auSubtype: ${p.auSubtype}`).toBe(false);
        subtypes.add(p.auSubtype);
      }
    }
  });

  it('provides lookup helpers and allocates collision-free dev ports', () => {
    expect(getSuiteProduct('abdrd50')?.vst3Tuid).toBe('414244535244353053594E5448303031');
    expect(getSuiteProduct('ABDMCX0X')?.archetype).toBe('workstation_host');
    expect(listSuiteProducts('modular_lab').map((p) => p.repo)).toEqual(['ABDModular']);
    const nextPort = allocateNextDevPort();
    expect(SUITE_PRODUCTS.some((p) => p.devPort === nextPort)).toBe(false);
  });

  it('matches dry/CMakeLists.txt and start.bat/vite.config ports on disk when present', () => {
    for (const p of SUITE_PRODUCTS) {
      const repoDir = path.join(MONOREPO_ROOT, p.repo);
      if (!fs.existsSync(repoDir)) continue;

      const dryPath = path.join(repoDir, 'dry', 'CMakeLists.txt');
      if (fs.existsSync(dryPath) && p.archetype !== 'suite_tool') {
        const dry = fs.readFileSync(dryPath, 'utf8');
        const tuidMatch = dry.match(/VST3_TUID\s+"([^"]+)"/);
        if (tuidMatch) expect(tuidMatch[1].toUpperCase(), `${p.repo} VST3_TUID`).toBe(p.vst3Tuid.toUpperCase());
        const auMatch = dry.match(/AU_SUBTYPE_CODE\s+"([^"]+)"/);
        if (auMatch) expect(auMatch[1], `${p.repo} AU_SUBTYPE_CODE`).toBe(p.auSubtype);
        const bundleMatch = dry.match(/BUNDLE_IDENTIFIER\s+"([^"]+)"/);
        if (bundleMatch) expect(bundleMatch[1], `${p.repo} BUNDLE_IDENTIFIER`).toBe(p.bundleId);
      }

      const startPath = path.join(repoDir, 'start.bat');
      if (fs.existsSync(startPath)) {
        const startBat = fs.readFileSync(startPath, 'utf8');
        const portMatch = startBat.match(/PORT=(\d+)/);
        if (portMatch) expect(Number(portMatch[1]), `${p.repo} start.bat PORT`).toBe(p.devPort);
      }

      const viteContent = readFirstExisting([
        path.join(repoDir, 'vite.config.js'),
        path.join(repoDir, 'vite.config.mjs'),
        path.join(repoDir, 'vite.config.ts'),
        path.join(repoDir, 'WebUI', 'vite.config.js'),
        path.join(repoDir, 'WebUI', 'vite.config.ts'),
      ]);
      const vitePort = viteContent.match(/port:\s*(\d+)/);
      if (vitePort) expect(Number(vitePort[1]), `${p.repo} vite port`).toBe(p.devPort);
    }
  });
});
