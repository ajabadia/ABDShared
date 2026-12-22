import type {
  EngineBrowserItem,
  EngineBrowserSource,
  EnginePanelBridge,
  EnginePanelFactory,
  EnginePanelInstance,
  EnginePanelOptions,
  EnginePatchMeta,
} from '../../Contracts/enginePanelBridge';

export interface EngineMetadata {
  typeId: string;
  displayName: string;
  shortBadge: string;
  category: string;
  accentToken: string;
  iconSvg: string;
  defaultImage?: string;
  description?: string;
  defaultThemeFamily?: string;
}

export interface EngineDrawerCapabilities {
  cutoffOffset: boolean;
  resonanceOffset: boolean;
  envAttackOffset: boolean;
  envDecayOffset: boolean;
  envReleaseOffset: boolean;
  vibratoOffset: boolean;
  pitchCoarse: boolean;
  pitchFine: boolean;
  portaMode: boolean;
  eq: boolean;
  drive: boolean;
  sends: boolean;
  insertFx: boolean;
  pan: boolean;
  level: boolean;
}

export declare const ENGINE_DRAWER_CAPABILITIES: Readonly<Record<string, EngineDrawerCapabilities>>;
export declare function getEngineDrawerCapabilities(engineTypeId: string, isExternalRoute?: boolean): EngineDrawerCapabilities;

export interface EngineCategoryMeta {
  id: string;
  label: string;
  shortLabel: string;
  accentToken: string;
}

export declare const ENGINE_CATEGORIES: readonly EngineCategoryMeta[];
export declare const DEFAULT_ENGINE_METADATA: Readonly<Record<string, EngineMetadata>>;
export declare function registerEngineMetadata(typeId: string, meta: Partial<EngineMetadata>): void;
export declare function getEngineMetadata(typeId: string): EngineMetadata;
export declare function resolveEngineThemeId(typeId: string, polarity?: 'light' | 'dark'): string;
export declare function renderEngineCoverHtml(typeId: string, coverUrl?: string, title?: string, size?: number): string;

export declare function registerEnginePanel(engineTypeId: string, factory: EnginePanelFactory): void;
export declare function registerEngineDefinition(def: {
  typeId: string;
  createPanel?: EnginePanelFactory;
  metadata?: Partial<EngineMetadata>;
  factoryPresets?: readonly string[];
  isAlgorithmic?: boolean;
}): void;
export declare function getEngineFactoryPresets(typeId: string): string[];
export declare function isRegisteredAlgorithmicEngine(typeId: string): boolean;
export declare function getEnginePanelFactory(engineTypeId: string): EnginePanelFactory | null;
export declare function listRegisteredEnginePanels(): string[];
export declare function mountEnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): EnginePanelInstance;

export declare class EnginePanelHost {
  constructor(container: HTMLElement | string, options?: EnginePanelOptions);
  mount(bridge: EnginePanelBridge, overrideOptions?: EnginePanelOptions): EnginePanelInstance | null;
  sync(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  refreshBrowser(): void;
  getActivePanel(): EnginePanelInstance | null;
  clear(): void;
  destroy(): void;
}

export declare class GenericEnginePanel implements EnginePanelInstance {
  readonly engineTypeId: string;
  readonly el: HTMLElement;
  constructor(container: HTMLElement | string, bridge: EnginePanelBridge, options?: EnginePanelOptions);
  syncFromBridge(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  destroy(): void;
}

export declare function createGenericEnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): GenericEnginePanel;

export declare class StructuredRomplerPanel implements EnginePanelInstance {
  readonly engineTypeId: string;
  readonly el: HTMLElement;
  constructor(container: HTMLElement | string, bridge: EnginePanelBridge, options?: EnginePanelOptions);
  syncFromBridge(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  destroy(): void;
}

export declare function createStructuredRomplerPanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): StructuredRomplerPanel;

export declare function createJv880EnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): StructuredRomplerPanel;

