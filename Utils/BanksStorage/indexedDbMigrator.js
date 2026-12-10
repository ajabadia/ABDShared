/**
 * @file indexedDbMigrator.js
 * @brief Migrador no destructivo desde bancos legados en Dexie/IndexedDB hacia <BanksRoot>.
 */

function slugify(text, fallback = 'bank') {
  const s = String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

/**
 * Vuelca bancos existentes desde un origen legado (Dexie/IndexedDB) hacia el driver
 * de workspace compartido sin borrar los registros originales hasta confirmacion explicita.
 */
export async function migrateIndexedDbBanksToWorkspace({
  readLegacyBanks,
  deleteLegacyBanks,
  targetDriver,
  defaultModelId = 'unassigned',
  onProgress,
} = {}) {
  if (typeof readLegacyBanks !== 'function') throw new Error('readLegacyBanks callback is required');
  if (!targetDriver || typeof targetDriver.writeFileAtomic !== 'function') {
    throw new Error('targetDriver with writeFileAtomic is required');
  }

  const legacyBanks = (await readLegacyBanks()) || [];
  const migrated = [];
  const skipped = [];
  const errors = [];

  for (let i = 0; i < legacyBanks.length; i += 1) {
    const bank = legacyBanks[i];
    try {
      const modelId = slugify(bank?.modelId || defaultModelId, 'unassigned');
      const slug = slugify(bank?.name || bank?.bankName || bank?.id || `bank-${i + 1}`);
      const isBinary = typeof bank?.base64 === 'string' && bank.base64.length > 0;
      const ext = bank?.ext || (isBinary ? '.abdbank' : '.json');
      const relPath = `${modelId}/user/${slug}${ext.startsWith('.') ? ext : `.${ext}`}`;

      const content = isBinary ? bank.base64 : JSON.stringify(bank, null, 2);
      const encoding = isBinary ? 'base64' : 'utf8';
      const res = await targetDriver.writeFileAtomic(relPath, content, encoding);
      if (res?.ok === false) {
        errors.push({ id: bank?.id ?? i, relPath, error: res.error || 'Write failed' });
      } else {
        migrated.push({ id: bank?.id ?? i, relPath });
      }
    } catch (err) {
      errors.push({ id: bank?.id ?? i, error: err?.message || String(err) });
    }
    onProgress?.({ current: i + 1, total: legacyBanks.length });
  }

  let cleaned = false;
  const confirmCleanup = async () => {
    if (cleaned || errors.length > 0 || typeof deleteLegacyBanks !== 'function') return false;
    await deleteLegacyBanks(migrated.map((m) => m.id));
    cleaned = true;
    return true;
  };

  return { migrated, skipped, errors, confirmCleanup };
}
