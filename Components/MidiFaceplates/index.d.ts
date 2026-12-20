/**
 * ABDShared -- Components/MidiFaceplates/index.d.ts
 * TypeScript declarations for MidiFaceplates module.
 */

import type { MidiFaceplateBridge, MidiFaceplateDescriptor } from '../../Contracts/midiFaceplateBridge';

export interface MidiFaceplateModalOptions {
  partIndex?: number;
  partCount?: number;
  mode?: 'legacy' | 'fx_rack';
  algoId?: string;
  locale?: 'en' | 'es';
  bridge?: MidiFaceplateBridge;
  getSampleRate?: () => number;
}

export declare class MidiFaceplateModal {
  constructor(options?: MidiFaceplateModalOptions);
  isOpen(): boolean;
  open(partIdx?: number, algoId?: string, bridge?: MidiFaceplateBridge): void;
  toggle(partIdx?: number, algoId?: string, bridge?: MidiFaceplateBridge): void;
  sync(): void;
  close(): void;
  destroy(): void;
}

export declare function createMidiFaceplateModal(options?: MidiFaceplateModalOptions): MidiFaceplateModal;

export interface StandaloneMidiFxChainOptions {
  partCount?: number;
  bpm?: number;
  emitNoteOn?: (partIdx: number, note: number, velocity01: number) => void;
  emitNoteOff?: (partIdx: number, note: number) => void;
  isNativeChasePart?: (partIdx: number) => boolean;
  onForwardChaseParam?: (partIdx: number, key: string, value: unknown) => void;
  getForwardedChaseParam?: (partIdx: number, key: string) => number | undefined;
  onParamChange?: (partIdx: number, key: string, value: unknown) => void;
}

export interface StandaloneMidiFxChain {
  noteOn(partIdx: number, midiNote: number, velocity01?: number): void;
  noteOff(partIdx: number, midiNote: number): void;
  getParam(partIdx: number, key: string): unknown;
  setParam(partIdx: number, key: string, value: unknown): void;
  getState(partIdx: number): Record<string, unknown>;
  createModalBridge(initialPart?: number): MidiFaceplateBridge;
  setBpm(bpm: number): void;
  destroy(): void;
}

export declare function createStandaloneMidiFxChain(options?: StandaloneMidiFxChainOptions): StandaloneMidiFxChain;

export declare const MIDI_DESCRIPTORS: Record<string, MidiFaceplateDescriptor>;
export declare const MIDI_FX_CHAIN_IDS: string[];
export declare function getMidiDescriptor(algoId: string): MidiFaceplateDescriptor;
export declare function getAllMidiDescriptors(): MidiFaceplateDescriptor[];
export declare function getChainMidiDescriptors(): MidiFaceplateDescriptor[];
export declare function mountMidiFaceplate(mountContainer: HTMLElement, bridge: MidiFaceplateBridge, options?: any): any;
export declare function registerMidiFaceplate(algoId: string, factory: any, descriptor?: MidiFaceplateDescriptor): void;
