// ─────────────────────────────────────────────────────────
// @abdsynths/shared — Utils type definitions
// ─────────────────────────────────────────────────────────

export function escText(s: unknown): string;
export function escAttr(s: unknown): string;
export function escHtml(s: unknown): string;
export function escapeHtml(s: unknown): string;
export function clamp01(v: unknown, fallback?: number): number;

export interface QuarantineVerdict {
  readonly retenido: boolean;
  readonly motivo: string | null;
  readonly faltaMotivo: boolean;
}

export interface QuarantineRule {
  readonly campoEstado: string;
  readonly valorEstado: string;
  readonly campoMotivo: string;
  readonly motivoPorDefecto?: string;
}

export const POLITICA: Readonly<QuarantineRule>;
export const POLITICAS: readonly QuarantineRule[];

export function veredicto(contrato: unknown): QuarantineVerdict;
export function esRetenido(contrato: unknown): boolean;
export function motivoDe(contrato: unknown): string | null;
export function motivoParaMostrar(contrato: unknown): string | null;
export function auditar(nombre: string, contrato: unknown): string[];
export function estadosDeclaradosPorElEsquema(esquema: unknown): string[] | null;
export function esquemaAplica(esquema: unknown): boolean;
export function ningunEsquemaAplica(esquemas: readonly unknown[]): boolean;
export function comprobarContraElEsquema(esquema: unknown): string[];
export function contratoDerivaIgual(derivadas: unknown): string[];

export interface HistoryStatus {
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  compareMode: 'A' | 'B';
  hasBaseline: boolean;
  undoLabel?: string;
  redoLabel?: string;
}

export class HistoryManager<T = unknown> {
  constructor(opts?: {
    maxSteps?: number;
    coalesceMs?: number;
    serialize?: (s: T) => string;
    deserialize?: (raw: string) => T;
  });
  init(initialState: T, opts?: { resetBaseline?: boolean }): void;
  push(nextState: T, label?: string, meta?: { coalesceKey?: string; nowMs?: number }): boolean;
  undo(): { state: T; label: string } | null;
  redo(): { state: T; label: string } | null;
  captureCompareBaseline(state: T): void;
  toggleCompare(currentState: T): { mode: 'A' | 'B'; state: T } | null;
  clear(): void;
  getStatus(): HistoryStatus;
  onChange(cb: (status: HistoryStatus) => void): () => void;
}
export function createHistoryManager<T = unknown>(opts?: ConstructorParameters<typeof HistoryManager<T>>[0]): HistoryManager<T>;

export interface ParamDescriptorSpec {
  id: string;
  min?: number;
  max?: number;
  default?: number;
  isDiscrete?: boolean;
  type?: string;
}

export class ParamStore {
  constructor(options?: {
    parameters?: ParamDescriptorSpec[];
    bridge?: Record<string, unknown> | null;
    history?: HistoryManager<Record<string, number>> | null;
    normalizeOnControl?: boolean;
  });
  setBridge(bridge: Record<string, unknown> | null): void;
  setHistory(history: HistoryManager<Record<string, number>> | null): void;
  getSpec(paramId: string): ParamDescriptorSpec | null;
  get(paramId: string): number | undefined;
  getSnapshot(): Record<string, number>;
  clamp(paramId: string, physicalValue: number): number;
  normalize(paramId: string, physicalValue: number): number;
  denormalize(paramId: string, normValue: number): number;
  onChange(paramId: string, cb: (value: number, paramId: string) => void): () => void;
  register(paramId: string, control: unknown): () => void;
  unregister(paramId: string, control: unknown): void;
  applyToControl(paramId: string, control: unknown, physicalValue: number): void;
  setParam(paramId: string, physicalValue: number, options?: {
    notifyBridge?: boolean;
    sourceControl?: unknown;
    recordHistory?: boolean;
    coalesceKey?: string;
    label?: string;
    nowMs?: number;
  }): boolean;
  applySnapshot(values?: Record<string, number>, options?: { notifyBridge?: boolean; recordHistory?: boolean }): void;
  resetToDefaults(options?: { notifyBridge?: boolean; recordHistory?: boolean }): void;
  beginGesture(paramId: string): void;
  endGesture(paramId: string): void;
}
export function createParamStore(options?: ConstructorParameters<typeof ParamStore>[0]): ParamStore;

