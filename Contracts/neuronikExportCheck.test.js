/**
 * @file neuronikExportCheck.test.js
 * @brief Fails when the committed NEURONiK contracts do not match the export
 *        the build produced (WebUI/generated/parameters.generated.json).
 *
 * The export only exists after a build, so the test is skipped when the file or
 * the generator is not there (CI with separate checkouts, fresh clone). When
 * both exist, `--check` names every parameter whose range, default or list of
 * options changed, and that name is what this test prints on failure.
 */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');
const generator = resolve(repoRoot, 'ABDNeural/Scripts/gen_neuronik_spec.mjs');
const artifact = resolve(repoRoot, 'ABDNeural/WebUI/generated/parameters.generated.json');

const runnable = existsSync(generator) && existsSync(artifact);

describe.skipIf(!runnable)('NEURONiK committed contracts vs build export', () => {
  it('matches the export, and names the parameter when it does not', () => {
    const run = spawnSync(process.execPath, [generator, '--check'], { encoding: 'utf8' });
    const detail = `${run.stdout ?? ''}${run.stderr ?? ''}`.trim();
    expect(run.status, detail).toBe(0);
  });
});
