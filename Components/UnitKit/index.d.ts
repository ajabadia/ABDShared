/**
 * ABDShared — Components/UnitKit/index.d.ts
 * TypeScript declarations for the unified DRY UnitKit & Shells.
 * Strictly < 200 lines.
 */

export type UnitKnobSizeVariant = 'xs' | 'sm' | 'md' | 'lg';
export type UnitFaderSizeVariant = 'sm' | 'md' | 'lg';

export interface UnitKitDefaults {
  skin: string;
  showKnobValue: boolean;
  knobSizes: Record<UnitKnobSizeVariant, number>;
  faderSizes: Record<UnitFaderSizeVariant, number>;
}

export interface UnitOverrideSpec {
  skin?: string;
  showKnobValue?: boolean;
  knobSizes?: Partial<Record<UnitKnobSizeVariant, number>>;
  faderSizes?: Partial<Record<UnitFaderSizeVariant, number>>;
  components?: Partial<Record<'knob' | 'toggle' | 'select' | 'segmented' | 'slider' | 'numberbox' | 'hwSwitch' | 'ledButton', any>>;
}

export interface KitParamSpec {
  key?: string;
  id?: string;
  label?: string;
  labelEs?: string;
  labelKey?: string;
  name?: string;
  nameEs?: string;
  kind?: 'knob' | 'toggle' | 'switch' | 'select' | 'segmented' | 'slider' | 'fader' | 'numberbox' | 'hw-switch' | 'led-button' | 'wave' | 'range';
  orientation?: 'vertical' | 'horizontal';
  color?: string;
  momentary?: boolean;
  min?: number;
  max?: number;
  defaultValue?: number;
  default?: number;
  step?: number;
  intStep?: boolean;
  log?: boolean;
  bipolar?: boolean;
  signed?: boolean;
  disabled?: boolean;
  isSwitch?: boolean;
  segmented?: boolean;
  size?: UnitKnobSizeVariant | number;
  big?: boolean;
  showValue?: boolean;
  unit?: string;
  decimals?: number;
  paramIndex?: number;
  choices?: Array<string | { label: string; labelEs?: string; value?: number; glyph?: string; svg?: string; disabled?: boolean }>;
  options?: Array<string | { label: string; labelEs?: string; value?: number; glyph?: string; svg?: string; disabled?: boolean }>;
  format?: (raw: number, locale?: string) => string;
  toNorm?: (raw: number) => number;
  toRaw?: (norm: number) => number;
  wireToEngine?: (wire: number) => number;
  engineToWire?: (engine: number) => number;
}

export interface KitSectionSpec {
  id: string;
  title: string;
  titleEs?: string;
  params: KitParamSpec[];
}

export declare function getUnitKitDefaults(): UnitKitDefaults;
export declare function configureUnitKitDefaults(partial?: Partial<UnitKitDefaults>): UnitKitDefaults;
export declare function registerUnitOverride(unitId: string, overrideSpec: UnitOverrideSpec): void;
export declare function unregisterUnitOverride(unitId: string): boolean;
export declare function getUnitOverride(unitId: string): UnitOverrideSpec | null;
export declare function clearUnitOverrides(): void;
export declare function resolveUnitContext(unitId?: string, callOptions?: Record<string, any>): {
  unitId: string;
  skin: string;
  showKnobValue: boolean;
  knobSizes: Record<UnitKnobSizeVariant, number>;
  faderSizes: Record<UnitFaderSizeVariant, number>;
  resolveKnobSize(sizeOrVariant?: UnitKnobSizeVariant | number): number;
  resolveFaderSize(sizeOrVariant?: UnitFaderSizeVariant | number): number;
  resolveComponent(kind: string): any;
};

export declare function kitRoundSym(x: number): number;
export declare function getSpecDefault(spec: KitParamSpec): number;
export declare function kitSpecToNorm(spec: KitParamSpec, raw: number): number;
export declare function kitNormToRaw(spec: KitParamSpec, norm: number): number;
export declare function formatKitValue(spec: KitParamSpec, raw: number, locale?: string): string;
export declare function resolveSpecLabel(spec: KitParamSpec, locale?: string): string;
export declare function resolveSpecKey(spec: KitParamSpec): string;
export declare function safeSetBridgeParam(bridge: any, key: string, value: number): boolean;

export declare class UnitBindingScope {
  controls: any[];
  keyMap: Map<string, any[]>;
  register(key: string, ctrl: any, setter?: (raw: number) => void, modSetter?: (delta: number) => void): any;
  sync(state?: Record<string, number>, bridge?: any): void;
  setParamVisual(key: string, rawValue: number): void;
  setModulation(key: string, normDelta: number): void;
  destroy(): void;
}
export declare function runUnitBoundary<T>(hostEl: HTMLElement | null, unitId: string, phase: string, fn?: () => T): T | null;

