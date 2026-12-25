#!/usr/bin/env node
/**
 * @file suite_console.mjs
 * @brief Consola TUI operativa de ABDSynths (auditoría, backups, C++20 y Web Hub 5300) (< 180 líneas).
 */

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { runSynthDoctor } from '../audit/synth_doctor.mjs';
import { runSuiteAudit } from '../audit/suite_audit.mjs';
import { runSynthCertify } from '../audit/synth_certify.mjs';
import { runSynthSnapshot } from '../release/snapshot_synth.mjs';
import { discoverHubProducts } from '../webui/serve_web_hub.mjs';
import { ANSI, colorizeOutput, renderBox, selectChoice, selectMenu, selectProduct, stripAnsi, waitForAnyKey } from './console_tui.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

function isPortListening(port = 5300, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(250);
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('timeout', () => { sock.destroy(); resolve(false); });
    sock.once('error', () => { sock.destroy(); resolve(false); });
    sock.connect(port, host);
  });
}

async function startWebHubDetached() {
  if (await isPortListening(5300)) return true;
  const hubScript = path.join(SHARED_ROOT, 'Scripts', 'webui', 'serve_web_hub.mjs');
  const child = spawn(process.execPath, [hubScript], { cwd: SHARED_ROOT, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  for (let i = 0; i < 15; i += 1) {
    await new Promise((r) => setTimeout(r, 200));
    if (await isPortListening(5300)) return true;
  }
  return false;
}

async function stopWebHubOnPort(port = 5300) {
  if (process.platform !== 'win32') return false;
  const res = spawnSync('netstat', ['-ano'], { encoding: 'utf8' });
  const pids = new Set();
  for (const line of (res.stdout || '').split(/\r?\n/)) {
    if (line.includes(`:${port} `) && line.includes('LISTENING')) {
      const pid = line.trim().split(/\s+/).pop();
      if (/^\d+$/.test(pid || '')) pids.add(pid);
    }
  }
  for (const pid of pids) spawnSync('taskkill', ['/F', '/PID', pid], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 300));
  return !(await isPortListening(port));
}

function openUrl(url) {
  if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
}

function captureRun(fn, args) {
  const lines = [];
  const io = { log: (m) => lines.push(String(m)), error: (m) => lines.push(String(m)) };
  const code = fn(args, io);
  return { code, output: lines.join('\n') };
}

function countBackups() {
  const dir = path.join(SUITE_ROOT, '_backups');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(zip|md)$/i.test(f)).length : 0;
}

