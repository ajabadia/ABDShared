export interface MicroTuningPreset {
  id: string;
  label: string;
  cents: number[];
}

export interface MicroTuningModalOptions {
  locale?: 'en' | 'es';
  initialCents?: number[];
  cents?: number[];
  onChange?: (cents: number[]) => void;
  onClose?: () => void;
  onOpen?: () => void;
}

export declare const NOTE_NAMES: string[];
export declare const MICRO_TUNING_PRESETS: MicroTuningPreset[];
export declare function normalizeCents12(input: any): number[];
export declare function matchTuningPreset(cents: number[], tolerance?: number): string | null;
export declare function getTuningPreset(id: string): MicroTuningPreset;
export declare function formatCents(value: number): string;

export declare class MicroTuningModal {
  el: HTMLElement;
  state: { cents: number[]; presetId: string };
  constructor(options?: MicroTuningModalOptions);
  render(): void;
  applyPreset(id: string, emit?: boolean): void;
  setTuning(cents: number[]): void;
  getCents(): number[];
  setLocale(locale: 'en' | 'es'): void;
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  destroy(): void;
}
