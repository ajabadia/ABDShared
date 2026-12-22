#!/usr/bin/env node
/**
 * @file syncDir.mjs
 * @brief Sincronizacion determinista de directorios (copia selectiva por contenido + purga de obsoletos).
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isCliMain } from './cliUtils.mjs';

function listRelFiles(baseDir, curDir = baseDir, map = new Map()) {
  if (!fs.existsSync(curDir)) return map;
  for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
    const full = path.join(curDir, entry.name);
    if (entry.isDirectory()) {
      listRelFiles(baseDir, full, map);
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      map.set(rel, full);
    }
  }
  return map;
}

export function syncDirectory(srcDir, dstDir, { dryRun = false } = {}) {
  if (!srcDir || !fs.existsSync(srcDir)) {
    throw new Error(`Source directory not found: ${srcDir}`);
  }

  const srcFiles = listRelFiles(srcDir);
  const dstFiles = listRelFiles(dstDir);
  const copied = [];
  const unchanged = [];
  const removed = [];

  for (const [rel, srcPath] of srcFiles.entries()) {
    const dstPath = path.join(dstDir, rel);
    const srcBuf = fs.readFileSync(srcPath);
    const same = fs.existsSync(dstPath) && fs.readFileSync(dstPath).equals(srcBuf);
    if (same) {
      unchanged.push(rel);
      continue;
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.writeFileSync(dstPath, srcBuf);
    }
    copied.push(rel);
  }

  for (const [rel, dstPath] of dstFiles.entries()) {
    if (!srcFiles.has(rel)) {
      if (!dryRun) {
        fs.unlinkSync(dstPath);
      }
      removed.push(rel);
    }
  }

  return { copied, unchanged, removed };
}

function parseArgs(argv) {
  const out = { src: '', dst: '', dryRun: false, help: false };
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i] === '--help' || argv[i] === '-h') out.help = true;
    else if (argv[i] === '--src' && argv[i + 1]) out.src = argv[++i];
    else if (argv[i] === '--dst' && argv[i + 1]) out.dst = argv[++i];
    else if (argv[i] === '--dry-run') out.dryRun = true;
  }
  return out;
}

export function runSyncDirCli(argv, io = { log: console.log, error: console.error }) {
  const args = parseArgs(argv);
  if (args.help) {
    io.log('Usage: syncDir.mjs --src <dir> --dst <dir> [--dry-run]');
    return 0;
  }
  if (!args.src || !args.dst) {
    io.error('Usage: syncDir.mjs --src <dir> --dst <dir> [--dry-run]');
    return 1;
  }
  const res = syncDirectory(args.src, args.dst, { dryRun: args.dryRun });
  io.log(`syncDir: copied=${res.copied.length} unchanged=${res.unchanged.length} removed=${res.removed.length}`);
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSyncDirCli(process.argv.slice(2));
}