export function createCompareManager<T extends { slot: number }>(deps: {
  readSnapshot: () => T | null;
  loadSaved: (slot: number) => void;
  restore: (snap: T) => void;
}): {
  readonly isActive: boolean;
  readonly slot: number | null;
  enter(): boolean;
  exit(): boolean;
  clear(): void;
};

export function createWriteManager(deps: {
  slotCount?: number;
  nameMaxLen?: number;
  getCurrentSlot: () => number;
  seedName: (slot: number) => string;
  cycleChar: (name: string, cursor: number, isUp: boolean) => string;
  sanitizeName?: (raw: unknown) => string;
  savePreset: (slot: number, name: string) => boolean | void;
}): {
  readonly state: { active: boolean; phase: 'slot' | 'name'; targetSlot: number; name: string; cursor: number };
  readonly isActive: boolean;
  enter(): void;
  exit(): void;
  cycleSlot(isUp: boolean): void;
  advanceToName(): void;
  moveCursor(delta: number): void;
  cycleChar(isUp: boolean): void;
  setName(raw: unknown): void;
  commit(): boolean;
};

export function detectNativeHost(win?: unknown): boolean;
export class BaseWasmAudioBridge {
  constructor(config?: Record<string, unknown>);
  readonly audioContext: AudioContext | null;
  readonly ready: boolean;
  readonly pendingCount: number;
  onTelemetry(cb: (telemetry: Record<string, unknown>) => void): () => void;
  onReady(cb: () => void): () => void;
  onMessage(cb: (msg: Record<string, unknown>) => void): () => void;
  initAudio(): Promise<boolean>;
  post(msg: Record<string, unknown>): void;
  setMasterGain(value: number): void;
  dispose(): Promise<void>;
}
export function createWasmAudioBridge(config?: Record<string, unknown>): BaseWasmAudioBridge;
export function createBaseWasmWorkletClass(BaseClass?: unknown): unknown;
export class BaseWasmWorkletProcessor {}

export function detectHostKind(win?: unknown): 'choc' | 'webview2' | 'wasm';
export function createWebViewBridgeClient(options?: Record<string, unknown>): {
  hostKind: 'choc' | 'webview2' | 'wasm';
  isNative: boolean;
  send(msg: Record<string, unknown>): void;
  call(method: string, args?: Record<string, unknown>): Promise<unknown>;
  setParameter(keyOrIndex: string | number, value: number): void;
  beginGesture(id: number | string): boolean;
  endGesture(id: number | string): boolean;
  endAllGestures(): number;
  getOpenGestureCount(): number;
  onMessage(cb: (msg: unknown) => void): () => void;
  dispose(): void;
};

export * from './HardwareSync/index';
export * from './Midi/index';

export interface ShortcutSpec {
  action: string;
  key: string;
  primary?: boolean;
  shift?: boolean;
  alt?: boolean;
}
export const DEFAULT_SHORTCUTS: readonly ShortcutSpec[];
export function isEditableTarget(target: unknown): boolean;
export function matchShortcut(event: KeyboardEvent | Record<string, unknown>, shortcuts?: readonly ShortcutSpec[]): string | null;
export function createShortcutRegistry(options?: {
  shortcuts?: ShortcutSpec[];
  onAction?: (action: string, event: KeyboardEvent) => void;
  target?: EventTarget | null;
  ignoreEditable?: boolean;
}): {
  register(shortcut: ShortcutSpec): boolean;
  unregister(action: string): number;
  setOnAction(fn: ((action: string, event: KeyboardEvent) => void) | null): void;
  list(): ShortcutSpec[];
  handleKeyDown(event: KeyboardEvent): string | null;
  attach(target?: EventTarget | null): () => void;
  detach(): void;
};

