/**
 * ABDShared — Components/SynthEngines/index.js
 * Public barrel for embeddable WebUI sound engine panels & host slot registry.
 * Strictly < 200 lines.
 */

export {
  registerEnginePanel, getEnginePanelFactory, listRegisteredEnginePanels,
  mountEnginePanel, EnginePanelHost, DEFAULT_ENGINE_METADATA, ENGINE_CATEGORIES,
  registerEngineMetadata, getEngineMetadata, renderEngineCoverHtml,
  registerEngineDefinition, getEngineFactoryPresets, isRegisteredAlgorithmicEngine,
  resolveEngineThemeId,
} from './enginePanelRegistry.js';

export { GenericEnginePanel, createGenericEnginePanel } from './genericEnginePanel.js';
export {
  UNIFIED_COMMON_SPECS, UNIFIED_SECTIONS, ENGINE_DRAWER_CAPABILITIES,
  resolveUnifiedEngineControls, getEngineDrawerCapabilities,
} from './Common/unifiedEngineControlSpecs.js';

export { StructuredRomplerPanel, createStructuredRomplerPanel, createJv880EnginePanel, createU220EnginePanel, createD70EnginePanel } from './StructuredRompler/structuredRomplerPanel.js';
export { ROMPLER_MANIFESTS, buildStructuredRomplerBlocks } from './StructuredRompler/structuredRomplerBlocks.js';
export { JV880_FACTORY_NAMES, JV880_WAVE_NAMES, parseJv880SyxBuffer, encodeJv880PatchToDt1Syx } from './StructuredRompler/jv880SysexCodec.js';
export { createJv880BrowserBridge, registerImportedJv880Bank } from './StructuredRompler/jv880SysexBankStore.js';

export { Mcs48EnginePanel, createMcs48EnginePanel } from './Mcs48/Mcs48EnginePanel.js';
export { MCS48_PARAMETERS_SPEC, MCS48_PARAM_LOOKUP, MCS48_VOICE_PARAMS, MCS48_TELEMETRY_KEYS } from './Mcs48/mcs48ParamSpecs.js';

export { La50EnginePanel, createLa50EnginePanel } from './LinearArithmetic/La50EnginePanel.js';
export { LA50_MANIFEST, LA50_MANIFESTS, buildLa50ToneBlockRows } from './LinearArithmetic/la50Blocks.js';
export { LA50_PARAM_SPECS, LA50_I18N, LA50_TONES, LA50_KEY_MODES, LA50_PROFILES, LA50_FACTORY_NAMES } from './LinearArithmetic/la50ParamSpecs.js';
export { D50_NAME_CHARS, parseD50SyxBuffer, encodeD50HexToDt1Syx, unpackLa50SyxHexToFlatParams } from './LinearArithmetic/la50SysexCodec.js';
export { CM32_TONES, CM32_FACTORY_NAMES, parseCm32SyxBuffer, encodeCm32HexToDt1Syx, unpackCm32HexToFlatParams } from './LinearArithmetic/cm32SysexCodec.js';
export { mountLa50HeaderControls } from './LinearArithmetic/la50HeaderControls.js';
export { registerImportedD50Bank, triggerD50SyxDownload } from './LinearArithmetic/la50SysexBankStore.js';

export { Tb303EnginePanel, createTb303EnginePanel } from './Tb303/Tb303EnginePanel.js';
export {
  TB303_WAVE_OPTIONS, TB303_DRIVE_OPTIONS, TB303_PARAMETERS_SPEC, TB303_PARAM_LOOKUP,
  TB303_FACTORY_PRESETS, tb303NormToDomain, tb303DomainToNorm, tb303WireToDomain, tb303DomainToWire,
} from './Tb303/tb303ParamSpecs.js';

export { EmaxEnginePanel, createEmaxEnginePanel } from './Emax/EmaxEnginePanel.js';
export { EmaxMenuView, createEmaxMenuView } from './Emax/emaxMenuView.js';
export {
  EMAX_PARAMETERS_SPEC, EMAX_PARAM_LOOKUP, EMAX_MENU_PAGES, EMAX_TELEMETRY_KEYS,
  EMAX_FACTORY_PRESETS, emaxWireToNorm, emaxNormToWire, emaxNormToPhysicalDomain,
} from './Emax/emaxParamSpecs.js';

export { EosEnginePanel, createEosEnginePanel } from './Eos/EosEnginePanel.js';
export { EOS_FACTORY_PRESETS, EOS_PARAM_SPECS, EOS_TELEMETRY_KEYS } from './Eos/eosParamSpecs.js';

