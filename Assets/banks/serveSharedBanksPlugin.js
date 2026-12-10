import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vite plugin serving shared read-only factory bank directories from ABDShared/Assets/banks/<subdir>
 * at /banks/<subdir> in dev and copying them into <distDir>/banks/<subdir> during production build.
 */
export function createSharedBanksPlugin(subdir, distDir) {
  const srcDir = path.resolve(__dirname, subdir);
  const routePrefix = `/banks/${subdir}`;
  return {
    name: `serve-shared-banks-${subdir}`,
    configureServer(server) {
      server.middlewares.use(routePrefix, (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
        const fp = path.resolve(srcDir, rel);
        if (fp.startsWith(srcDir) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
          const ext = path.extname(fp).toLowerCase();
          res.setHeader('Content-Type', ext === '.json' ? 'application/json; charset=utf-8' : 'application/octet-stream');
          fs.createReadStream(fp).pipe(res);
          return;
        }
        next();
      });
    },
    closeBundle() {
      if (!fs.existsSync(srcDir) || !distDir) return;
      const outDir = path.join(distDir, 'banks', subdir);
      fs.mkdirSync(outDir, { recursive: true });
      for (const entry of fs.readdirSync(srcDir)) {
        const src = path.join(srcDir, entry);
        if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(outDir, entry));
      }
    },
  };
}
