/**
 * @file abd-modular.ts
 * @brief Contrato oficial ModelContract para ABDModular (native JSON / .abdbank / .abdmodbank / .abdmod).
 */

import abdModularJson from '../../../../Contracts/abd_modular.json' with { type: 'json' };
import type { ModelContract } from '../ModelContract';

const bm = abdModularJson.bankManagement;

export const abdModularContract: ModelContract = {
  modelId: 'abd-modular',
  displayName: abdModularJson.displayName,
  manufacturer: abdModularJson.brand,
  isSoftsynth: true,
  bankCapacity: bm.bankCapacity,
  banksCount: bm.banksCount,
  programsPerBank: bm.programsPerBank,
  getProgramAddress: (i: number) => String(i + 1).padStart(3, '0'),
  parseProgramAddress: (addr: string) => {
    const n = Number.parseInt(String(addr || '').trim(), 10);
    return Number.isInteger(n) && n >= 1 && n <= bm.bankCapacity ? n - 1 : null;
  },
  patchDataSize: bm.patchDataSize,
  patchNameMaxLength: bm.patchNameMaxLength,
  categories: bm.categories,
  defaultCategory: bm.defaultCategory,
  compatibleModels: bm.compatibleModels,
  sysexManufacturerId: [0x7d],
  sysexModelId: { offset: 2, values: [0x4d] },
  formatVersion: 1,
  hardwareSpecs: abdModularJson.hardwareSpecs,
  transport: {
    software: { systems: ['native'], read: true, write: true, capture: true },
  },
};

export const allAbdModularContracts: ModelContract[] = [abdModularContract];