export { Emulator1EnginePanel, createEmulator1EnginePanel } from './Emulator1/Emulator1EnginePanel.js';
export { EMULATOR1_FACTORY_PRESETS, EMULATOR1_PARAM_SPECS, EMULATOR1_TELEMETRY_KEYS } from './Emulator1/emulator1ParamSpecs.js';
export { EMULATOR1_UNIFIED_BINDINGS, EMULATOR1_DRAWER_CAPABILITIES } from './Emulator1/emulator1UnifiedBindings.js';

export {
  ROMPLER_I18N, ROMPLER_PARAM_SPECS, ROMPLER_STRUCTURES, ROMPLER_SOURCES,
  ROMPLER_FILTER_MODELS, ROMPLER_FILTER_MODES, ROMPLER_LFO_SHAPES,
  ROMPLER_DRUM_TRIGGERS, ROMPLER_DRUM_QUICK_NOTES,
} from './StructuredRompler/romplerParamSpecs.js';

export { EngineHeaderBar } from './Common/engineHeaderBar.js';
export { EnginePresetBrowser } from './Common/enginePresetBrowser.js';
export {
  userPresetsStore, restorePresetWaves, normalizeHartmannCategory,
  getHartmannCategoryInfo, listHartmannCategories,
} from './Common/engineUserPresetsStore.js';
export { RomplerWavePicker } from './StructuredRompler/romplerWavePicker.js';
export { flattenRomplerStateJson, buildDefaultRomplerFlatState, extractRomplerPatchMeta } from './StructuredRompler/romplerStateFlatten.js';

export {
  renderCoverArtHtml, showCoverHoverPopover, hideCoverHoverPopover,
  openCoverModal, closeCoverModal, closeAllCoverPopups, attachCoverPopup,
} from '../CoverPopup/coverPopup.js';

export { TrDrumsEnginePanel, createTrDrumsEnginePanel } from './TrDrums/TrDrumsEnginePanel.js';
export { TR808_SPECS, TR909_SPECS, getTrDigitalSpecs } from './TrDrums/trDrumsParamSpecs.js';
export { SP12_SPECS, DMX_SPECS, RZ1_SPECS, getP4Specs } from './TrDrums/trDrumsP4Specs.js';
export { TR_DIGITAL_P4_COVERS, resolveTrDigitalP4Cover } from './TrDrums/trDrumsP4Covers.js';

export {
  AbyssMindEnginePanel, createAbyssMindEnginePanel, createAbyssMindSynthSurface, ABYSSMIND_MANIFEST,
} from './AbyssMind/AbyssMindEnginePanel.js';
export { AbyssMindSynthView } from './AbyssMind/abyssMindSynthView.js';
export { ABYSSMIND_BLOCK_ROWS } from './AbyssMind/abyssMindBlocks.js';
export { AbyssMindModMatrixView } from './AbyssMind/abyssMindModMatrixView.js';
export { AbyssMindFxView } from './AbyssMind/abyssMindFxView.js';
export {
  ABYSSMIND_SYNTH_ROWS, ABYSSMIND_PARAM_SPECS, ABYSSMIND_ARCHETYPES, randomizeAbyssMindPatch,
} from './AbyssMind/abyssMindParamSpecs.js';
export { ABYSSMIND_EXTRA_SPECS, resolveAbyssMindSpec } from './AbyssMind/abyssMindExtraSpecs.js';
export {
  parseDeepMindSyxBuffer, decodeDeepMindRaw242, unpackAbyssMindHexToFlatParams, encodeDeepMindSingleSyx,
  unpackDeepMind7Bit, packDeepMind7Bit, bytesToHex, hexToBytes242,
} from './AbyssMind/abyssMindSysexCodec.js';
export { decodeDeepMindFxRaw242, decodeDeepMindFxFromState } from './AbyssMind/abyssMindFxCodec.js';
export {
  createAbyssMindBrowserBridge, createAbyssMindBankManagerHostBridge,
  registerImportedAbyssMindBank, clearImportedAbyssMindBanks,
} from './AbyssMind/abyssMindSysexBankStore.js';

export { MinMgEnginePanel, createMinMgEnginePanel } from './MinMg/MinMgEnginePanel.js';
export { MINMG_PARAM_SPECS } from './MinMg/minMgParamSpecs.js';

export { AkaiS56EnginePanel, createAkaiS56EnginePanel } from './AkaiS56/AkaiS56EnginePanel.js';
export {
  AKAI_S56_PARAM_SPECS, AKAI_S56_PARAM_LOOKUP, akaiWireToNorm, akaiNormToWire, akaiNormToPhysicalDomain,
} from './AkaiS56/akaiS56ParamSpecs.js';

