/**
 * @file web_hub_api.mjs
 * @brief Endpoints JSON y resolución de bancos para ABDSynths Suite Hub & Admin (< 185 líneas).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { runSynthDoctor } from '../audit/synth_doctor.mjs';
import { runSuiteAudit } from '../audit/suite_audit.mjs';
import { runSynthCertify } from '../audit/synth_certify.mjs';
import { runSynthSnapshot } from '../release/snapshot_synth.mjs';
import { handleInstallerRoutes } from './web_hub_installer_api.mjs';

export function safeResolve(baseDir, relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  const fp = path.resolve(baseDir, clean);
  return (fp === baseDir || fp.startsWith(baseDir + path.sep)) ? fp : '';
}

export function resolveBankFallback(suiteRoot, repoName, relBank, products = []) {
  const rel = decodeURIComponent(String(relBank || '')).replace(/^\/+/, '');
  if (!rel || rel.includes('..')) return '';
  const repos = repoName ? [repoName] : products.map((p) => p.repoName).filter(Boolean);
  for (const r of repos) {
    const cands = [
      safeResolve(path.join(suiteRoot, r, 'WebUI', 'dist', 'banks'), rel),
      safeResolve(path.join(suiteRoot, r, 'WebUI', 'public', 'banks'), rel),
      safeResolve(path.join(suiteRoot, 'WORKING FOLDER', 'ABDSynths', r, 'Banks', 'Factory'), rel),
      safeResolve(path.join(suiteRoot, 'ABDFactoryBanks', 'light', r), rel),
      safeResolve(path.join(suiteRoot, r, 'Tests', 'fixtures'), rel),
    ];
    const hit = cands.find((fp) => fp && fs.existsSync(fp) && fs.statSync(fp).isFile());
    if (hit) return hit;
  }
  return '';
}

export function listVaultDocs(docsDir, relPrefix = '', acc = []) {
  if (!fs.existsSync(docsDir)) return acc;
  for (const ent of fs.readdirSync(docsDir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
    const abs = path.join(docsDir, ent.name);
    if (ent.isDirectory()) listVaultDocs(abs, rel, acc);
    else if (ent.isFile() && /\.(md|canvas)$/i.test(ent.name)) {
      const ext = path.extname(ent.name).toLowerCase().slice(1);
      acc.push({ path: rel, name: ent.name, folder: relPrefix || 'root', ext });
    }
  }
  return acc.sort((a, b) => a.path.localeCompare(b.path));
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function parseDoctorLine(line) {
  const m = line.match(/^\[(OK|WARN|FAIL)\]\s+(\S+)\s+\|\s+score=(\d+)%\s+\|\s+manifest=(\S+)\s+\|\s+juce=(\d+)\s+\|\s+issues=(\d+)/);
  if (!m) return null;
  return { status: m[1], repo: m[2], score: Number(m[3]), manifest: m[4], juce: Number(m[5]), issues: Number(m[6]) };
}

function captureIo() {
  const out = [];
  return { out, io: { log: (m) => out.push(String(m)), error: (m) => out.push(String(m)) } };
}

function handleDocsRoutes(u, req, res, sharedRoot) {
  const docsDir = path.join(sharedRoot, 'Docs');
  if (u.pathname === '/api/docs/check' && req.method === 'POST') {
    const py = process.platform === 'win32' ? 'python' : 'python3';
    const r = spawnSync(py, ['Scripts/docs/sync_obsidian_docs.py', '--check'], { cwd: sharedRoot, encoding: 'utf8' });
    sendJson(res, 200, { ok: r.status === 0, output: `${r.stdout || ''}${r.stderr || ''}`.trim() });
    return true;
  }
  if (u.pathname !== '/api/docs') return false;
  const fileParam = u.searchParams.get('file');
  if (fileParam) {
    const target = safeResolve(docsDir, fileParam);
    const normRel = path.relative(docsDir, target || '').replace(/\\/g, '/');
    if (!target || !/\.(md|canvas)$/i.test(target) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      return sendJson(res, 404, { error: 'Documento no encontrado' }), true;
    }
    return sendJson(res, 200, { file: normRel, ext: path.extname(target).slice(1).toLowerCase(), content: fs.readFileSync(target, 'utf8') }), true;
  }
  const files = listVaultDocs(docsDir);
  const q = (u.searchParams.get('q') || '').trim().toLowerCase();
  if (!q) return sendJson(res, 200, { files }), true;
  const hits = [];
  for (const f of files) {
    const raw = fs.readFileSync(path.join(docsDir, f.path), 'utf8');
    const idx = raw.toLowerCase().indexOf(q);
    if (f.path.toLowerCase().includes(q) || idx >= 0) {
      const start = Math.max(0, idx - 40);
      const snippet = idx >= 0 ? raw.slice(start, start + 140).replace(/\s+/g, ' ') : f.path;
      hits.push({ path: f.path, ext: f.ext, snippet });
      if (hits.length >= 40) break;
    }
  }
  return sendJson(res, 200, { query: q, hits }), true;
}

function handleBackupsRoutes(u, res, suiteRoot) {
  const bDir = path.join(suiteRoot, '_backups');
  if (u.pathname === '/api/backups') {
    const items = fs.existsSync(bDir)
      ? fs.readdirSync(bDir).filter((f) => /\.(zip|md)$/i.test(f)).map((f) => {
        const st = fs.statSync(path.join(bDir, f));
        return { name: f, ext: path.extname(f).slice(1).toLowerCase(), sizeMB: Number((st.size / (1024 * 1024)).toFixed(2)), mtime: st.mtime.toISOString(), mtimeMs: st.mtimeMs };
      }).sort((a, b) => b.mtimeMs - a.mtimeMs)
      : [];
    return sendJson(res, 200, { items }), true;
  }
  if (u.pathname !== '/api/backups/file') return false;
  const base = path.basename(u.searchParams.get('name') || '');
  const target = safeResolve(bDir, base);
  if (!target || !/\.(zip|md)$/i.test(base) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return sendJson(res, 404, { error: 'Archivo de backup no encontrado' }), true;
  }
  if (u.searchParams.get('raw') === '1' || base.toLowerCase().endsWith('.zip')) {
    const ctype = base.toLowerCase().endsWith('.zip') ? 'application/zip' : 'text/markdown; charset=utf-8';
    res.writeHead(200, { 'Content-Type': ctype, 'Content-Disposition': `attachment; filename="${base}"` });
    fs.createReadStream(target).pipe(res);
    return true;
  }
  return sendJson(res, 200, { name: base, content: fs.readFileSync(target, 'utf8') }), true;
}

export function handleHubApiRequest(req, res, { products, sharedRoot, suiteRoot }) {
  const u = new URL(req.url || '/', 'http://127.0.0.1');
  const p = u.pathname;
  if (p === '/api/products') return sendJson(res, 200, { count: products.length, products }), true;
  if (p === '/api/doctor') {
    const { out, io } = captureIo();
    const code = runSynthDoctor(['--all'], io);
    return sendJson(res, 200, { ok: code === 0, rows: out.map(parseDoctorLine).filter(Boolean), raw: out.join('\n') }), true;
  }
  if (p === '/api/audit') {
    const { out, io } = captureIo();
    runSuiteAudit(['--scope', u.searchParams.get('scope') || 'suite', '--domain', u.searchParams.get('domain') || 'all', '--min-severity', u.searchParams.get('minSeverity') || 'medium', '--format', 'json'], io);
    try { return sendJson(res, 200, JSON.parse(out.join('\n') || '{}')), true; }
    catch { return sendJson(res, 500, { error: 'Error parseando JSON de suite:audit', raw: out.join('\n') }), true; }
  }
  if (p === '/api/audit/save' && req.method === 'POST') {
    const scope = u.searchParams.get('scope') || 'suite';
    const safeScope = scope.replace(/[^A-Za-z0-9_-]+/g, '_');
    const fileName = `audit_${safeScope}_${new Date().toISOString().slice(0, 10)}.md`;
    const outPath = path.join(suiteRoot, '_backups', fileName);
    const { out, io } = captureIo();
    runSuiteAudit(['--scope', scope, '--domain', u.searchParams.get('domain') || 'all', '--min-severity', u.searchParams.get('minSeverity') || 'medium', '--format', 'markdown', '--out', outPath], io);
    return sendJson(res, 200, { ok: fs.existsSync(outPath), fileName, output: out.join('\n') }), true;
  }
  if (handleDocsRoutes(u, req, res, sharedRoot)) return true;
  if (handleBackupsRoutes(u, res, suiteRoot)) return true;
  if (handleInstallerRoutes(u, req, res, { sharedRoot, suiteRoot })) return true;
  if (p === '/api/snapshot' && req.method === 'POST') {
    const repo = u.searchParams.get('repo') || '';
    if (!/^[A-Za-z0-9_-]+$/.test(repo)) return sendJson(res, 400, { ok: false, error: 'Nombre de repo inválido' }), true;
    const { out, io } = captureIo();
    const code = runSynthSnapshot(['--repo', repo], io);
    return sendJson(res, code === 0 ? 200 : 500, { ok: code === 0, output: out.join('\n') }), true;
  }
  if (p === '/api/certify' && req.method === 'POST') {
    const repo = u.searchParams.get('repo') || '';
    if (!/^[A-Za-z0-9_-]+$/.test(repo)) return sendJson(res, 400, { ok: false, error: 'Nombre de repo inválido' }), true;
    const args = ['--repo', repo, '--fail-on', 'medium', ...(u.searchParams.get('withCpp') === '1' ? ['--with-cpp'] : [])];
    const { out, io } = captureIo();
    const code = runSynthCertify(args, io);
    return sendJson(res, code === 0 ? 200 : 500, { ok: code === 0, output: out.join('\n') }), true;
  }
  return false;
}
