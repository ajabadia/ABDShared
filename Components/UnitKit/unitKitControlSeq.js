/**
 * ABDShared — Components/UnitKit/unitKitControlSeq.js
 * Reusable UnitKit adapter mounting ControlSequencerModal into any UnitEngineShell pane.
 * Strictly < 95 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { ControlSequencerModal } from '../ControlSequencer/ControlSequencerModal.js';
import { safeSetBridgeParam } from './unitKitParamMath.js';

const PARAM_KEY_MAP = Object.freeze({
  enabled: 'seqEnabled',
  length: 'seqLength',
  clock: 'seqClockDiv',
  clockDiv: 'seqClockDiv',
  swing: 'seqSwing',
  slewRate: 'seqSlew',
  slew: 'seqSlew',
  keyLoop: 'seqKeySync',
  keySync: 'seqKeySync',
  activeTrack: 'seqActiveTrack',
});

function emitParam(bridge, key, value) {
  if (key === 'steps') return;
  const numVal = typeof value === 'boolean' ? (value ? 1 : 0) : Number(value);
  if (!Number.isFinite(numVal)) return;
  if (typeof bridge?.setControlSeqParam === 'function') {
    bridge.setControlSeqParam(key, value);
    return;
  }
  const mappedKey = PARAM_KEY_MAP[key] || key;
  safeSetBridgeParam(bridge, mappedKey, numVal);
}

function emitStep(bridge, stepIndex, value) {
  const numVal = Number(value);
  if (!Number.isFinite(numVal)) return;
  if (typeof bridge?.setControlSeqStep === 'function') {
    bridge.setControlSeqStep(stepIndex, numVal);
    return;
  }
  safeSetBridgeParam(bridge, `seqStep${stepIndex}`, numVal);
}

function buildSyncPatch(state = {}, maxSteps = 32) {
  if (state?.controlSeq && typeof state.controlSeq === 'object') return { ...state.controlSeq };
  const patch = {};
  if (state.seqEnabled !== undefined) patch.enabled = Boolean(state.seqEnabled);
  if (state.seqLength !== undefined) patch.length = Number(state.seqLength) || 16;
  if (state.seqClockDiv !== undefined) patch.clock = Number(state.seqClockDiv) || 0;
  if (state.seqSwing !== undefined) patch.swing = Number(state.seqSwing) ?? 50;
  if (state.seqSlew !== undefined) patch.slewRate = Number(state.seqSlew) || 0;
  if (state.seqKeySync !== undefined) patch.keyLoop = Number(state.seqKeySync) || 0;
  if (state.seqActiveTrack !== undefined) patch.activeTrack = Number(state.seqActiveTrack) || 0;
  let hasFlatStep = false;
  const steps = [];
  for (let i = 0; i < maxSteps; i++) {
    const val = state[`seqStep${i}`];
    if (val !== undefined) hasFlatStep = true;
    steps.push(Number(val) || 0);
  }
  if (hasFlatStep) patch.steps = steps;
  return patch;
}

export function mountKitControlSequencer(container, bridge, options = {}) {
  const maxSteps = [8, 16, 32].includes(options.maxSteps) ? options.maxSteps : 32;
  const modal = new ControlSequencerModal({
    container,
    locale: options.locale || 'es',
    maxSteps,
    stepRange: options.stepRange,
    tracks: options.tracks,
    initialState: options.initialState,
    onParamChange: (key, value) => emitParam(bridge, key, value),
    onStepChange: (step, value) => emitStep(bridge, step, value),
    onLoadPreset: () => modal.state.steps.forEach((v, idx) => emitStep(bridge, idx, v)),
    onReset: () => {
      emitParam(bridge, 'enabled', modal.state.enabled);
      modal.state.steps.forEach((v, idx) => emitStep(bridge, idx, v));
    },
  });

  return {
    modal,
    sync(state = {}) {
      const patch = buildSyncPatch(state, maxSteps);
      if (Object.keys(patch).length > 0) modal.syncState(patch);
    },
    destroy() {
      modal.destroy();
    },
  };
}
