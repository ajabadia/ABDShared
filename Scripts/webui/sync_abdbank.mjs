#!/usr/bin/env node
/**
 * @file sync_abdbank.mjs
 * @deprecated La sincronizacion del iframe legacy WebUI/abdbank fue retirada por ADR-011
 *             (UnifiedBankModal Zero-Iframe). Este modulo reexporta Scripts/lib/syncDir.mjs
 *             por compatibilidad retroactiva.
 */

import process from 'node:process';
import { isCliMain } from '../lib/cliUtils.mjs';
import { syncDirectory, runSyncDirCli } from '../lib/syncDir.mjs';

export { syncDirectory, runSyncDirCli };

if (isCliMain(import.meta.url)) {
  process.exitCode = runSyncDirCli(process.argv.slice(2));
}
