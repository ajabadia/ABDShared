export interface MidiDeviceDto {
  portIndex: number;
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export class WebMidiService {
  constructor(opts?: { sysex?: boolean; requestAccess?: (cfg: { sysex: boolean }) => Promise<unknown> });
  readonly isSupported: boolean;
  readonly initialized: boolean;
  init(): Promise<boolean>;
  getInputs(): MidiDeviceDto[];
  getOutputs(): MidiDeviceDto[];
  onDeviceChange(cb: () => void): () => void;
  onMidiInput(cb: (portIdx: number, bytes: Uint8Array) => void): () => void;
  sendRaw(portIdx: number, bytes: Uint8Array | number[]): boolean;
  sendNoteOn(portIdx: number, ch1to16: number, note: number, velocity01?: number): boolean;
  sendNoteOff(portIdx: number, ch1to16: number, note: number): boolean;
  sendCC(portIdx: number, ch1to16: number, cc: number, value0to127: number): boolean;
  dispose(): void;
}
export function createWebMidiService(opts?: ConstructorParameters<typeof WebMidiService>[0]): WebMidiService;

export const IDENTITY_INQUIRY_HEX: 'F0 7E 7F 06 01 F7';

export interface WebHardwareDiscoveryResult {
  hardwareId: string;
  displayName: string;
  portName: string;
  inPortIndex: number;
  outPortIndex: number;
  deviceId: number;
  midiChannel: number;
  confidence: number;
  isSysExVerified: boolean;
  bytesHex: string;
}

export class WebMidiDiscovery {
  constructor(opts?: {
    preferredIds?: string[];
    onResult?: (res: WebHardwareDiscoveryResult) => void;
    onTrace?: (direction: 'in' | 'out', portIdx: number, bytesHex: string) => void;
    requestAccess?: (cfg: { sysex: boolean }) => Promise<unknown>;
  });
  getResults(): WebHardwareDiscoveryResult[];
  ensureAccess(): Promise<boolean>;
  scan(timeoutMs?: number): Promise<WebHardwareDiscoveryResult[]>;
  sendRaw(portIndex: number, bytes: number[] | Uint8Array): boolean;
  sendIdentityRequest(portIndex?: number): boolean;
  dispose(): void;
}
export function createWebMidiDiscovery(opts?: ConstructorParameters<typeof WebMidiDiscovery>[0]): WebMidiDiscovery;
