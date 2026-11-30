export interface RolandS7xxParamSpec {
  id: string;
  key: string;
  section: string;
  label: string;
  labelEs: string;
  min: number;
  max: number;
  defaultValue: number;
  bipolar?: boolean;
  intStep?: boolean;
  unit?: string;
  choices?: readonly string[];
  isSwitch?: boolean;
}

export declare const ROLAND_S7XX_PARAM_SPECS: readonly RolandS7xxParamSpec[];
export declare const ROLAND_S7XX_PARAM_LOOKUP: Readonly<Record<string, RolandS7xxParamSpec>>;
export declare const ROLAND_S7XX_FACTORY_PRESETS: readonly Array<Record<string, any>>;
export declare function rolandS7xxWireToNorm(spec: RolandS7xxParamSpec, raw: number): number;
export declare function rolandS7xxNormToWire(spec: RolandS7xxParamSpec, norm: number): number;
export declare function createRolandS7xxEnginePanel(container: any, bridge: any, options?: any): any;
