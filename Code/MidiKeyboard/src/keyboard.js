/**
 * ABD Unified Keyboard Component
 * ==============================
 * Best-of-breed piano keybed assembled from ABDMS2000, ABDEep, and ABDCZ101.
 *
 * Implementation is split by responsibility across keyboard*.js modules.
 */

import { resolveKeyboardDeps, createKeyboardConfig, createNullKeyboardApi } from './keyboardConfig.js';
import { createKeyboardEnv } from './keyboardEnv.js';
import { initKeyboard } from './keyboardInit.js';
import { createKeyboardApi } from './keyboardApi.js';

// Re-export CZ101_PRESET and live transpose helpers so hosts share a single source of truth
export { CZ101_PRESET } from './utils.js';
export { TRANSPOSE_ANCHOR_NOTE, computeTransposeFromNote, computeEffectiveScaleRoot } from './liveTranspose.js';

/**
 * Create a fully functional keyboard component.
 * @param {Object} deps - Dependencies and configuration
 * @returns {Object} Keyboard instance
 */
export function createKeyboard(deps = {}) {
  const opts = resolveKeyboardDeps(deps);
  const cfg = createKeyboardConfig(opts.config);
  const container = document.getElementById(opts.containerId);
  if (!container) {
    console.warn(`[Keyboard] Container #${opts.containerId} not found`);
    return createNullKeyboardApi();
  }
  const ctx = createKeyboardEnv(opts, cfg, container);
  initKeyboard(ctx);
  return createKeyboardApi(ctx);
}
