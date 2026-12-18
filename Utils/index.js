// La regla de cuarentena va en el barril y no solo en su fichero para que se
// pueda pedir desde el paquete (`@abdsynths/shared/utils`) y no solo con una
// ruta relativa. El preflight lo importa por aqui.
export {
  POLITICA,
  POLITICAS,
  veredicto,
  esRetenido,
  motivoDe,
  motivoParaMostrar,
  auditar,
  estadosDeclaradosPorElEsquema,
  esquemaAplica,
  ningunEsquemaAplica,
  comprobarContraElEsquema,
  contratoDerivaIgual,
} from './quarantine.js';
export { clamp01 } from './number.js';
export { escAttr, escHtml, escText, escapeHtml } from './escape.js';
export { HistoryManager, createHistoryManager } from './HistoryManager.js';
export { ParamStore, createParamStore } from './ParamStore.js';
export { createCompareManager, createWriteManager } from './PatchFlow.js';
export { detectNativeHost, BaseWasmAudioBridge, createWasmAudioBridge } from './Wasm/BaseWasmAudioBridge.js';
export { createBaseWasmWorkletClass, BaseWasmWorkletProcessor } from './Wasm/BaseWasmWorkletProcessor.js';
export { detectHostKind, createWebViewBridgeClient } from './WebViewBridgeClient.js';
export {
  ERROR_CODES,
  ABDError,
  SysExError,
  MidiError,
  PatchImportError,
  asTypedError,
  ASSEMBLER_STATES,
  SysExAssembler,
  createSysExAssembler,
  createReconnectBackoff,
  SYNC_CONNECTION_STATES,
  createHardwareSyncStore,
} from './HardwareSync/index.js';
export {
  WebMidiService,
  createWebMidiService,
  IDENTITY_INQUIRY_HEX,
  WebMidiDiscovery,
  createWebMidiDiscovery,
} from './Midi/index.js';
export {
  DEFAULT_SHORTCUTS,
  isEditableTarget,
  matchShortcut,
  createShortcutRegistry,
} from './Shortcuts.js';
export { encodeWav, decodeWavHeaderAndSamples } from './WavCodec.js';
export { LIVE_RECORDER_MAX_SECONDS, createLiveRecorder } from './LiveRecorder.js';
export { normalizeWavFilename, downloadWavBuffer, createLiveRecordingSession } from './LiveRecordingSession.js';
export { encodeMidiFileType1 } from './MidiExporter.js';
export { PATCH_NAME_DICTIONARIES, generateRandomPatchName } from './PatchNameDictionaries.js';
export { createFileDropRouter } from './FileDropRouter.js';
export { createPatchHistory } from './patchHistory.js';
