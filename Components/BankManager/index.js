/**
 * ABDShared — Components/BankManager/index.js
 * Universal Direct-DOM Bank Manager barrel.
 */

export { BankDataSheetView } from './bankDataSheetView.js';
export { BankManagerView } from './bankManagerView.js';
export { BankManagerModal, mountBankManager } from './bankManagerModal.js';
export { resolveBankManagerUrl, openUniversalBankManager } from './bankManagerEmbedLauncher.js';
export { UnifiedBankView, UnifiedBankModal } from './unifiedBankModal.js';
export { openBankPropertiesModal } from './bankPropertiesModal.js';
export { openUnclassifiedTrayModal } from './unclassifiedTrayModal.js';
export { openHardwareMidiModal, createHardwareMidiButton } from './hardwareMidiModal.js';
export { openHardwareTransferModal } from './hardwareTransferModal.js';
export { openWorkspaceBackupModal } from './workspaceBackupModal.js';
export { openBankShortcutsModal, parseClipboardHexBytes } from './bankShortcuts.js';
export { openPresetCompareModal, buildPresetComparison, comparisonToCsv } from './presetCompareModal.js';
export { ensureWorkspaceGate } from './workspaceGateModal.js';
export { createWorkspacePropertiesSaver } from './workspacePropertiesSaver.js';
export { readAbdbankManifest, decodeAbdbankForRegistry } from './abdbankManifest.js';
export { UNIFIED_BANK_LABELS, getUnifiedBankLabels } from './unifiedBankI18n.js';
export {
  resolveContractMeta,
  createContractSysexDetector,
  detectHardwareStatus,
  buildModelCatalogFromContracts,
} from './contractBankHelper.js';
