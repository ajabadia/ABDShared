export interface FxRackChassisPanelOptions {
  container?: HTMLElement | null;
  orientation?: 'vertical' | 'horizontal';
  slotCount?: number;
  collapsible?: boolean;
  initialCollapsed?: boolean;
  collapsedLabel?: string;
  locale?: 'es' | 'en';
  inputMode?: 'single' | 'multibus';
  slots?: any[];
  fxState?: any;
  bridge?: any;
  getSlots?: () => any[];
  onOpenTopology?: () => void;
  onOpenFaceplate?: (bayIdx: number) => void;
  onPickEffect?: (bayIdx: number, chosen: any) => void;
  onRemoveEffect?: (bayIdx: number) => void;
  onToggleBypass?: (bayIdx: number, bypass: boolean) => void;
  onChangeSendTarget?: (bayIdx: number, target: number) => void;
  onChangeSlotMix?: (bayIdx: number, mix: number) => void;
  onCollapseChange?: (collapsed: boolean) => void;
}

export declare class FxRackChassisPanel {
  constructor(elOrOptions: HTMLElement | FxRackChassisPanelOptions, maybeOptions?: FxRackChassisPanelOptions);
  syncFromHost(): this;
  setSlots(slots: any[]): this;
  getSlots(): any[];
  isCollapsed(): boolean;
  setCollapsed(value: boolean, notify?: boolean): boolean;
  toggle(): boolean;
  setLocale(locale: 'es' | 'en'): this;
  openPicker(bayIdx: number, anchorEl?: Element | null): any;
  openFaceplate(bayIdx: number): void;
  destroy(): void;
}

export default FxRackChassisPanel;
