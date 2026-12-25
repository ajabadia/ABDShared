#!/usr/bin/env node
/**
 * @file binary_deps_check.mjs
 * @brief Puerta estática de dependencias PE/DLL (equivalente a dumpbin /DEPENDENTS):
 *        verifica 0 JUCE, 0 CRT dinámico y 0 DLLs de terceros fuera de Windows OS.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');
const SUITE_ROOT = path.resolve(SHARED_ROOT, '..');

const ALLOWED_OS_DLLS = new Set([
  'kernel32.dll', 'user32.dll', 'gdi32.dll', 'advapi32.dll', 'shell32.dll',
  'ole32.dll', 'oleaut32.dll', 'winmm.dll', 'ws2_32.dll', 'comdlg32.dll',
  'imm32.dll', 'shlwapi.dll', 'uxtheme.dll', 'dwmapi.dll', 'crypt32.dll',
  'bcrypt.dll', 'rpcrt4.dll', 'version.dll', 'winhttp.dll', 'wininet.dll',
  'ntdll.dll', 'setupapi.dll', 'cfgmgr32.dll', 'avrt.dll', 'mmdevapi.dll',
  'ksuser.dll', 'webview2loader.dll', 'ucrtbase.dll', 'msvcrt.dll',
  'msvcp_win.dll', 'combase.dll', 'sechost.dll', 'powrprof.dll', 'psapi.dll',
  'wlanapi.dll', 'iphlpapi.dll', 'userenv.dll', 'netapi32.dll', 'dxgi.dll',
  'd3d11.dll', 'opengl32.dll', 'usp10.dll', 'msimg32.dll', 'propsys.dll',
  'wldap32.dll', 'normaliz.dll', 'dbghelp.dll', 'wtsapi32.dll', 'shcore.dll',
]);

function readCString(buf, off) {
  let end = off;
  while (end < buf.length && buf[end] !== 0) end += 1;
  return buf.toString('ascii', off, end);
}

function rvaToOffset(buf, peOff, secCount, optSize, rva) {
  const secStart = peOff + 24 + optSize;
  for (let i = 0; i < secCount; i += 1) {
    const s = secStart + i * 40;
    const virtSize = buf.readUInt32LE(s + 8);
    const virtAddr = buf.readUInt32LE(s + 12);
    const rawSize = buf.readUInt32LE(s + 16);
    const rawPtr = buf.readUInt32LE(s + 20);
    const span = Math.max(virtSize, rawSize);
    if (rva >= virtAddr && rva < virtAddr + span) return rawPtr + (rva - virtAddr);
  }
  return -1;
}

export function readPeImports(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 0x40 || buf.readUInt16LE(0) !== 0x5A4D) return [];
  const peOff = buf.readUInt32LE(0x3C);
  if (peOff + 24 >= buf.length || buf.readUInt32LE(peOff) !== 0x00004550) return [];
  const secCount = buf.readUInt16LE(peOff + 6);
  const optSize = buf.readUInt16LE(peOff + 20);
  const magic = buf.readUInt16LE(peOff + 24);
  const ddOff = peOff + 24 + (magic === 0x20B ? 112 : 96);
  const impRva = buf.readUInt32LE(ddOff + 8);
  if (impRva === 0) return [];
  const impOff = rvaToOffset(buf, peOff, secCount, optSize, impRva);
  if (impOff < 0) return [];
  const dlls = [];
  for (let i = 0; ; i += 1) {
    const desc = impOff + i * 20;
    if (desc + 20 > buf.length) break;
    const nameRva = buf.readUInt32LE(desc + 12);
    const firstThunk = buf.readUInt32LE(desc + 16);
    if (nameRva === 0 && firstThunk === 0) break;
    const nameOff = rvaToOffset(buf, peOff, secCount, optSize, nameRva);
    if (nameOff >= 0) dlls.push(readCString(buf, nameOff));
  }
  return dlls;
}

export function classifyForbiddenDll(dllName) {
  const low = String(dllName || '').toLowerCase();
  if (low.includes('juce')) return 'JUCE dependency';
  if (/^(msvcp|vcruntime|vcomp|concrt)\d/.test(low) || low === 'ucrtbased.dll') return 'Dynamic MSVC CRT';
  if (low.startsWith('api-ms-win-')) return null;
  if (!ALLOWED_OS_DLLS.has(low)) return `Non-system DLL: ${dllName}`;
  return null;
}

function collectReleaseBinaries(repoDir) {
  const dryRel = path.join(repoDir, 'build-dry', 'Release');
  const rootRel = path.join(repoDir, 'build', 'Release');
  const relDir = fs.existsSync(dryRel) ? dryRel : (!fs.existsSync(path.join(repoDir, 'dry')) && fs.existsSync(rootRel) ? rootRel : null);
  if (!relDir) return [];
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      const low = ent.name.toLowerCase();
      if (ent.isDirectory()) {
        if (low.endsWith('.vst3')) walk(fp, depth + 1);
        else if (depth > 0 && ['contents', 'x86_64-win', 'x86-win'].includes(low)) walk(fp, depth + 1);
        continue;
      }
      if (/(test|smoke|tier1gate|selftest|harness|helper)/.test(low)) continue;
      if (low.endsWith('.exe') || low.endsWith('.clap') || (low.endsWith('.vst3') && ent.isFile())) out.push(fp);
    }
  };
  walk(relDir, 0);
  return out;
}

function main() {
  const args = process.argv.slice(2);
  let targetProduct = '';
  let synthsOnly = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--product' && args[i + 1]) targetProduct = args[++i];
    else if (args[i] === '--synths-only') synthsOnly = true;
    else if (args[i] === '--include-tools') synthsOnly = false;
  }
  const suiteSpec = JSON.parse(fs.readFileSync(path.join(SHARED_ROOT, 'Contracts', 'suite_products.json'), 'utf8'));
  const products = (suiteSpec.products || [])
    .filter((p) => !synthsOnly || (p.archetype !== 'metrology_tool' && p.archetype !== 'suite_tool'))
    .map((p) => p.repo || p.repoName)
    .filter(Boolean);
  if (!synthsOnly && !products.includes('ABDPluginManager') && fs.existsSync(path.join(SUITE_ROOT, 'ABDPluginManager'))) {
    products.push('ABDPluginManager');
  }
  const list = targetProduct ? [targetProduct] : products;
  let checked = 0;
  let violations = 0;
  for (const repo of list) {
    const repoDir = path.join(SUITE_ROOT, repo);
    for (const bin of collectReleaseBinaries(repoDir)) {
      checked += 1;
      const dlls = readPeImports(bin);
      for (const d of dlls) {
        const err = classifyForbiddenDll(d);
        if (err) {
          violations += 1;
          console.error(`[FAIL] ${repo} | ${path.relative(repoDir, bin)} -> ${err}`);
        }
      }
    }
  }
  console.log(`[binary:deps] Binarios PE analizados: ${checked} | Violaciones: ${violations}`);
  process.exit(violations === 0 ? 0 : 1);
}

if (isCliMain(import.meta.url)) main();
