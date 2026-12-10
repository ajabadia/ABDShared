export * from './Controls/compactTransportBar';
export * from './Controls/compactStereoVu';
export * from './Controls/stepButtonStrip';

export interface KnobOptions {
  size?: number;
  value?: number;
  label?: string;
  skin?: string;
  bipolar?: boolean;
  disabled?: boolean;
  ariaLabel?: string | null;
  paramIndex?: number | string | null;
  format?: (normalised: number) => string;
  step?: number;
  onChange?: (normalised: number) => void;
  onSettled?: (normalised: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export declare class Knob {
  disabled: boolean;
  constructor(container: HTMLElement | string, options?: KnobOptions);
  setDisabled(disabled: boolean): void;
  setValue(value: number): void;
  getValue(): number;
  setModulation(modAmount: number): void;
  clearModulation(): void;
  getModulation(): number;
  render(): void;
  destroy(): void;
}

export interface RotaryLedKnobOptions {
  size?: number;
  value?: number;
  numLeds?: number;
  bipolar?: boolean;
  step?: number;
  label?: string;
  ariaLabel?: string;
  format?: (normalised: number) => string;
  showValue?: boolean;
  onChange?: (normalised: number) => void;
  onSettled?: (normalised: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

export declare class RotaryLedKnob {
  constructor(container: HTMLElement | string, options?: RotaryLedKnobOptions);
  setValue(val: number, notify?: boolean): void;
  getValue(): number;
  updateVisuals(): void;
  destroy(): void;
}

export interface SynthNavMenuItem {
  id?: string | number;
  label?: string;
  labelEs?: string;
  i18nKey?: string;
  action?: string;
  value?: unknown;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  iconHtml?: string;
  items?: SynthNavMenuItem[];
  submenu?: SynthNavMenuItem[];
}

export interface SynthNavMenu {
  name: string;
  nameEs?: string;
  i18nKey?: string;
  displayName?: string;
  items: SynthNavMenuItem[];
}

export interface SynthNavBarAboutDialog {
  id?: string;
  appName?: string;
  subtitle?: string;
  subtitleEs?: string;
  description?: string;
  descriptionEs?: string;
  details?: string;
  detailsEs?: string;
  category?: string;
  categoryEs?: string;
  version?: string;
  buildNumber?: string | number;
  buildDate?: string;
  repo?: string;
  manifestUrl?: string;
  allowPrerelease?: boolean;
  buildInfo?: string;
  buildInfoEs?: string;
  author?: string;
  copyright?: string;
  imageSrc?: string;
  locale?: 'en' | 'es' | (string & {});
  theme?: string | null;
  mode?: 'light' | 'dark' | 'auto' | null;
  [option: string]: unknown;
}

export interface SynthNavBarOptions {
  container?: HTMLElement | string | null;
  locale?: 'en' | 'es' | (string & {});
  theme?: string | null;
  mode?: 'light' | 'dark' | 'auto' | null;
  brand?: { title?: string; subtitle?: string; logoHtml?: string };
  brandPosition?: 'left' | 'right';
  menus?: SynthNavMenu[];
  centerSlot?: HTMLElement | string | null;
  rightSlot?: HTMLElement | string | null;
  enableGlobalShortcuts?: boolean;
  responsive?: boolean;
  compactMenuBreakpoint?: number;
  overflowRightSlot?: boolean;
  activeValues?: Record<string, unknown> | ((action: string) => unknown);
  aboutDialog?: SynthNavBarAboutDialog | false;
  onAction?: (action: string, value?: unknown, event?: Event) => void;
}

export interface SynthNavBarInstance {
  setActiveValues(activeValues: Record<string, unknown> | ((action: string) => unknown)): void;
  setLocale(locale: 'en' | 'es' | (string & {})): void;
  setMenus(menus: SynthNavMenu[]): void;
  closeDropdown?(): void;
  destroy(): void;
}

export declare class SynthNavBar {
  constructor(options?: SynthNavBarOptions);
  setActiveValues(activeValues: Record<string, unknown> | ((action: string) => unknown)): void;
  setLocale(locale: 'en' | 'es' | (string & {})): void;
  setMenus(menus: SynthNavMenu[]): void;
  closeDropdown?(): void;
  destroy(): void;
}

export declare function createSynthNavBar(options: SynthNavBarOptions): SynthNavBarInstance;
export declare const DEFAULT_NAVBAR_MENUS: SynthNavMenu[];
export declare function getDefaultNavbarMenus(locale?: string): SynthNavMenu[];
export declare function isItemChecked(
  item: SynthNavMenuItem,
  activeValues?: Record<string, unknown> | ((action: string) => unknown)
): boolean;
export declare function renderMenuItemHtml(
  item: SynthNavMenuItem,
  activeValues?: Record<string, unknown> | ((action: string) => unknown),
  locale?: string
): string;
export declare const SysExIcon: string;

export interface RecordWavModalOptions {
  defaultName?: string;
  defaultBitDepth?: 16 | 32;
  defaultChannels?: 1 | 2;
  defaultMaxSeconds?: number;
  locale?: string;
  labels?: Partial<Record<
    'title' | 'subtitle' | 'filename' | 'bitDepth' | 'bit16' | 'bit32' | 'channels' | 'stereo' | 'mono' | 'maxSeconds' | 'hint' | 'cancel' | 'start' | 'close',
    string
  >> | null;
  onStart?: (options: { filename: string; bitDepth: 16 | 32; channels: 1 | 2; maxSeconds: number }) => void | Promise<void>;
}

export declare function openRecordWavModal(options?: RecordWavModalOptions): unknown;
