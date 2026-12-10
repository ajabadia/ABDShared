export const ERROR_CODES: Readonly<Record<string, string>>;

export class ABDError extends Error {
  code: string;
  category: string;
  context: unknown;
  timestamp: number;
  constructor(code: string, message?: string, context?: unknown);
  toJSON(): Record<string, unknown>;
}
export class SysExError extends ABDError {}
export class MidiError extends ABDError {}
export class PatchImportError extends ABDError {}
export function asTypedError(err: unknown, category?: 'generic' | 'sysex' | 'midi' | 'import', code?: string | null): ABDError;

export const ASSEMBLER_STATES: readonly ['waiting', 'collecting', 'complete', 'malformed', 'timeout'];
export type SysExAssemblerState = typeof ASSEMBLER_STATES[number];
export class SysExAssembler {
  constructor(opts?: {
    timeoutMs?: number;
    maxMessageLength?: number;
    onComplete?: (bytes: number[], assembler: SysExAssembler) => void;
    onMalformed?: (reason: string, assembler: SysExAssembler) => void;
    onTimeout?: (assembler: SysExAssembler) => void;
    now?: () => number;
    setTimer?: (fn: () => void, ms: number) => unknown;
    clearTimer?: (handle: unknown) => void;
  });
  getState(): SysExAssemblerState;
  onStateChange(cb: (evt: { from: SysExAssemblerState; to: SysExAssemblerState; reason: string | null; ts: number }) => void): () => void;
  feed(data: number | number[] | Uint8Array): SysExAssemblerState;
  reset(): void;
}
export function createSysExAssembler(opts?: ConstructorParameters<typeof SysExAssembler>[0]): SysExAssembler;

export function createReconnectBackoff(options?: {
  baseDelayMs?: number;
  maxDelayMs?: number;
  pollIntervalMs?: number;
  isConnected?: () => boolean;
  attemptReconnect?: (attempt: number) => boolean | Promise<boolean>;
  now?: () => number;
  setIntervalFn?: (fn: () => void, ms: number) => unknown;
  clearIntervalFn?: (handle: unknown) => void;
  onAttempt?: (info: { attempt: number; nextDelayMs: number }) => void;
  onError?: (err: unknown, attempt: number) => void;
}): {
  start(): void;
  stop(): void;
  reset(): void;
  tick(): Promise<boolean>;
  getAttempts(): number;
  getNextDelayMs(): number;
  isRunning(): boolean;
};

export const SYNC_CONNECTION_STATES: readonly ['disconnected', 'connecting', 'connected', 'syncing', 'degraded', 'error'];
export type HardwareSyncConnectionState = typeof SYNC_CONNECTION_STATES[number];
export function createHardwareSyncStore(options?: {
  echoTtlMs?: number;
  now?: () => number;
  valueEpsilon?: number;
}): {
  getConnectionState(): HardwareSyncConnectionState;
  getLastDetail(): string;
  setConnectionState(next: HardwareSyncConnectionState, detail?: string): HardwareSyncConnectionState;
  markLocalWrite(paramId: string, value: number): void;
  shouldSuppressEcho(paramId: string, incomingValue: number): boolean;
  clearEchoCache(): void;
  onStateChange(cb: (evt: { state: HardwareSyncConnectionState; prev: HardwareSyncConnectionState; detail: string; ts: number }) => void): () => void;
};