export async function runSuiteConsoleCli(argv = [], io = { log: console.log, error: console.error }) {
  const products = discoverHubProducts();
  if (argv.includes('--check')) {
    const sample = renderBox({ title: 'ABDSynths — Consola Operativa', rows: ['[1] Test'], footer: 'OK' });
    const widths = new Set(sample.split('\n').map((l) => stripAnsi(l).length));
    if (widths.size !== 1 || products.length === 0) {
      io.error('[console] FALLO: alineación de caja o catálogo vacío');
      return 1;
    }
    io.log(`[console] OK — ${products.length} productos, TUI verificada.`);
    return 0;
  }

  const items = [
    { key: '1', label: 'Semáforo de flota', hint: '(synth:doctor --all)' },
    { key: '2', label: 'Auditar toda la suite', hint: '(scope / domain / severidad)' },
    { key: '3', label: 'Auditar un sinte a Markdown', hint: '(_backups\\)' },
    { sep: true },
    { key: '4', label: 'Backup ZIP de un sinte', hint: '(synth:snapshot)' },
    { key: '5', label: 'Backup ZIP de los 20 productos', hint: '(synth:snapshot --all)' },
    { key: '6', label: 'Certificar un sinte con C++20', hint: '(synth:certify --with-cpp)' },
    { sep: true },
    { key: '7', label: 'Abrir Consola Web Admin', hint: '(http://127.0.0.1:5300/admin/)' },
    { key: '8', label: 'Abrir Suite Hub WebUIs', hint: '(http://127.0.0.1:5300/)' },
    { key: '9', label: 'Reiniciar / Detener Web Hub', hint: '(puerto 5300)' },
    { key: '0', label: 'Salir' },
  ];

  while (true) {
    const up = await isPortListening(5300);
    const hubBadge = up ? `${ANSI.ok}● ACTIVO${ANSI.reset}` : `${ANSI.muted}○ PARADO${ANSI.reset}`;
    const statusLine = `Web Hub 127.0.0.1:5300: ${hubBadge}  ·  Productos: ${products.length}  ·  Backups: ${countBackups()}`;
    const opt = await selectMenu({ title: 'ABDSynths — Consola Operativa', subtitle: 'Auditoría determinista, Backups ZIP, Certificación C++20 y Web Hub', statusLine, items });
    if (opt === '0') break;
    process.stdout.write('\x1b[2J\x1b[H');

    if (opt === '1') {
      console.log(colorizeOutput(captureRun(runSynthDoctor, ['--all']).output));
    } else if (opt === '2') {
      const scope = await selectChoice('Ámbito de auditoría', ['suite', 'synths', 'shared'], 0);
      const dom = scope ? await selectChoice('Dominio', ['all', 'dsp', 'webui', 'contracts', 'hyg', 'paths'], 0) : null;
      const sev = dom ? await selectChoice('Severidad mínima', ['medium', 'high', 'danger', 'low', 'cosmetic'], 0) : null;
      if (sev) console.log(colorizeOutput(captureRun(runSuiteAudit, ['--scope', scope, '--domain', dom, '--min-severity', sev]).output));
      else continue;
    } else if (opt === '3') {
      const repo = await selectProduct(products, 'Auditar sinte a Markdown (_backups\\)');
      if (!repo) continue;
      const outPath = path.join(SUITE_ROOT, '_backups', `audit_${repo}.md`);
      console.log(colorizeOutput(captureRun(runSuiteAudit, ['--scope', `repo:${repo}`, '--format', 'markdown', '--out', outPath]).output));
    } else if (opt === '4') {
      const repo = await selectProduct(products, 'Backup ZIP completo de un sinte');
      if (!repo) continue;
      console.log(colorizeOutput(captureRun(runSynthSnapshot, ['--repo', repo]).output));
    } else if (opt === '5') {
      const ok = await selectChoice('¿Generar Backup ZIP de los 20 productos?', ['Ejecutar ahora', 'Cancelar'], 0);
      if (ok !== 'Ejecutar ahora') continue;
      console.log(colorizeOutput(captureRun(runSynthSnapshot, ['--all']).output));
    } else if (opt === '6') {
      const repo = await selectProduct(products, 'Certificar un sinte con C++20');
      if (!repo) continue;
      runSynthCertify(['--repo', repo, '--with-cpp', '--fail-on', 'medium']);
    } else if (opt === '7' || opt === '8') {
      const ready = await startWebHubDetached();
      const targetUrl = opt === '7' ? 'http://127.0.0.1:5300/admin/' : 'http://127.0.0.1:5300/';
      if (ready) { openUrl(targetUrl); console.log(`${ANSI.ok}[OK] Abriendo ${targetUrl}${ANSI.reset}`); }
      else console.log(`${ANSI.err}[ERROR] No se pudo iniciar el Web Hub en 127.0.0.1:5300${ANSI.reset}`);
    } else if (opt === '9') {
      const act = up ? await selectChoice('Servidor Web Hub (puerto 5300)', ['Reiniciar servidor', 'Detener servidor', 'Cancelar'], 0) : 'Arrancar servidor';
      if (act === 'Reiniciar servidor') { await stopWebHubOnPort(5300); console.log((await startWebHubDetached()) ? `${ANSI.ok}[OK] Web Hub reiniciado en 5300.${ANSI.reset}` : `${ANSI.err}[ERROR] Fallo al reiniciar.${ANSI.reset}`); }
      else if (act === 'Detener servidor') console.log((await stopWebHubOnPort(5300)) ? `${ANSI.ok}[OK] Web Hub detenido.${ANSI.reset}` : `${ANSI.err}[ERROR] No se pudo detener.${ANSI.reset}`);
      else if (act === 'Arrancar servidor') console.log((await startWebHubDetached()) ? `${ANSI.ok}[OK] Web Hub iniciado en 5300.${ANSI.reset}` : `${ANSI.err}[ERROR] Fallo al iniciar.${ANSI.reset}`);
      else continue;
    }
    await waitForAnyKey();
  }
  process.stdout.write('\x1b[?25h\n');
  return 0;
}

if (isCliMain(import.meta.url)) {
  runSuiteConsoleCli(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
