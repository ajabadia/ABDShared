#!/usr/bin/env node
/**
 * @file sync_synth_workflows.mjs
 * @brief Genera o verifica .github/workflows/{ci,release}.yml en repos de sintes desde synth.manifest.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isCliMain } from '../lib/cliUtils.mjs';
import { loadSuiteProducts } from '../installer/installer_paths.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SHARED_ROOT = path.resolve(HERE, '..', '..');
const DEFAULT_SUITE_ROOT = path.resolve(DEFAULT_SHARED_ROOT, '..');

function parseArgs(argv) {
  const out = { repo: '', all: false, dryRun: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--all') out.all = true;
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--check') out.check = true;
  }
  return out;
}

export function renderSynthCiYml({ repoName }) {
  return [
    `name: ${repoName} CI`,
    '',
    'on:',
    '  push:',
    '    branches: [main, master]',
    '  pull_request:',
    '  workflow_dispatch:',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    `  group: ${repoName.toLowerCase()}-ci-\${{ github.ref }}`,
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  synth-ci:',
    '    uses: ajabadia/ABDShared/.github/workflows/reusable-synth-ci.yml@main',
    '    with:',
    `      synth_repo: ${repoName}`,
    '',
  ].join('\n');
}

export function renderSynthReleaseYml({ repoName, productId, appName }) {
  return [
    `name: ${repoName} Release`,
    '',
    'on:',
    '  workflow_dispatch:',
    '    inputs:',
    '      version:',
    '        description: "Versión SemVer (ej. 0.2.0 o 0.2.0-beta.1)"',
    '        required: true',
    '        type: string',
    '      channel:',
    '        description: "Canal de publicación"',
    '        required: true',
    '        type: choice',
    '        default: beta',
    '        options: [prod, beta, alpha]',
    '      notes:',
    '        description: "Notas de versión (opcional)"',
    '        required: false',
    '        type: string',
    '        default: ""',
    '  push:',
    '    tags:',
    '      - "v*"',
    '',
    'permissions:',
    '  contents: read',
    '',
    'jobs:',
    '  synth-release:',
    '    uses: ajabadia/ABDShared/.github/workflows/reusable-synth-release.yml@main',
    '    with:',
    `      synth_repo: ${repoName}`,
    `      product_id: ${productId}`,
    `      app_name: ${appName}`,
    '      version: ${{ inputs.version || \'\' }}',
    '      channel: ${{ inputs.channel || \'\' }}',
    '      notes: ${{ inputs.notes || \'\' }}',
    '    secrets: inherit',
    '',
  ].join('\n');
}

export function syncRepoWorkflows(repoDir, { dryRun = false, check = false } = {}) {
  const manifestPath = path.join(repoDir, 'synth.manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Falta synth.manifest.json en ${repoDir}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const repoName = path.basename(repoDir);
  const productId = manifest.productId || repoName.toLowerCase();
  const appName = manifest.brand?.title || repoName;

  const wfDir = path.join(repoDir, '.github', 'workflows');
  const files = [
    { path: path.join(wfDir, 'ci.yml'), content: renderSynthCiYml({ repoName }) },
    { path: path.join(wfDir, 'release.yml'), content: renderSynthReleaseYml({ repoName, productId, appName }) },
  ];

  const changed = [];
  for (const f of files) {
    const prev = fs.existsSync(f.path) ? fs.readFileSync(f.path, 'utf8') : null;
    if (prev === f.content) continue;
    changed.push(f.path);
    if (!check && !dryRun) {
      fs.mkdirSync(path.dirname(f.path), { recursive: true });
      fs.writeFileSync(f.path, f.content, 'utf8');
    }
  }
  return { repoName, changed };
}

export function runSyncSynthWorkflows(argv = [], io = console) {
  const opts = parseArgs(argv);
  const sharedRoot = DEFAULT_SHARED_ROOT;
  const suiteRoot = DEFAULT_SUITE_ROOT;

  let repoDirs = [];
  if (opts.all) {
    repoDirs = loadSuiteProducts(sharedRoot)
      .filter((p) => p.archetype !== 'suite_tool')
      .map((p) => path.join(suiteRoot, p.repo))
      .filter((dir) => fs.existsSync(path.join(dir, 'synth.manifest.json')));
  } else if (opts.repo) {
    const direct = path.resolve(process.cwd(), opts.repo);
    repoDirs = [fs.existsSync(path.join(direct, 'synth.manifest.json')) ? direct : path.join(suiteRoot, opts.repo)];
  } else {
    io.error('[ci:sync-workflows] Especifica --repo <SynthRepo> o --all.');
    return 1;
  }

  let outOfSync = 0;
  for (const dir of repoDirs) {
    const res = syncRepoWorkflows(dir, { dryRun: opts.dryRun, check: opts.check });
    if (res.changed.length > 0) {
      outOfSync += res.changed.length;
      const mode = opts.check ? 'DESINCRONIZADO' : (opts.dryRun ? 'PLAN' : 'ACTUALIZADO');
      io.log(`[ci:sync-workflows] ${res.repoName}: ${mode} (${res.changed.map((p) => path.basename(p)).join(', ')})`);
    } else {
      io.log(`[ci:sync-workflows] ${res.repoName}: OK`);
    }
  }

  if (opts.check && outOfSync > 0) {
    io.error(`[ci:sync-workflows] ${outOfSync} archivo(s) desincronizados.`);
    return 1;
  }
  return 0;
}

if (isCliMain(import.meta.url)) {
  process.exitCode = runSyncSynthWorkflows(process.argv.slice(2));
}