export declare const JV880_FACTORY_NAMES: readonly string[];
export declare const JV880_WAVE_NAMES: readonly string[];
export declare function parseJv880SyxBuffer(raw: Uint8Array | ArrayBuffer, expMeta?: Record<string, any> | null): any[];
export declare function encodeJv880PatchToDt1Syx(raw498OrHex?: Uint8Array | string | null, nameOverride?: string): Uint8Array;
export declare function createJv880BrowserBridge(baseBridge: EnginePanelBridge): EnginePanelBridge;

export declare class Mcs48EnginePanel implements EnginePanelInstance {
  readonly engineTypeId: string;
  readonly el: HTMLElement;
  constructor(container: HTMLElement | string, bridge: EnginePanelBridge, options?: EnginePanelOptions);
  syncFromBridge(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  destroy(): void;
}

export declare function createMcs48EnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): Mcs48EnginePanel;

export declare class La50EnginePanel {
  constructor(container: HTMLElement, bridge: EnginePanelBridge, options?: EnginePanelOptions);
  syncFromBridge(): void;
  setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void;
  setLocale(locale: 'en' | 'es'): void;
  refreshBrowser(): void;
  destroy(): void;
}

export declare function createLa50EnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): La50EnginePanel;

export declare class EngineHeaderBar {
  constructor(container: HTMLElement, bridge: EnginePanelBridge, options?: Record<string, any>);
  setLocale(locale: 'en' | 'es'): void;
  sync(meta?: Record<string, any>): void;
  destroy(): void;
}

export declare class EnginePresetBrowser {
  constructor(container: HTMLElement, bridge: EnginePanelBridge, options?: Record<string, any>);
  setLocale(locale: 'en' | 'es'): void;
  refresh(): Promise<void>;
  stepPreset(delta: number): Promise<void>;
}

export declare class RomplerWavePicker {
  constructor(container: HTMLElement, bridge: EnginePanelBridge, options?: Record<string, any>);
  setTarget(targetKind: 'partial_wave' | 'drum_wave', targetIndex: number): void;
  setMeta(meta?: Record<string, any>): void;
  destroy(): void;
}

export declare const userPresetsStore: {
  loadUserPresets(engineTypeId: string): any[];
  saveUserPreset(engineTypeId: string, preset: Record<string, any>): any;
  duplicateUserPreset(engineTypeId: string, presetId: string): any;
  exportUserPresetJson(engineTypeId: string, presetOrId: string | Record<string, any>): string | null;
  importUserPresetJson(defaultEngineTypeId: string, jsonOrObj: string | Record<string, any>): any;
  deleteUserPreset(engineTypeId: string, presetId: string): void;
  getFavoritesSet(engineTypeId: string): Set<string>;
  isFavorite(engineTypeId: string, itemId: string): boolean;
  toggleFavorite(engineTypeId: string, itemId: string): boolean;
};

export declare function restorePresetWaves(
  bridge: EnginePanelBridge,
  patchMeta: EnginePatchMeta,
  fallbackBankId?: string
): Promise<{ restored: number; remapped: any[]; unresolved: any[] }>;

export declare function normalizeHartmannCategory(name: string, isDrumMode?: boolean, explicitId?: number): number;
export declare function getHartmannCategoryInfo(catId: number, locale?: 'en' | 'es', flavor?: string): { id: number; catClass: string; label: string };
export declare function listHartmannCategories(locale?: 'en' | 'es', flavor?: string): any[];
export declare function buildDefaultRomplerFlatState(overrides?: Record<string, any>): Record<string, number>;
export declare function flattenRomplerStateJson(stateJson: string, engineTypeId?: string): Record<string, number>;
export declare function extractRomplerPatchMeta(stateJson: string): EnginePatchMeta;
export declare function resolveTrDigitalP4Cover(name?: string, presetIndex?: number): string;

