/**
 * ABDShared — Components/UnitKit/index.js
 * Public barrel for the unified DRY UI Kit & Shells (Synth Engines & FX Faceplates).
 * Strictly < 200 lines.
 */

export {
  getUnitKitDefaults,
  configureUnitKitDefaults,
  registerUnitOverride,
  unregisterUnitOverride,
  getUnitOverride,
  clearUnitOverrides,
  resolveUnitContext,
} from './unitKitRegistry.js';

export {
  kitRoundSym,
  getSpecDefault,
  kitSpecToNorm,
  kitNormToRaw,
  formatKitValue,
  resolveSpecLabel,
  resolveSpecKey,
  safeSetBridgeParam,
} from './unitKitParamMath.js';

export {
  UnitBindingScope,
  runUnitBoundary,
} from './unitBindingScope.js';

export {
  createKitCard,
  createKitSubCard,
  createKitSubTabs,
  createKitStatusPill,
  createKitLcdStrip,
} from './unitKitCards.js';

export {
  mountKitKnob,
  mountKitToggle,
  mountKitSelect,
  mountKitSegmented,
  mountKitSlider,
  mountKitSpecCell,
  mountKitManifestSections,
} from './unitKitControls.js';

export {
  mountKitFader,
  mountKitNumberBox,
  mountKitHardwareSwitch,
} from './unitKitExtendedControls.js';

export {
  mountKitRockerSwitch,
} from './unitKitRockerSwitch.js';

export {
  HardwareFader,
  HardwareButtonToggle,
} from './unitKitHardwareControls.js';

export {
  attachUnitKitTooltip,
} from './unitKitTooltip.js';

export {
  evaluateWhen,
  mountKitBlock,
} from './unitKitBlocks.js';
export { createBlockDrawer } from './unitBlockDrawer.js';
export {
  resolveBlocksForLayout,
  mountKitBlockGroup,
  mountKitBlockSubTabs,
} from './unitKitBlockLayout.js';

export { UnitEngineShell, createManifestEnginePanel } from './unitEngineShell.js';
export { attachShellUniversalLcd } from './unitEngineShellLcd.js';
export { UnitFxShell, createKitFxFaceplate } from './unitFxShell.js';
export { mountKitControlSequencer } from './unitKitControlSeq.js';
export { StandaloneSynthShell, createStandaloneSynthShell } from './unitStandaloneShell.js';
export { mountKeyboardMasterStrip } from './unitKeyboardMasterStrip.js';
export { createDisplayStateBus, formatDisplayLines, midiNoteToName } from '../LcdDisplay/displayStateBus.js';
export { mountUniversalLcd } from '../LcdDisplay/universalLcd.js';
export { mountKitVoiceLeds, mountKitTrafficCounters, bindDisplayBusToLcd } from './unitKitMetrology.js';
export { formatSignalProbeReadout, createSignalProbeTooltip } from './signalProbeTooltip.js';
export {
  CHASSIS_SURFACES,
  CHASSIS_CHEEKS,
  CONTROL_VARIANTS,
  indexCddParameters,
  resolveCddControlSpec,
  resolveVariationCascade,
  mountUnitKitV3Surface,
} from './unitKitV3Contract.js';
export {
  mountKitStepStrip,
  mountKitLed,
  mountKitVu,
  mountKitLcdCell,
  mountKitAdsrCell,
  mountKitXyPadCell,
  mountKitModMatrixCell,
} from './unitKitVisualCells.js';
