#!/usr/bin/env node
/**
 * @file cli.mjs
 * @brief CLI compartido para generar o validar (--check) ParameterRegistry C++20 y JS desde schema JSON.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  validateAndProcess,
  generateCppHeader,
  generateJsModule,
} from './registry_core.mjs';

const normalizeEol = (s) => String(s ?? '').replace(/\r\n/g, '\n');

export function writeIfChanged(filePath, content) {
  const norm = normalizeEol(content);
  if (fs.existsSync(filePath)) {
    const prev = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    if (prev === norm) return false;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, norm, 'utf8');
  return true;
}

export function parseArgs(argv) {
  const out = { input: '', cpp: '', js: '', namespaceName: 'ABD::Registry', check: false };
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i];
    if (a === '--input' && argv[i + 1]) out.input = argv[++i];
    else if (a === '--cpp' && argv[i + 1]) out.cpp = argv[++i];
    else if (a === '--js' && argv[i + 1]) out.js = argv[++i];
    else if (a === '--namespace' && argv[i + 1]) out.namespaceName = argv[++i];
    else if (a === '--check') out.check = true;
  }
  return out;
}

export function runRegistryCli(argv, io = { log: console.log, error: console.error }) {
  const args = parseArgs(argv);
  if (!args.input) {
    io.error('Usage: cli.mjs --input <schema.json> [--cpp <out.h>] [--js <out.js>] [--namespace <ns>] [--check]');
    return 1;
  }

  const schema = JSON.parse(fs.readFileSync(args.input, 'utf8'));
  const { processed, errors } = validateAndProcess(schema.parameters);
  if (errors.length > 0) {
    for (const err of errors) io.error(`Schema error: ${err}`);
    return 1;
  }

  const targets = [];
  if (args.cpp) {
    targets.push({ filePath: args.cpp, content: generateCppHeader(schema, processed, { namespaceName: args.namespaceName }) });
  }
  if (args.js) {
    targets.push({ filePath: args.js, content: generateJsModule(schema, processed) });
  }
  if (targets.length === 0) {
    io.log(`Schema valid (${processed.length} parameters). Pass --cpp and/or --js to emit files.`);
    return 0;
  }

  let drift = false;
  for (const t of targets) {
    const expected = normalizeEol(t.content);
    if (args.check) {
      const exists = fs.existsSync(t.filePath);
      const actual = exists ? normalizeEol(fs.readFileSync(t.filePath, 'utf8')) : null;
      if (!exists || actual !== expected) {
        io.error(`Registry drift detected in: ${t.filePath}`);
        drift = true;
      } else {
        io.log(`OK (--check): ${t.filePath}`);
      }
    } else {
      const changed = writeIfChanged(t.filePath, expected);
      io.log(`${changed ? 'UPDATED' : 'UNCHANGED'}: ${t.filePath}`);
    }
  }
  return drift ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  process.exitCode = runRegistryCli(process.argv.slice(2));
}
