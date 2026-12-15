export interface Mc303Bridge {
  getDescriptor?: () => { typeId: string; name: string; supportsDrumMode?: boolean };
  getPresetName?: () => string;
  getState?: () => Record<string, any>;
  getParam?: (key: string) => number | undefined;
  setParam?: (key: string, value: number) => void;
  beginGesture?: (key: string) => void;
  endGesture?: (key: string) => void;
  auditionNote?: (note: number, velocity?: number, durationMs?: number) => void;
  loadFactoryPreset?: (index: number) => boolean;
  getFactoryPresets?: () => Array<{ index: number; name: string; categoryId?: number; isDrum?: boolean }>;
  subscribe?: (fn: (ev: any) => void) => () => void;
}

export interface Mc303PanelOptions {
  unitId?: string;
  locale?: 'en' | 'es';
  skin?: string;
  brand?: string;
  initialTab?: 'tone' | 'drum' | 'overview';
  showHeaderBar?: boolean;
  externalTelemetry?: boolean;
  displayBus?: any;
  onOpenDrawer?: (blockSpec: any, api: any, activeInst: any) => void;
  onBrowserChange?: () => void;
  onPlayableNotesChange?: (notes: number[] | null) => void;
}

export interface Mc303DrumPadState {
  pitch: number;
  level: number;
  pan: number;
  reverb: number;
  chorus: number;
  muteGroup: number;
  wave: number;
  trigger: number;
  cutoff: number;
  resonance: number;
  attack: number;
  decay: number;
}

export interface Mc303BlockRow {
  row: string;
  tab: 'tone' | 'drum' | 'overview';
  sections: any[];
}

export interface Mc303Manifest {
  engineTypeId: 'mc303_synth';
  displayName: string;
  defaultPresetName: string;
  defaultCategoryId: number;
  factoryPresets: readonly { index: number; name: string; categoryId: number; isDrum: boolean }[];
}

export declare class Mc303EnginePanel {
  el: HTMLElement;
  constructor(container: HTMLElement, bridge: Mc303Bridge, options?: Mc303PanelOptions);
  syncFromBridge(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  refreshBrowser(): void;
  destroy(): void;
}

export declare function createMc303EnginePanel(
  container: HTMLElement,
  bridge: Mc303Bridge,
  options?: Mc303PanelOptions
): Mc303EnginePanel;
