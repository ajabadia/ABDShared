#!/usr/bin/env node
/**
 * @file verify_embedded_bundle.mjs
 * @brief Verifica que un binario nativo (.exe/.vst3/.clap) embebe el bundle WebUI compilado
 *        y no el arbol crudo sin empaquetar.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

export const DEFAULT_REQUIRED_MARKERS = Object.freeze(['assets/index.js', 'assets/index.css']);

export function verifyEmbeddedBinary(
  binaryPath,
  {
    requiredMarkers = DEFAULT_REQUIRED_MARKERS,
    forbiddenMarkers = [],
  } = {},
) {
  if (!binaryPath || !fs.existsSync(binaryPath)) {
    return {
      ok: false,
      missing: [...requiredMarkers],
      forbiddenFound: [],
      error: `Binary not found: ${binaryPath}`,
    };
  }

  const bytes = fs.readFileSync(binaryPath);
  const missing = [];
  const forbiddenFound = [];

  for (const marker of requiredMarkers) {
    if (!bytes.includes(Buffer.from(String(marker), 'utf8'))) {
      missing.push(marker);
    }
  }
  for (const marker of forbiddenMarkers) {
    if (bytes.includes(Buffer.from(String(marker), 'utf8'))) {
      forbiddenFound.push(marker);
    }
  }

  const ok = missing.length === 0 && forbiddenFound.length === 0;
  return { ok, missing, forbiddenFound, sizeBytes: bytes.length };
}

function parseArgs(argv) {
  const out = { binary: '', required: [], forbidden: [] };
  for (let i = 0; i < argv.length; ++i) {
    if ((argv[i] === '--binary' || argv[i] === '--binario') && argv[i + 1]) out.binary = argv[++i];
    else if (argv[i] === '--require' && argv[i + 1]) out.required.push(argv[++i]);
    else if (argv[i] === '--forbid' && argv[i + 1]) out.forbidden.push(argv[++i]);
  }
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.binary) {
    console.error('Usage: verify_embedded_bundle.mjs --binary <path> [--require <marker>...] [--forbid <marker>...]');
    process.exit(1);
  }
  const res = verifyEmbeddedBinary(args.binary, {
    requiredMarkers: args.required.length ? args.required : DEFAULT_REQUIRED_MARKERS,
    forbiddenMarkers: args.forbidden,
  });
  if (!res.ok) {
    if (res.error) console.error(res.error);
    if (res.missing.length) console.error(`Missing markers: ${res.missing.join(', ')}`);
    if (res.forbiddenFound.length) console.error(`Forbidden raw markers found: ${res.forbiddenFound.join(', ')}`);
    process.exit(1);
  }
  console.log(`OK: embedded WebUI bundle verified (${args.binary}, ${res.sizeBytes} bytes)`);
}
