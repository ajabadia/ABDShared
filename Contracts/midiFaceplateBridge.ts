/**
 * ABDShared -- Contracts/midiFaceplateBridge.ts
 * Universal bridge contract between host engine/UI and floating modular MidiFaceplates.
 * Strict line limit: < 200 lines.
 */

export type MidiFxAlgorithmId =
  | 'arp'
  | 'pads'
  | 'chords'
  | 'groove'
  | 'chase'
  | 'strummer'
  | 'humanizer'
  | 'velocity'
  | 'scale_harm'
  | 'note_repeat';

export interface MidiFaceplateDescriptor {
  id: MidiFxAlgorithmId;
  name: string;
  badge: string;
  category: 'performance' | 'arpeggio' | 'harmony' | 'groove' | 'echo' | 'fx_chain';
  switchKey?: string;
  baseColor: string;
  accentColor: string;
  description: string;
  presets?: string[];
  canPrintToSeq?: boolean;
}

export interface MidiFaceplateParamDef {
  key: string;
  label: string;
  defaultValue: any;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface MidiFaceplateBridge {
  getPartIndex?(): number;
  setPartIndex?(idx: number): void;
  getDescriptor?(): MidiFaceplateDescriptor;
  isBypassed?(): boolean;
  setBypass?(bypassed: boolean): void;
  getParam?(key: string): any;
  setParam?(key: string, value: any): void;
  getPresets?(): Array<{ id: number; name: string }>;
  getPresetIndex?(): number;
  loadPreset?(index: number): void;
  noteOn?(note: number, velocity?: number): void;
  noteOff?(note: number): void;
  triggerChord?(notes: number[], velocity?: number, strumMs?: number): void;
  printToSequence?(partIdx: number, data: any): void;
  subscribe?(callback: (key: string, value: any) => void): () => void;
  dispose?(): void;
}

export interface MidiFaceplateInstance {
  mount(container: HTMLElement): void;
  syncFromBridge?(): void;
  destroy(): void;
}
