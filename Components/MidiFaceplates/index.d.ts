/**
 * ABDShared -- Components/MidiFaceplates/index.d.ts
 * TypeScript declarations for MidiFaceplates module.
 */

import type { MidiFaceplateBridge, MidiFaceplateDescriptor } from '../../Contracts/midiFaceplateBridge';

export interface MidiFaceplateModalOptions {
  partIndex?: number;
  algoId?: string;
  bridge?: MidiFaceplateBridge;
  getSampleRate?: () => number;
}

export declare class MidiFaceplateModal {
  constructor(options?: MidiFaceplateModalOptions);
  isOpen(): boolean;
  open(partIdx?: number, algoId?: string, bridge?: MidiFaceplateBridge): void;
  close(): void;
  destroy(): void;
}

export declare function createMidiFaceplateModal(options?: MidiFaceplateModalOptions): MidiFaceplateModal;

export declare const MIDI_DESCRIPTORS: Record<string, MidiFaceplateDescriptor>;
export declare function getMidiDescriptor(algoId: string): MidiFaceplateDescriptor;
export declare function getAllMidiDescriptors(): MidiFaceplateDescriptor[];
export declare function mountMidiFaceplate(mountContainer: HTMLElement, bridge: MidiFaceplateBridge, options?: any): any;
export declare function registerMidiFaceplate(algoId: string, factory: any, descriptor?: MidiFaceplateDescriptor): void;
