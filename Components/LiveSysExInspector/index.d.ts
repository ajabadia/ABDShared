export interface SysExHeaderInfo {
  valid: boolean;
  manufacturer: string | null;
  deviceId: string | null;
  model: string | null;
  size: number;
  hasEox: boolean;
}

export interface LiveSysExInspectorOptions {
  container?: HTMLElement | null;
  title?: string;
  subtitle?: string;
  floating?: boolean;
  bytesPerRow?: number;
  initialBuffer?: Uint8Array | number[];
  onExport?: (blob: Blob, filename: string) => void;
  onClose?: () => void;
  onByteEdited?: (payload: { index: number; previous: number; value: number; buffer: Uint8Array }) => void;
}

export declare class LiveSysExInspector {
  constructor(options?: LiveSysExInspectorOptions);
  show(): this;
  hide(): this;
  toggle(): this;
  isOpen(): boolean;
  setBuffer(buffer: Uint8Array | number[]): this;
  getBuffer(): Uint8Array;
  setByte(index: number, value: number): this;
  onByteEdited(cb: (payload: { index: number; previous: number; value: number; buffer: Uint8Array }) => void): () => void;
  mount(target: HTMLElement): this;
  render(): this;
  updateBuffer(buffer: Uint8Array | number[]): this;
  copyHex(): void;
  copyArray(): void;
  exportSyx(filename?: string): void;
  destroy(): void;
}

export declare function createLiveSysExInspector(options?: LiveSysExInspectorOptions): LiveSysExInspector;
export declare function decodeSysExHeader(buffer: ArrayLike<number>): SysExHeaderInfo;
export declare function toHexByte(byte: number): string;
export declare function validateSysExByte(byte: number): boolean;
export declare const SYSEX_MAX_DATA_BYTE: number;
