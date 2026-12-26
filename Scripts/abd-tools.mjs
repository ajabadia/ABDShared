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
  { id: 'ui:gallery', category: 'webui', runtime: 'node', scriptRel: 'webui/serve_ui_gallery.mjs', defaultArgs: [], summary: 'Sirve o verifica (--check) el escaparate interactivo UnitKit v3 y 20 temas.' },
  { id: 'web:hub', category: 'webui', runtime: 'node', scriptRel: 'webui/serve_web_hub.mjs', defaultArgs: [], summary: 'Servidor Web único (puerto 5300, COOP/COEP) para toda la flota ABDSynths.' },
  { id: 'web:sync', category: 'webui', runtime: 'node', scriptRel: 'web/sync_web_and_releases.mjs', defaultArgs: [], summary: 'Genera catálogo declarativo y sincroniza ABDSynthsWeb + ABDSynths-releases.' },
  { id: 'synth:package', category: 'release', runtime: 'node', scriptRel: 'installer/synth_packager.mjs', defaultArgs: [], summary: 'Empaqueta binarios CLAP/VST3/Standalone en _releases_staging con SHA-256.' },
  { id: 'ci:bootstrap', category: 'release', runtime: 'node', scriptRel: 'ci/bootstrap_ci_workspace.mjs', defaultArgs: [], summary: 'Prepara ABDShared/SDKs y workspace pnpm para runners CI limpios.' },
  { id: 'ci:sync-workflows', category: 'release', runtime: 'node', scriptRel: 'ci/sync_synth_workflows.mjs', defaultArgs: [], summary: 'Genera o verifica .github/workflows/{ci,release}.yml desde synth.manifest.json.' },
  { id: 'suite:installer', category: 'release', runtime: 'node', scriptRel: 'installer/suite_installer.mjs', defaultArgs: [], summary: 'Instalador/actualizador CLI para plugins y Factory Banks en WORKING FOLDER.' },
  { id: 'qa:security', category: 'qa', runtime: 'node', scriptRel: 'qa/security_scan.mjs', defaultArgs: [], summary: 'Escanea WebUI JS/TS en busca de sinks DOM sin escapar (XSS).' },
  { id: 'qa:reaper-groups', category: 'qa', runtime: 'pwsh', scriptRel: 'qa/reaper-param-groups/run-reaper-param-groups.ps1', defaultArgs: [], summary: 'Verifica agrupación de parámetros VST3 dentro de REAPER.' },
  { id: 'hygiene:lines', category: 'hygiene', runtime: 'python', scriptRel: 'hygiene/audit_line_limits.py', defaultArgs: [], summary: 'Audita límites de líneas (<300 C++, <200 Web).' },
  { id: 'hygiene:prune-baselines', category: 'hygiene', runtime: 'bash', scriptRel: 'hygiene/prune_baselines.sh', defaultArgs: [], summary: 'Poda firmas obsoletas en .github/*-baseline.txt.' },
  { id: 'release:verify', category: 'release', runtime: 'node', scriptRel: 'release/verify_release.mjs', defaultArgs: [], summary: 'Orquesta clean-clone, security_scan, line-limits y suites de test.' },
  { id: 'release:clean-clone', category: 'release', runtime: 'python', scriptRel: 'release/check_clean_clone.py', defaultArgs: [], summary: 'Exporta git archive limpio de HEAD y ejecuta una comprobación opcional.' },
  { id: 'synth:build', category: 'release', runtime: 'node', scriptRel: 'release/synth_build.mjs', defaultArgs: [], summary: 'Compila y certifica un sinte (registry, tests, WASM, WebUI y nativo).' },
  { id: 'synth:snapshot', category: 'release', runtime: 'node', scriptRel: 'release/snapshot_synth.mjs', defaultArgs: [], summary: 'Genera un ZIP reproducible del sinte, ABDShared y semilla de banco.' },
  { id: 'synth:new', category: 'factory', runtime: 'node', scriptRel: 'factory/synth_new.mjs', defaultArgs: [], summary: 'Genera un repo Thin-Shell completo (shared-engine o incubate) con TUID/puerto únicos.' },
  { id: 'synth:verify-new', category: 'factory', runtime: 'node', scriptRel: 'factory/verify_synth_new.mjs', defaultArgs: [], summary: 'Gate CI efímero: crea un sinte temporal, corre Vitest/C++20 y lo borra.' },
  { id: 'suite:audit', category: 'audit', runtime: 'node', scriptRel: 'audit/suite_audit.mjs', defaultArgs: [], summary: 'Auditor determinista por reglas (danger..cosmetic) sobre git ls-files.' },
  { id: 'synth:doctor', category: 'audit', runtime: 'node', scriptRel: 'audit/synth_doctor.mjs', defaultArgs: [], summary: 'Evalúa madurez Synth Factory v3 y genera manifiestos con --fix.' },
  { id: 'wasm:stamp', category: 'audit', runtime: 'node', scriptRel: 'audit/wasm_freshness.mjs', defaultArgs: [], summary: 'Sella y verifica frescura C++ <-> WASM + commit de ABDShared.' },
  { id: 'binary:deps', category: 'audit', runtime: 'node', scriptRel: 'audit/binary_deps_check.mjs', defaultArgs: [], summary: 'Puerta estática PE/DLL (dumpbin /DEPENDENTS): 0 JUCE y 0 CRT dinámico.' },
  { id: 'synth:certify', category: 'audit', runtime: 'node', scriptRel: 'audit/synth_certify.mjs', defaultArgs: [], summary: 'Gate integral: Zero-JUCE, seguridad WebUI, snapshot y C++20 CTest.' },
  { id: 'console', category: 'audit', runtime: 'node', scriptRel: 'cli/suite_console.mjs', defaultArgs: [], summary: 'Consola TUI interactiva (auditoría, backups, certificación y Web Hub).' },
  { id: 'assets:app-icons', category: 'assets', runtime: 'python', scriptRel: 'assets/generate_app_icons.py', defaultArgs: [], summary: 'Genera .ico, .icns, .rc y PNGs (32/192/256/512) desde imagen fuente.' },
  { id: 'assets:model-webp', category: 'assets', runtime: 'python', scriptRel: 'assets/optimize_model_image.py', defaultArgs: [], summary: 'Recorta alfa y exporta WebP + miniatura para Assets/models/.' },
  { id: 'assets:vumeter-webp', category: 'assets', runtime: 'python', scriptRel: 'assets/optimize_vumeter_layers.py', defaultArgs: [], summary: 'Convierte las 4 capas PNG del VU analógico a WebP 512x512.' },
  { id: 'banks:hydrate', category: 'banks', runtime: 'node', scriptRel: 'banks/hydrate_factory_banks.mjs', defaultArgs: [], summary: 'Hidrata y verifica semillas Factory en WORKING FOLDER por SHA-256.' },
  { id: 'banks:micro-fixture', category: 'banks', runtime: 'node', scriptRel: 'banks/generate_micro_fixture.mjs', defaultArgs: [], summary: 'Genera un .abdbank sintético <50 KB clean-room para CI offline.' },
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