export { AkaiZ48EnginePanel, createAkaiZ48EnginePanel } from './AkaiZ48/AkaiZ48EnginePanel.js';
export {
  AKAI_Z48_PARAM_SPECS, AKAI_Z48_PARAM_LOOKUP, AKAI_Z48_PAGES, AKAI_Z48_SECTION_TAB,
  AKAI_Z48_TOP_TABS, akaiZ48EngineKey, akaiZ48WireToNorm, akaiZ48NormToWire, akaiZ48WireToEngine, akaiZ48EngineToWire,
} from './AkaiZ48/akaiZ48ParamSpecs.js';

export * from './AkaiS950/index.js';
export * from './AkaiS3000/index.js';
export * from './RolandS7xx/index.js';

export {
  Juno601EnginePanel, createJuno601EnginePanel, JUNO601_MANIFEST,
} from './Juno601/Juno601EnginePanel.js';
export { Juno601SynthView } from './Juno601/juno601SynthView.js';
export { JUNO601_BLOCK_ROWS, JUNO601_PARAM_SPECS } from './Juno601/juno601Blocks.js';
export {
  JUNO601_RE201_KEY_MAP, createJuno601Re201Bridge, toRe201Key,
} from './Juno601/juno601Re201Bridge.js';

export {
  MikroViusEnginePanel, createMikroViusEnginePanel, MIKROVIUS_MANIFEST,
} from './MikroVius/MikroViusEnginePanel.js';
export { MIKROVIUS_BLOCKS, MIKROVIUS_BLOCK_ROWS, MIKROVIUS_PARAM_SPECS } from './MikroVius/mikroViusParamSpecs.js';
export {
  parseMikroViusSyxBuffer, encodeMikroViusSingleSyx, unpackMikroViusHexToFlatParams, unpackMikroViusBytesToFlatParams,
} from './MikroVius/mikroViusSysexCodec.js';
export {
  createMikroViusBrowserBridge, createMikroViusBankManagerHostBridge,
  registerImportedMikroViusBank, listImportedMikroViusBanks, clearImportedMikroViusBanks,
} from './MikroVius/mikroViusSysexBankStore.js';
export { Mc303EnginePanel, createMc303EnginePanel, MC303_MANIFEST } from './Mc303/Mc303EnginePanel.js';
export { MC303_TONE_BLOCK_ROWS, buildMc303DrumPadBlock, MC303_ALL_PARAM_SPECS } from './Mc303/mc303Blocks.js';
export { MC303_PARAMETER_SPEC, MC303_FACTORY_PRESETS, MC303_DRUM_QUICK_NOTES } from './Mc303/mc303ParamSpecs.js';
export { Mc303DrumMapView } from './Mc303/mc303DrumMapView.js';
export { Mc303DrumKitOverview } from './Mc303/mc303DrumKitOverview.js';
export { MC303_UNIFIED_BINDINGS, MC303_DRAWER_CAPABILITIES } from './Mc303/mc303UnifiedBindings.js';
export { Pro008EnginePanel, createPro008EnginePanel, PRO008_MANIFEST } from './Pro008/Pro008EnginePanel.js';
export { PRO008_BLOCK_ROWS, buildPro008Blocks } from './Pro008/pro008Blocks.js';
export { PRO008_PARAM_SPECS, PRO008_PARAM_LOOKUP, PRO008_FACTORY_PRESETS } from './Pro008/pro008ParamSpecs.js';
export { parsePro008Syx, buildPro008Syx } from './Pro008/pro008SysexCodec.js';
export {
  createPro008BrowserBridge, createPro008BankManagerHostBridge,
  registerImportedPro008Bank, listImportedPro008Banks, clearImportedPro008Banks,
} from './Pro008/pro008SysexBankStore.js';
export { PRO008_UNIFIED_BINDINGS, PRO008_DRAWER_CAPABILITIES } from './Pro008/pro008UnifiedBindings.js';
export { Sys1mEnginePanel, createSys1mEnginePanel, SYS1M_MANIFEST } from './Sys1m/Sys1mEnginePanel.js';
export { SYS1M_BLOCK_ROWS, buildSys1mBlocks } from './Sys1m/sys1mBlocks.js';
export {
  SYS1M_PARAM_SPECS, SYS1M_PARAM_LOOKUP, SYS1M_FACTORY_PRESETS,
  sys1mNormToDomain, sys1mDomainToNorm, sys1mWireToDomain, sys1mDomainToWire,
} from './Sys1m/sys1mParamSpecs.js';
export { parseSys1mPrm, serializeSys1mPrm, createSys1mBrowserBridge } from './Sys1m/sys1mPrmBankStore.js';
export { SYS1M_UNIFIED_BINDINGS, SYS1M_DRAWER_CAPABILITIES } from './Sys1m/sys1mUnifiedBindings.js';
