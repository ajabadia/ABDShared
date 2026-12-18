/**
 * @file workspacePropertiesSaver.js
 * @brief Guardado canónico transversal de propiedades y portadas WebP (<banco>.meta.json + _covers/).
 * Reutilizable en todos los sintetizadores con 1 línea en UnifiedBankModal.
 */

export function createWorkspacePropertiesSaver({
  storageDriver,
  defaultModelId = '',
  encodeCover = null,
  storeCoverDataUrl = null,
  onSaved = null,
} = {}) {
  return {
    encodeCover: typeof encodeCover === 'function' ? (file) => encodeCover(file) : null,
    onSaveProperties: async (payload, bank) => {
      if (!bank?.relPath || bank.isBuiltIn || typeof storageDriver?.writeFileAtomic !== 'function') return false;
      let coverHash = '';
      let coverExt = '.webp';
      if (payload?.coverDataUrl && typeof storeCoverDataUrl === 'function') {
        const stored = await storeCoverDataUrl(storageDriver, payload.coverDataUrl).catch(() => null);
        if (stored?.coverHash) {
          coverHash = stored.coverHash;
          coverExt = stored.ext || '.webp';
        }
      }
      const sidecar = {
        schemaVersion: 1,
        displayName: payload?.displayName || bank.name || '',
        modelId: payload?.modelId || bank.modelId || defaultModelId,
        origin: payload?.origin || bank.origin || 'user',
        libraryName: payload?.libraryName || '',
        author: payload?.author || '',
        source: payload?.source || '',
        license: payload?.license || '',
        description: payload?.description || '',
        firmwareCompatible: payload?.firmwareCompatible || '',
        knownIssues: payload?.knownIssues || '',
        notes: payload?.notes || '',
        tags: Array.isArray(payload?.tags) ? payload.tags : [],
        coverHash,
        coverExt: coverHash ? coverExt : '',
        updatedAt: new Date().toISOString(),
      };
      const wr = await storageDriver.writeFileAtomic(`${bank.relPath}.meta.json`, JSON.stringify(sidecar, null, 2), 'utf8');
      if (wr && wr.ok === false) return false;
      await onSaved?.(sidecar, bank);
      return true;
    },
  };
}