export function encodeWav(opts: {
  channels: Array<Float32Array | number[]>;
  sampleRate?: number;
  bitDepth?: 16 | 32;
}): ArrayBuffer;
export function decodeWavHeaderAndSamples(buffer: ArrayBuffer | ArrayBufferView): {
  channels: Float32Array[];
  sampleRate: number;
  bitDepth: number;
  format: number;
  numChannels: number;
  frameCount: number;
};

export const LIVE_RECORDER_MAX_SECONDS: 600;
export function createLiveRecorder(opts?: {
  sampleRate?: number;
  bitDepth?: 16 | 32;
  channels?: 1 | 2;
  maxSeconds?: number;
}): {
  push(block: [Float32Array, Float32Array?]): number;
  stop(): { wavBuffer: ArrayBuffer; frames: number; sampleRate: number; bitDepth: 16 | 32; channels: 1 | 2 };
  reset(): void;
  readonly maxFrames: number;
  readonly sampleRate: number;
  readonly bitDepth: number;
  readonly channels: 1 | 2;
  readonly frames: number;
  readonly isFull: boolean;
  readonly seconds: number;
};

export function normalizeWavFilename(name?: string, prefix?: string): string;
export function downloadWavBuffer(wavBuffer: ArrayBuffer, filename: string): string;
export function createLiveRecordingSession(opts?: {
  getAudioSource?: () => { ctx?: AudioContext | null; node?: AudioNode | null };
  onBeforeStart?: () => void | Promise<void>;
  onStateChange?: (state: { recording: boolean; recordingSeconds: number }) => void;
  onComplete?: (result: { wavBuffer: ArrayBuffer; frames: number; sampleRate: number; bitDepth: 16 | 32; channels: 1 | 2; filename: string }) => void;
  onError?: (err: unknown) => void;
  defaultPrefix?: string;
  maxSeconds?: number;
}): {
  start(opts?: { filename?: string; bitDepth?: 16 | 32; channels?: 1 | 2; maxSeconds?: number }): Promise<boolean>;
  stop(): { wavBuffer: ArrayBuffer; frames: number; sampleRate: number; bitDepth: 16 | 32; channels: 1 | 2 } | null;
  toggle(opts?: { filename?: string; bitDepth?: 16 | 32; channels?: 1 | 2; maxSeconds?: number }): boolean | Promise<boolean> | null;
  isRecording(): boolean;
};

export interface MidiTrackInput {
  name?: string;
  channel1to16?: number;
  notes?: Array<{ midiNote: number; startTick: number; durationTicks?: number; velocity?: number }>;
}
export function encodeMidiFileType1(opts?: {
  ppq?: number;
  bpm?: number;
  tracks?: MidiTrackInput[];
}): Uint8Array;

export const PATCH_NAME_DICTIONARIES: Readonly<Record<string, {
  readonly adjectives: readonly string[];
  readonly nouns: readonly string[];
}>>;
export function generateRandomPatchName(opts?: {
  category?: string;
  rng?: () => number;
  maxLen?: number;
}): string;

export interface FileDropRoute {
  id: string;
  extensions?: string[];
  match?: (file: File, headerBytes: Uint8Array) => boolean;
  handle: (file: File, ctx: Record<string, unknown>) => Promise<unknown> | unknown;
}
export function createFileDropRouter(targetEl: EventTarget | null, options?: {
  routes?: FileDropRoute[];
  maxFileBytes?: number;
  dragOverClass?: string;
  onDropStart?: (file: File, route: FileDropRoute) => void;
  onDropError?: (err: Error, file: File) => void;
  onUnhandled?: (file: File) => void;
}): {
  registerRoute(route: FileDropRoute): void;
  routeFiles(fileList: Iterable<File>, context?: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
  destroy(): void;
};
