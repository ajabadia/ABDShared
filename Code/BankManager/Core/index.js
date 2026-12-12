/**
 * @file index.js
 * @brief Fuente unica de verdad del motor puro de BankManager.
 */

export { UndoHistory, createUndoHistory, undoHistory } from './undoHistory.js';
export {
  applyRenameTemplate,
  validateRenameTemplate,
  patchesToCsv,
  parseNamesCsv,
  parseCsvLine,
  planBankTransfer,
} from './patchBulk.js';
export { compactHex, spacedHex, hexDump, byteCount } from './hexDump.js';
export {
  FINGERPRINT_VERSION,
  calculateFingerprint,
  checkDuplicate,
  partitionDuplicates,
  findBankDuplicates,
  findCrossBankDuplicates,
} from './deduplication.js';
export { computeBankStats } from './bankStats.js';
export { analyzeSysexHeader } from './sysexAnalyzer.js';
export { encodeVarLen, encodeSysexToSmf, extractSysexFromSmf } from './midiSmfExport.js';
export { hasContractParameterSchema, getContractParameterSchema, decodeContractParameters } from './contractParameterCodec.js';
export {
  planBankFetch,
  summarizeBankFetch,
  extractHardwareTargetsForModel,
  executeHardwareBankSend,
  executeHardwareBankFetch,
} from './hardwareMidiTransfer.js';
