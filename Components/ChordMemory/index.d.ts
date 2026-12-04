export interface ChordTypeSpec {
  id: number;
  label: string;
  short: string;
  intervals: number[];
}

export interface PolyKeyEntry {
  root: number;
  type: number;
}

export interface ChordModalState {
  mode: 'chord' | 'poly';
  chordEnabled: boolean;
  chordRoot: number;
  chordType: number;
  polyEnabled: boolean;
  selectedPolyKey: number;
  polyMap: PolyKeyEntry[];
}

export interface ChordModalOptions {
  container?: HTMLElement | null;
  locale?: 'en' | 'es';
  initialState?: Partial<ChordModalState>;
  onClose?: () => void;
  onLoadFromHw?: () => void;
  onSendToHw?: (state: ChordModalState) => void;
  onParamChange?: (key: string, value: any) => void;
  onPolyChange?: (keyIdx: number, entry: PolyKeyEntry) => void;
}

export declare const CHORD_ROOT_KEYS: string[];
export declare const CHORD_TYPES: ChordTypeSpec[];
export declare const DEFAULT_CHORD_STATE: ChordModalState;
export declare function createDefaultPolyMap(): PolyKeyEntry[];

export declare class ChordModal {
  el: HTMLElement;
  state: ChordModalState;
  constructor(options?: ChordModalOptions);
  render(): void;
  setMode(mode: 'chord' | 'poly'): void;
  syncState(patch?: Partial<ChordModalState>): void;
  open(mode?: 'chord' | 'poly'): void;
  close(): void;
  toggle(mode?: 'chord' | 'poly'): void;
  destroy(): void;
}
