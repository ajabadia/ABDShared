export type SuiteArchetype =
  | 'dedicated_synth'
  | 'workstation_host'
  | 'modular_lab'
  | 'suite_tool';

export interface SuiteProductEntry {
  readonly productId: string;
  readonly repo: string;
  readonly archetype: SuiteArchetype;
  readonly bundleId: string | null;
  readonly vst3Tuid: string | null;
  readonly auSubtype: string | null;
  readonly shortBadge: string;
  readonly devPort: number;
  readonly engineTypeId: string | null;
  readonly contractId: string | null;
  readonly parameterSpecId: string | null;
}

export declare const SUITE_PRODUCTS: readonly SuiteProductEntry[];
export declare function listSuiteProducts(archetype?: SuiteArchetype): readonly SuiteProductEntry[];
export declare function getSuiteProduct(idOrRepo: string): SuiteProductEntry | null;
export declare function allocateNextDevPort(startPort?: number): number;
