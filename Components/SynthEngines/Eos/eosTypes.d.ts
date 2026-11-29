import type {
  EnginePanelBridge,
  EnginePanelInstance,
  EnginePanelOptions,
} from '../../../Contracts/enginePanelBridge';

export interface EosParamSpec {
  id: string;
  key: string;
  section: 'osc' | 'filter' | 'env' | 'mod';
  label: string;
  labelEs: string;
  min: number;
  max: number;
  defaultValue: number;
  bipolar?: boolean;
  intStep?: boolean;
  log?: boolean;
}

export declare const EOS_PARAM_SPECS: readonly EosParamSpec[];
export declare const EOS_FACTORY_PRESETS: readonly (Record<string, number | string> & { presetName: string })[];
export declare const EOS_TELEMETRY_KEYS: readonly { key: string; label: string; labelEs: string }[];

export declare function createEosEnginePanel(
  container: HTMLElement,
  bridge: EnginePanelBridge,
  options?: EnginePanelOptions
): EnginePanelInstance;