export declare const MIKROVIUS_BLOCK_ROWS: readonly any[];
export declare function bytesToHex(u8: Uint8Array): string;
export declare function hexToBytes242(hex: string): Uint8Array | null;
export declare function decodeDeepMindRaw242(raw: Uint8Array): Record<string, any>;
export declare function decodeDeepMindFxRaw242(raw: Uint8Array): Record<string, any>;
export declare function decodeDeepMindFxFromState(state: unknown): Record<string, any>;
export declare function encodeDeepMindSingleSyx(
  name: string,
  params?: Record<string, number>,
  devId?: number,
  bank?: number,
  prog?: number
): Uint8Array<ArrayBuffer>;
export declare function createAbyssMindBrowserBridge(
  bridge: Partial<Omit<EnginePanelBridge, 'getDescriptor'>> & { getDescriptor?: () => Record<string, any> } & Record<string, any>
): EnginePanelBridge & {
  listBrowserSources(): Promise<EngineBrowserSource[]>;
  listBrowserItems(sourceId: string): Promise<EngineBrowserItem[]>;
};
export declare function registerImportedAbyssMindBank(name: string, buffer: ArrayBufferLike, meta?: Record<string, any>): any;
export declare function clearImportedAbyssMindBanks(): void;
export declare function registerImportedD50Bank(
  name: string,
  buffer: ArrayBufferLike,
  bankIndex?: number,
  engineKind?: string
): any;
export declare function registerImportedJv880Bank(name: string, buffer: ArrayBufferLike, meta?: Record<string, any>): any;
export declare function encodeMikroViusSingleSyx(
  name: string,
  params?: Record<string, number>,
  devId?: number,
  bank?: number,
  prog?: number
): Uint8Array<ArrayBuffer>;
export declare function createMikroViusBrowserBridge(
  bridge: Partial<Omit<EnginePanelBridge, 'getDescriptor'>> & { getDescriptor?: () => Record<string, any> } & Record<string, any>
): EnginePanelBridge & {
  listBrowserSources(): Promise<EngineBrowserSource[]>;
  listBrowserItems(sourceId: string): Promise<EngineBrowserItem[]>;
};
export declare function registerImportedMikroViusBank(name: string, buffer: ArrayBufferLike, meta?: Record<string, any>): any;
export declare function clearImportedMikroViusBanks(): void;
export * from './Emax/emaxTypes';
export * from './Eos/eosTypes';
export declare const EMULATOR1_FACTORY_PRESETS: readonly Record<string, any>[];
export declare const EMULATOR1_PARAM_SPECS: readonly any[];
export declare const EMULATOR1_TELEMETRY_KEYS: readonly string[];
export declare function createEmulator1EnginePanel(container: HTMLElement, bridge: EnginePanelBridge, options?: EnginePanelOptions): EnginePanelInstance;
export * from './Tb303/tb303Types';
export * from './RolandS7xx/rolandS7xxTypes';
export * from '../CoverPopup/coverPopup';
export declare const PRO008_MANIFEST: Record<string, any>;
export declare const PRO008_BLOCK_ROWS: readonly any[];
export declare const PRO008_PARAM_SPECS: readonly any[];
export declare const PRO008_PARAM_LOOKUP: Map<string, any>;
export declare const PRO008_FACTORY_PRESETS: readonly string[];
export declare const PRO008_UNIFIED_BINDINGS: Record<string, any>;
export declare const PRO008_DRAWER_CAPABILITIES: EngineDrawerCapabilities;
export declare function buildPro008Blocks(): any[];
export declare function parsePro008Syx(bytes: Uint8Array | ArrayBuffer): any[];
export declare function buildPro008Syx(params?: Record<string, number>, name?: string, slot?: number): Uint8Array<ArrayBuffer>;
export declare function createPro008EnginePanel(container: HTMLElement, bridge: EnginePanelBridge, options?: EnginePanelOptions): EnginePanelInstance;
export declare function createPro008BrowserBridge(bridge: Partial<EnginePanelBridge> & Record<string, any>): EnginePanelBridge;
export declare function createPro008BankManagerHostBridge(bridge: Partial<EnginePanelBridge> & Record<string, any>): Record<string, any>;
export declare function registerImportedPro008Bank(fileName: string, buffer: ArrayBufferLike, coverUrl?: string): any;
export declare function listImportedPro008Banks(coverUrl?: string): any[];
export declare function clearImportedPro008Banks(): void;

