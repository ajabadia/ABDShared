/**
 * @file brandModelModal.js
 * @brief Modal sobre WebFrame v2 para crear/editar Marcas (brand.json) y Equipos (model.json) con imágenes en CAS _covers/.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { collectExistingCovers, renderExistingCoversGalleryHtml } from './existingCoversGallery.js';
import { getUnifiedBankLabels } from './unifiedBankI18n.js';
import { renderBrandFormHtml, renderModelFormHtml } from './brandModelTemplate.js';

function readAssetDataUrl(file, encodeCover) {
  if (!file) return Promise.resolve('');
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
  if (!isSvg && typeof encodeCover === 'function') return encodeCover(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

function buildHardwareSpecsPayload(fd) {
  const manualUrl = String(fd.get('specManualUrl') || '').trim();
  const out = {};
  for (const [key, field] of [['year', 'specYear'], ['type', 'specType'], ['synthesis', 'specSynthesis'], ['polyphony', 'specPolyphony'], ['notes', 'specNotes']]) {
    const val = String(fd.get(field) || '').trim();
    if (val) out[key] = val;
  }
  if (manualUrl) out.links = { manual: manualUrl };
  return out;
}

export function openBrandModelModal({
  mode = 'edit-model', brand = '', model = null, contract = null, brands = [], existingBanks = [],
  locale = 'es', encodeCover = null, onSave = null,
} = {}) {
  const L = getUnifiedBankLabels(locale);
  const isBrand = mode === 'edit-brand';
  const isNew = mode === 'new-model';
  const initBrand = brand || model?.brand || '';
  const hasOfficialContract = !isBrand && (Boolean(contract) || (!isNew && !model?.custom));
  const values = {
    dark: isBrand ? (model?.brandLogoUrl || '') : (model?.modelCoverUrl || ''),
    light: isBrand ? (model?.brandLogoLightUrl || '') : '',
  };
  const existingCovers = isBrand ? { total: 0, flatItems: [], groups: [] } : collectExistingCovers(existingBanks, { modelId: model?.modelId, brand: initBrand });
  const dlg = createModalDialog({
    id: `abd-brand-model-${Date.now()}`,
    badge: isBrand ? 'BRAND' : 'MODEL',
    title: isBrand ? L.brandModalTitle : L.modelModalTitle,
    size: 'md',
    mode: 'modal',
    closedby: 'any',
    closeLabel: L.close,
    onClose: () => dlg.destroy(),
  });

  const existingBtn = existingCovers.total > 0
    ? `<button type="button" class="abd-ubm-btn" data-act="toggle-gallery">${L.pickExistingCover} (${existingCovers.total})</button>`
    : '';

  dlg.body.innerHTML = isBrand
    ? renderBrandFormHtml({ initBrand, L })
    : renderModelFormHtml({ initBrand, model, contract, brands, isNew, hasOfficialContract, existingBtn, L });

  const syncPreviews = () => {
    for (const slot of ['dark', 'light']) {
      const img = dlg.body.querySelector(`[data-prev="${slot}"]`);
      if (!img) continue;
      if (values[slot]) { img.src = values[slot]; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; }
    }
    const gal = dlg.body.querySelector('[data-el="bm-gallery"]');
    if (gal && !gal.hidden) gal.innerHTML = renderExistingCoversGalleryHtml({ groups: existingCovers.groups, selectedCoverDataUrl: values.dark, L });
  };
  syncPreviews();

  const applyFile = async (slot, file) => { if (file) { values[slot] = await readAssetDataUrl(file, encodeCover); syncPreviews(); } };
  dlg.body.addEventListener('click', (e) => {
    const pick = e.target.closest?.('[data-pick-slot]')?.dataset.pickSlot;
    if (pick) { dlg.body.querySelector(`[data-file="${pick}"]`)?.click(); return; }
    const clr = e.target.closest?.('[data-clear-slot]')?.dataset.clearSlot;
    if (clr) { values[clr] = ''; syncPreviews(); return; }
    const tile = e.target.closest?.('[data-pick-cover]')?.dataset.pickCover;
    if (tile) { const hit = existingCovers.flatItems.find((x) => x.key === tile); if (hit) { values.dark = hit.coverDataUrl; syncPreviews(); } return; }
    if (e.target.closest?.('[data-act="toggle-gallery"]')) {
      const gal = dlg.body.querySelector('[data-el="bm-gallery"]');
      if (gal) { gal.hidden = !gal.hidden; syncPreviews(); }
    }
  });
  for (const slot of ['dark', 'light']) {
    dlg.body.querySelector(`[data-file="${slot}"]`)?.addEventListener('change', (e) => applyFile(slot, e.target.files?.[0]));
    const dz = dlg.body.querySelector(`[data-drop-slot="${slot}"]`);
    dz?.addEventListener('dragover', (e) => e.preventDefault());
    dz?.addEventListener('drop', (e) => { e.preventDefault(); applyFile(slot, e.dataTransfer?.files?.[0]); });
  }
  dlg.dialog?.addEventListener('paste', (e) => {
    const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
    if (file) applyFile('dark', file);
  });
  dlg.body.querySelector('[data-el="bm-form"]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let payload;
    if (isBrand) {
      payload = { brand: String(fd.get('brand') || initBrand).trim(), logoDataUrl: values.dark, logoLightDataUrl: values.light };
    } else {
      const cap = Number(fd.get('bankCapacity')) || 0;
      const hardwareSpecs = buildHardwareSpecsPayload(fd);
      payload = {
        brand: isNew ? String(fd.get('brand') || '').trim() : initBrand,
        modelId: isNew ? '' : (model?.modelId || ''),
        modelName: (!isNew && !model?.custom) ? model.modelName : String(fd.get('modelName') || '').trim(),
        coverDataUrl: values.dark,
        custom: !hasOfficialContract,
        ...(Object.keys(hardwareSpecs).length ? { hardwareSpecs } : {}),
        ...(hasOfficialContract ? {} : {
          banksCount: Number(fd.get('banksCount')) || 1,
          programsPerBank: cap,
          bankCapacity: cap,
          sysexHeader: String(fd.get('sysexHeader') || '').trim(),
        }),
      };
    }
    await onSave?.(payload);
    dlg.close();
  });
  dlg.open();
  return dlg;
}
