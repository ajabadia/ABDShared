/**
 * ABDShared — Components/index.d.ts
 * Type definitions for Universal Components & Floating Modals.
 */

export * from './sharedControls';
export * from './uiUtilities';
export * from './multiBusFxRackModal';
export * from './MultiBusFxRack/FxRackChassisPanel';
export * from './globalLfoModal';
export * from './Pads/MpcPadModal';
export * from './Arpeggiator/GrooveArpeggiatorModal';
export * from './Arpeggiator/grooveArpeggiatorContract';
export * from './GrooveShuffle/grooveShuffleModal';
export * from './GrooveShuffle/grooveShuffleContract';
export * from './FxFaceplates/index';
export * from './UnitKit/index';
export * from './MidiFaceplates/index';
export * from './CoverPopup/coverPopup';
export * from './PerformanceDeck/performanceDeck';
export * from './ChordMemory/index';

export interface PianoRollModalOptions {
  partIndex?: number;
  bridge?: any;
  onPatternChange?: (pat: any) => void;
  onMotionPlayback?: (target: string, val: number) => void;
  onNotePreview?: (m: number, v: number) => void;
  onClose?: () => void;
  onNotice?: (msg: string) => void;
  locale?: 'en' | 'es';
  bars?: number;
  ppq?: number;
  mode?: 'chromatic' | 'drum';
  swing?: number;
  initialNotes?: any[];
  playableRange?: { min: number; max: number } | null;
  drumMap?: Record<number, string> | any[];
  automationTargets?: any[];
  recordMode?: 'overdub' | 'replace';
  onOpenGroove?: (partIdx?: number) => void;
  onExportMidi?: (seq: any) => void;
}

export declare class PianoRollModal {
  constructor(options?: PianoRollModalOptions);
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  isRecording(): boolean;
  setRecording(recording: boolean): void;
  setRecordMode(mode: 'overdub' | 'replace'): void;
  recordNoteOn(midiNote: number, velocity?: number, quantizeGrid?: string | null): void;
  recordNoteOff(midiNote: number): void;
  setPlaying(playing: boolean, bpm?: number): void;
  setPlayhead(tick: number): void;
  setLocale(locale: 'en' | 'es'): void;
  setPartIndex(partIdx: number): void;
  getSequence(): any;
  setNotes(notes: any[]): void;
  setBars(bars: number): void;
  setMode(mode: 'chromatic' | 'drum'): void;
  setDrumMap(map: Record<number, string>): void;
  setPlayableRange(range: { min: number; max: number } | null): void;
  setAutomationTargets(targets: any[]): void;
  loadSequence(seq: any): void;
  destroy(): void;
}

export * from './WebFrame/index.d.ts';

export interface ThemeFamilySpec {
  readonly family: string;
  readonly label: string;
  readonly darkId: string;
  readonly lightId: string;
  readonly legacyDarkAlias?: string;
  readonly legacyLightAlias?: string;
}
export declare const THEME_FAMILIES: readonly ThemeFamilySpec[];
export declare function getThemeFamily(id: string): ThemeFamilySpec | null;
export declare function listThemeIds(): string[];
export declare function parseMidiFileToTracks(bytes: Uint8Array): { bpm: number; tracks: Array<{ id: string; label: string; trackIndex: number; channel: number; bars: number; notes: any[] }> };
export declare function encodeNotesToMidiBytes(notes: any[], name?: string, bpm?: number, ppq?: number): Uint8Array;
export declare function openMidiTrackPicker(hostEl: HTMLElement | null, parsed: any, locale: string | undefined, onChoose: (track: any) => void): void;
