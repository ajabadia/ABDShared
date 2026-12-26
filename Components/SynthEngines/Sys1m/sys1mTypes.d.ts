import type { EnginePanelBridge } from '../../../Contracts/index.js';

export interface Sys1mEnginePanelOptions {
  unitId?: string;
  locale?: 'en' | 'es';
  showHeaderBar?: boolean;
  showTabBar?: boolean;
  skin?: string;
  useRawBridge?: boolean;
  brand?: Record<string, unknown>;
  browseTabLabel?: string;
  browseTabLabelEs?: string;
  onBrowserChange?: (open: boolean) => void;
  onOpenDrawer?: (spec: unknown, api: unknown, inst: unknown) => void;
}

export declare const SYS1M_MANIFEST: Readonly<{
  typeId: 'sys1m_synth';
  engineTypeId: 'sys1m_synth';
  displayName: string;
  defaultPresetName: string;
  defaultCategoryId: number;
  factoryPresets: readonly string[];
}>;

export declare const SYS1M_FACTORY_PRESETS: readonly string[];
export declare const SYS1M_PARAM_SPECS: readonly Record<string, unknown>[];
export declare const SYS1M_PARAM_LOOKUP: Map<string, Record<string, unknown>>;
export declare const SYS1M_BLOCK_ROWS: readonly Record<string, unknown>[];
export declare const SYS1M_UNIFIED_BINDINGS: Readonly<Record<string, unknown>>;
export declare const SYS1M_DRAWER_CAPABILITIES: Readonly<Record<string, boolean>>;

export declare class Sys1mEnginePanel {
  constructor(container: HTMLElement, bridge: EnginePanelBridge, options?: Sys1mEnginePanelOptions);
  setLocale(loc: 'en' | 'es'): void;
  syncFromBridge(): void;
  destroy(): void;
}

export declare function createSys1mEnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: Sys1mEnginePanelOptions
): Sys1mEnginePanel;