export declare function createKitCard(host: HTMLElement | null, options?: Record<string, any>): {
  cardEl: HTMLElement; headEl: HTMLElement | null; titleEl: HTMLElement | null;
  actionsEl: HTMLElement | null; bodyEl: HTMLElement; setTitle(text: string): void;
};
export declare function createKitSubCard(host: HTMLElement | null, options?: Record<string, any>): {
  subCardEl: HTMLElement; titleEl: HTMLElement | null; bodyEl: HTMLElement;
};
export declare function createKitSubTabs(host: HTMLElement | null, options?: Record<string, any>): {
  barEl: HTMLElement; select(nextId: string, moveFocus?: boolean): void; getActiveId(): string;
};
export declare function createKitStatusPill(host: HTMLElement | null, options?: Record<string, any>): {
  pillEl: HTMLElement; setValue(text: string | number): void; setLit(lit: boolean): void;
};
export declare function createKitLcdStrip(host: HTMLElement | null, options?: { lines?: string[] }): {
  lcdEl: HTMLElement; setLine(index: number, text: string): void;
};

export declare function mountKitKnob(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; knob: any; valEl: HTMLElement | null };
export declare function mountKitToggle(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any };
export declare function mountKitSelect(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any };
export declare function mountKitSegmented(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any };
export declare function mountKitSlider(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any; valEl: HTMLElement };
export declare function mountKitFader(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any; valEl: HTMLElement };
export declare function mountKitNumberBox(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any };
export declare function mountKitHardwareSwitch(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): { cell: HTMLElement; control: any };
export declare function mountKitSpecCell(host: HTMLElement, scope: UnitBindingScope | null, bridge: any, spec: KitParamSpec, options?: Record<string, any>): any;
export declare function mountKitManifestSections(host: HTMLElement | null, scope: UnitBindingScope | null, bridge: any, sections: KitSectionSpec[], options?: Record<string, any>): HTMLElement;

export declare class UnitEngineShell {
  el: HTMLElement; auxEl: HTMLElement | null; stripEl: HTMLElement | null; scope: UnitBindingScope;
  context: ReturnType<typeof resolveUnitContext>;
  constructor(container: HTMLElement | string, bridge: any, config?: Record<string, any>);
  getPane(idOrIndex: string | number): HTMLElement | null;
  selectTab(indexOrId: number | string, moveFocus?: boolean): void;
  syncFromBridge(): void; setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void; setLocale(locale: 'en' | 'es'): void;
  refreshBrowser(): void; destroy(): void;
}
export declare function createManifestEnginePanel(manifest: Record<string, any>): (container: HTMLElement | string, bridge: any, options?: Record<string, any>) => UnitEngineShell;

export declare class UnitFxShell {
  el: HTMLElement; scope: UnitBindingScope; context: ReturnType<typeof resolveUnitContext>;
  constructor(container: HTMLElement | string, bridge: any, spec?: Record<string, any>, options?: Record<string, any>);
  syncFromBridge(): void; setParamVisual(key: string, value: number): void;
  setModulation(key: string, normDelta: number): void; setLocale(locale: 'en' | 'es'): void; destroy(): void;
}
export declare function createKitFxFaceplate(spec: Record<string, any>): (container: HTMLElement | string, bridge: any, options?: Record<string, any>) => UnitFxShell;

export declare class StandaloneSynthShell {
  rootEl: HTMLElement; navHostEl: HTMLElement | null; stageEl: HTMLElement;
  topStripEl: HTMLElement; bodyEl: HTMLElement; keyboardEl: HTMLElement | null;
  navBar: any; drawer: any; themeId: string; polarity: 'dark' | 'light'; viewMode: 'hardware' | 'unified';
  constructor(container: HTMLElement | string, config?: Record<string, any>);
  registerCleanup(fn: () => void): () => void;
  applyTheme(polarityOrThemeId: string): string; toggleTheme(): string;
  setViewMode(mode: 'hardware' | 'unified'): { viewMode: 'hardware' | 'unified'; skin: string; themeId: string };
  openDrawer(): void; closeDrawer(): void; destroy(): void;
}
export declare function createStandaloneSynthShell(container: HTMLElement | string, config?: Record<string, any>): StandaloneSynthShell;
export declare function createBlockDrawer(options?: Record<string, any>): {
  openBlock(blockSpec?: Record<string, any>, blockApiOrOpts?: any, activeInstance?: Record<string, any> | null): void;
  sync(): void; refresh(): void; setLocale(locale: 'en' | 'es'): void;
  close(): void; isOpen(): boolean; getCurrentBlock(): Record<string, any> | null;
  getDrawer(): any; destroy(): void;
};
export declare function mountKitControlSequencer(container: HTMLElement | null, bridge: any, options?: Record<string, any>): {
  modal: any; sync(state?: Record<string, any>): void; destroy(): void;
};
export declare const CHASSIS_SURFACES: readonly string[];
export declare const CHASSIS_CHEEKS: readonly string[];
export declare const CONTROL_VARIANTS: readonly string[];
export declare function indexCddParameters(cddSpec: any): Map<string, any>;
export declare function resolveCddControlSpec(controlDef?: Record<string, any>, cddIndexOrSpec?: any): KitParamSpec;
export declare function resolveVariationCascade(opts?: Record<string, any>): { variant: string; size: string; accent: string; skin: string };
export declare function mountUnitKitV3Surface(host: HTMLElement | null, scope: UnitBindingScope | null, bridge: any, layoutSpec?: Record<string, any>, options?: Record<string, any>): any;
