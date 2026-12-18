export interface AnalogStereoVuMeterOptions {
  channels?: 1 | 2;
  labels?: string[];
  referenceDb?: number;
  tauAttack?: number;
  tauRelease?: number;
  ariaLabel?: string;
}

export declare class AnalogStereoVuMeter {
  constructor(container: HTMLElement | string, options?: AnalogStereoVuMeterOptions);
  setLevels(peakL: number, peakR?: number): void;
  reset(): void;
  destroy(): void;
}
