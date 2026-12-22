#!/usr/bin/env node
/**
 * @file abd-tools.mjs
 * @brief Lanzador unificado de utilidades CLI de ABDShared/Scripts.
 */

import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from './lib/cliUtils.mjs';

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(SCRIPTS_DIR, '..');

export const TOOLS_CATALOG = Object.freeze([
  { id: 'docs:check', category: 'docs', runtime: 'python', scriptRel: 'docs/sync_obsidian_docs.py', defaultArgs: ['--check'], summary: 'Valida enlaces, canvas y gobernanza LLM de Docs/.' },
  { id: 'docs:sync', category: 'docs', runtime: 'python', scriptRel: 'docs/sync_obsidian_docs.py', defaultArgs: ['--write'], summary: 'Sincroniza el inventario y relaciones de 00_MAPA_DOCUMENTACION_OBSIDIAN.md.' },
  { id: 'docs:report', category: 'docs', runtime: 'python', scriptRel: 'docs/sync_obsidian_docs.py', defaultArgs: ['--report'], summary: 'Muestra el resumen de estado del Vault Obsidian.' },
  { id: 'docs:test', category: 'docs', runtime: 'python', scriptRel: 'docs/test_sync_obsidian_docs.py', defaultArgs: [], summary: 'Ejecuta los tests unitarios de sync_obsidian_docs.py.' },
  { id: 'registry', category: 'registry', runtime: 'node', scriptRel: 'registry/cli.mjs', defaultArgs: [], summary: 'Valida schema JSON de parámetros y genera o comprueba (--check) C++20/JS.' },
  { id: 'webui:verify-dist', category: 'webui', runtime: 'node', scriptRel: 'webui/build_webui.mjs', defaultArgs: [], summary: 'Verifica que WebUI/dist existe y tiene 0 bare imports sin resolver.' },
  { id: 'webui:verify-binary', category: 'webui', runtime: 'node', scriptRel: 'webui/verify_embedded_bundle.mjs', defaultArgs: [], summary: 'Comprueba que un binario nativo embebe el bundle compilado de WebUI.' },
  { id: 'webui:sync-dir', category: 'webui', runtime: 'node', scriptRel: 'lib/syncDir.mjs', defaultArgs: [], summary: 'Sincroniza un directorio origen/destino de forma determinista y limpia obsoletos.' },
  { id: 'qa:security', category: 'qa', runtime: 'node', scriptRel: 'qa/security_scan.mjs', defaultArgs: [], summary: 'Escanea WebUI JS/TS en busca de sinks DOM sin escapar (XSS).' },
  { id: 'qa:reaper-groups', category: 'qa', runtime: 'pwsh', scriptRel: 'qa/reaper-param-groups/run-reaper-param-groups.ps1', defaultArgs: [], summary: 'Verifica agrupación de parámetros VST3 dentro de REAPER.' },
  { id: 'hygiene:lines', category: 'hygiene', runtime: 'python', scriptRel: 'hygiene/audit_line_limits.py', defaultArgs: [], summary: 'Audita límites de líneas (<300 C++, <200 Web).' },
  { id: 'hygiene:prune-baselines', category: 'hygiene', runtime: 'bash', scriptRel: 'hygiene/prune_baselines.sh', defaultArgs: [], summary: 'Poda firmas obsoletas en .github/*-baseline.txt.' },
  { id: 'release:verify', category: 'release', runtime: 'node', scriptRel: 'release/verify_release.mjs', defaultArgs: [], summary: 'Orquesta clean-clone, security_scan, line-limits y suites de test.' },
  { id: 'release:clean-clone', category: 'release', runtime: 'python', scriptRel: 'release/check_clean_clone.py', defaultArgs: [], summary: 'Exporta git archive limpio de HEAD y ejecuta una comprobación opcional.' },
  { id: 'assets:app-icons', category: 'assets', runtime: 'python', scriptRel: 'assets/generate_app_icons.py', defaultArgs: [], summary: 'Genera .ico, .icns, .rc y PNGs (32/192/256/512) desde imagen fuente.' },
  { id: 'assets:model-webp', category: 'assets', runtime: 'python', scriptRel: 'assets/optimize_model_image.py', defaultArgs: [], summary: 'Recorta alfa y exporta WebP + miniatura para Assets/models/.' },
  { id: 'assets:vumeter-webp', category: 'assets', runtime: 'python', scriptRel: 'assets/optimize_vumeter_layers.py', defaultArgs: [], summary: 'Convierte las 4 capas PNG del VU analógico a WebP 512x512.' },
]);

function resolveInvocation(entry, forwardedArgs) {
  const scriptPath = path.join(SCRIPTS_DIR, entry.scriptRel);
  const args = [...entry.defaultArgs, ...forwardedArgs];
  if (entry.runtime === 'node') return { cmd: process.execPath, args: [scriptPath, ...args], cwd: process.cwd() };
  if (entry.runtime === 'python') {
    const py = process.platform === 'win32' ? 'python' : 'python3';
    return { cmd: py, args: [scriptPath, ...args], cwd: entry.category === 'docs' ? SHARED_ROOT : process.cwd() };
  }
  if (entry.runtime === 'bash') return { cmd: 'bash', args: [scriptPath, ...args], cwd: process.cwd() };
  const shell = process.platform === 'win32' ? 'powershell' : 'pwsh';
  return { cmd: shell, args: ['-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args], cwd: process.cwd() };
}

export function formatToolsList() {
  const lines = [
    'ABDShared Tools Launcher — Uso: node Scripts/abd-tools.mjs <comando> [args...]',
    '',
    'Comandos disponibles:',
  ];
  let currentCat = '';
  for (const item of TOOLS_CATALOG) {
    if (item.category !== currentCat) {
      currentCat = item.category;
      lines.push(`  [${currentCat}]`);
    }
    lines.push(`    ${item.id.padEnd(24)} (${item.runtime}) ${item.summary}`);
  }
  lines.push('', 'Ejemplos:', '  node Scripts/abd-tools.mjs docs:check', '  node Scripts/abd-tools.mjs qa:security --root WebUI');
  return lines.join('\n');
}

export function runAbdToolsCli(argv, io = { log: console.log, error: console.error }, spawnFn = spawnSync) {
  const [cmdId, ...rest] = argv || [];
  if (!cmdId || cmdId === 'list' || cmdId === '--help' || cmdId === '-h') {
    io.log(formatToolsList());
    return 0;
  }
  const entry = TOOLS_CATALOG.find((t) => t.id === cmdId);
  if (!entry) {
    io.error(`Comando desconocido: "${cmdId}". Ejecuta "abd-tools.mjs list" para ver los disponibles.`);
    return 1;
  }
  const inv = resolveInvocation(entry, rest);
  const res = spawnFn(inv.cmd, inv.args, { cwd: inv.cwd, stdio: 'inherit' });
  if (res.error) {
    io.error(`Error ejecutando ${cmdId}: ${res.error.message}`);
    return 1;
  }
  return res.status ?? 1;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runAbdToolsCli(process.argv.slice(2));
}
