import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSharedBanksPlugin } from '../../Assets/banks/serveSharedBanksPlugin.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');

function copyIfExists(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyTreeIfExists(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyTreeIfExists(s, d);
    else fs.copyFileSync(s, d);
  }
}

export function createSynthViteConfig({
  synthRoot,
  devPort = 5350,
  bankModelId = '',
  sharedAssets = [],
  extraBanks = [],
  extraAliases = {},
} = {}) {
  const rootDir = path.resolve(synthRoot);
  const suiteRoot = path.resolve(rootDir, '..');
  const sharedAssetsRoot = path.join(SHARED_ROOT, 'Assets');
  const sharedAssetsDir = path.join(sharedAssetsRoot, 'assets');
  const bankManagerWorkspaceRoot = path.join(suiteRoot, 'ABDBankManager', 'packages', 'workspace', 'src');
  const distDir = path.join(rootDir, 'WebUI', 'dist');
  const universalWorklet = path.join(SHARED_ROOT, 'Utils', 'wasm', 'universalSynthWorklet.js');

  const isInside = (fp, base) => fp === base || fp.startsWith(base + path.sep);
  const staticAssetPlugin = {
    name: 'abd-synth-static-assets',
    configureServer(server) {
      const wasmRoots = [path.join(rootDir, 'WebUI', 'src', 'wasm'), path.join(rootDir, 'WebUI', 'public', 'wasm')];
      server.middlewares.use('/wasm', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        if (rel === 'universalSynthWorklet.js' && fs.existsSync(universalWorklet)) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          fs.createReadStream(universalWorklet).pipe(res);
          return;
        }
        const hit = wasmRoots.map((r) => path.resolve(r, rel)).find((fp, i) => isInside(fp, wasmRoots[i]) && fs.existsSync(fp) && fs.statSync(fp).isFile());
        if (!hit) return next();
        res.setHeader('Content-Type', hit.endsWith('.wasm') ? 'application/wasm' : 'application/javascript; charset=utf-8');
        fs.createReadStream(hit).pipe(res);
      });
      server.middlewares.use('/banks', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        const repoName = path.basename(rootDir);
        const suiteRoot = path.dirname(rootDir);
        const cands = [
          path.join(rootDir, 'WebUI', 'public', 'banks', rel),
          path.join(rootDir, 'Tests', 'fixtures', rel),
          path.join(suiteRoot, 'WORKING FOLDER', 'ABDSynths', repoName, 'Banks', 'Factory', rel),
          path.join(suiteRoot, 'ABDFactoryBanks', 'light', repoName, rel),
          path.join(rootDir, rel)
        ];
        const hit = cands.find((fp) => fs.existsSync(fp) && fs.statSync(fp).isFile());
        if (!hit) return next();
        res.setHeader('Content-Type', hit.endsWith('.json') ? 'application/json' : 'application/octet-stream');
        fs.createReadStream(hit).pipe(res);
      });
      server.middlewares.use('/assets', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        const hit = [path.resolve(sharedAssetsDir, rel), path.resolve(sharedAssetsRoot, rel)]
          .find((fp, i) => isInside(fp, i === 0 ? sharedAssetsDir : sharedAssetsRoot) && fs.existsSync(fp) && fs.statSync(fp).isFile());
        if (!hit) return next();
        const ext = path.extname(hit).toLowerCase();
        res.setHeader('Content-Type', ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : ext === '.svg' ? 'image/svg+xml' : 'application/octet-stream');
        fs.createReadStream(hit).pipe(res);
      });
    },
    closeBundle() {
      for (const rel of sharedAssets) {
        const pA = path.join(sharedAssetsDir, rel);
        copyIfExists(fs.existsSync(pA) ? pA : path.join(sharedAssetsRoot, rel), path.join(distDir, 'assets', rel));
      }
      copyIfExists(universalWorklet, path.join(distDir, 'wasm', 'universalSynthWorklet.js'));
      const srcWasmDir = path.join(rootDir, 'WebUI', 'src', 'wasm');
      if (fs.existsSync(srcWasmDir)) {
        for (const entry of fs.readdirSync(srcWasmDir)) {
          const fp = path.join(srcWasmDir, entry);
          if (!fs.statSync(fp).isFile() || entry.endsWith('_dsp.js')) continue;
          if (entry.endsWith('.js') && fs.readFileSync(fp, 'utf8').includes('@abdsynths/shared')) {
            if (entry.endsWith('Worklet.js')) copyIfExists(universalWorklet, path.join(distDir, 'wasm', entry));
            continue;
          }
          copyIfExists(fp, path.join(distDir, 'wasm', entry));
        }
      }
      copyTreeIfExists(path.join(rootDir, 'WebUI', 'public', 'wasm'), path.join(distDir, 'wasm'));
      copyTreeIfExists(path.join(rootDir, 'WebUI', 'public', 'banks'), path.join(distDir, 'banks'));
      const repoName = path.basename(rootDir);
      const suiteRoot = path.dirname(rootDir);
      for (const b of extraBanks) {
        const cands = [
          path.resolve(rootDir, b.src),
          path.join(suiteRoot, 'WORKING FOLDER', 'ABDSynths', repoName, 'Banks', 'Factory', path.basename(b.src)),
          path.join(suiteRoot, 'ABDFactoryBanks', 'light', repoName, path.basename(b.src))
        ];
        const srcPath = cands.find((fp) => fs.existsSync(fp));
        if (srcPath) copyIfExists(srcPath, path.join(distDir, 'banks', b.dest));
      }
    },
  };

  const plugins = [staticAssetPlugin];
  if (bankModelId) plugins.push(createSharedBanksPlugin(bankModelId, distDir));
  return {
    root: path.join(rootDir, 'WebUI'),
    base: './',
    resolve: {
      alias: {
        '@abdsynths/bank-manager-workspace': path.join(bankManagerWorkspaceRoot, 'index.js'),
        ...(fs.existsSync(path.join(rootDir, 'node_modules', '@abdsynths', 'midi-keyb'))
          ? {
            '@abdsynths/midi-keyb/keyboard.css': path.join(fs.realpathSync(path.join(rootDir, 'node_modules', '@abdsynths', 'midi-keyb')), 'src', 'keyboard.css'),
            '@abdsynths/midi-keyb': fs.realpathSync(path.join(rootDir, 'node_modules', '@abdsynths', 'midi-keyb')),
          }
          : {}),
        ...extraAliases,
      },
    },
    plugins,
    server: {
      port: devPort,
      strictPort: true,
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
      fs: { allow: [suiteRoot, SHARED_ROOT] },
    },
    build: { outDir: distDir, emptyOutDir: true, assetsInlineLimit: 0 },
  };
}
