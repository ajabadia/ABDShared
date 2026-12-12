/**
 * @file brandModelTemplate.js
 * @brief Plantillas HTML tokenizadas para BrandModelModal (marca, equipo, contrato base y ficha técnica).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';

export function renderDropSlot(slotId, label, L, extraHtml = '') {
  return `
    <div class="abd-ubm-field">
      <span>${escHtml(label)}</span>
      <div class="abd-ubm-cover-drop" data-drop-slot="${slotId}">
        <img class="abd-ubm-cover-prev" data-prev="${slotId}" alt="${escAttr(label)}" hidden />
        <div class="abd-ubm-cover-actions">
          <span>${escHtml(L.coverDrop)}</span>
          <input type="file" accept="image/*,.svg" data-file="${slotId}" hidden />
          <button type="button" class="abd-ubm-btn" data-pick-slot="${slotId}">${escHtml(L.coverPick)}</button>
          ${extraHtml}
          <button type="button" class="abd-ubm-btn" data-clear-slot="${slotId}">${escHtml(L.coverRemove)}</button>
        </div>
      </div>
    </div>`;
}

export function renderBrandFormHtml({ initBrand, L }) {
  return `
    <form class="abd-ubm-field" style="gap:10px" data-el="bm-form">
      <label class="abd-ubm-field"><span>${escHtml(L.fieldBrandName)}</span>
        <input class="abd-ubm-input" name="brand" value="${escAttr(initBrand)}" readonly />
      </label>
      ${renderDropSlot('dark', L.fieldLogoDark, L)}
      ${renderDropSlot('light', L.fieldLogoLight, L)}
      <div class="abd-ubm-pane-acts"><button type="submit" class="abd-ubm-btn is-primary">${escHtml(L.saveProps)}</button></div>
    </form>`;
}

function formatContractSysexHeader(contract, model) {
  const mfr = contract?.sysexManufacturerId;
  if (Array.isArray(mfr) && mfr.length) {
    return mfr.map((b) => Number(b).toString(16).toUpperCase().padStart(2, '0')).join(' ');
  }
  return model?.sysexHeader || '';
}

export function renderModelFormHtml({ initBrand, model, contract = null, brands = [], isNew = false, hasOfficialContract = false, existingBtn = '', L }) {
  const brandDatalist = brands.length ? `<datalist id="abd-bm-brands">${brands.map((b) => `<option value="${escAttr(b)}"></option>`).join('')}</datalist>` : '';
  const banksCount = contract?.banksCount ?? model?.banksCount ?? 1;
  const programsPerBank = contract?.programsPerBank ?? contract?.bankCapacity ?? model?.programsPerBank ?? model?.bankCapacity ?? 128;
  const sysexHeader = formatContractSysexHeader(contract, model);
  const specs = { ...(contract?.hardwareSpecs || {}), ...(model?.hardwareSpecs || {}) };
  const manualUrl = specs.manualUrl || specs.links?.manual || '';
  const lockAttr = hasOfficialContract ? 'disabled' : '';
  const hintHtml = hasOfficialContract ? `<small class="abd-ubm-hint abd-ubm-card-sub abd-ubm-field--full">${escHtml(L.contractGovernedHint)}</small>` : '';

  return `
    <form class="abd-ubm-field" style="gap:10px" data-el="bm-form">
      <div class="abd-ubm-form">
        <label class="abd-ubm-field"><span>${escHtml(L.fieldBrandName)}</span>
          <input class="abd-ubm-input" name="brand" value="${escAttr(initBrand)}" list="abd-bm-brands" required ${!isNew ? 'disabled' : ''} />${brandDatalist}
        </label>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldModelName)}</span>
          <input class="abd-ubm-input" name="modelName" value="${escAttr(model?.modelName || '')}" required ${!isNew && !model?.custom ? 'disabled' : ''} />
        </label>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldBanksCount)}</span>
          <input type="number" min="1" max="128" class="abd-ubm-input" name="banksCount" value="${escAttr(String(banksCount))}" ${lockAttr} />
        </label>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldCapacity)}</span>
          <input type="number" min="1" max="4096" class="abd-ubm-input" name="bankCapacity" value="${escAttr(String(programsPerBank))}" ${lockAttr} />
        </label>
        <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldSysexHeader)}</span>
          <input class="abd-ubm-input" name="sysexHeader" placeholder="00 20 33" value="${escAttr(sysexHeader)}" ${lockAttr} />
        </label>
        ${hintHtml}
        <details class="abd-ubm-field abd-ubm-field--full">
          <summary class="abd-ubm-ds-section-title" style="cursor:pointer">${escHtml(L.specsSectionTitle)}</summary>
          <div class="abd-ubm-form" style="margin-top:8px">
            <label class="abd-ubm-field"><span>${escHtml(L.fieldSpecYear)}</span>
              <input class="abd-ubm-input" name="specYear" value="${escAttr(String(specs.year ?? ''))}" /></label>
            <label class="abd-ubm-field"><span>${escHtml(L.fieldSpecType)}</span>
              <input class="abd-ubm-input" name="specType" value="${escAttr(specs.type || '')}" /></label>
            <label class="abd-ubm-field"><span>${escHtml(L.fieldSpecSynthesis)}</span>
              <input class="abd-ubm-input" name="specSynthesis" value="${escAttr(specs.synthesis || '')}" /></label>
            <label class="abd-ubm-field"><span>${escHtml(L.fieldSpecPolyphony)}</span>
              <input class="abd-ubm-input" name="specPolyphony" value="${escAttr(String(specs.polyphony ?? ''))}" /></label>
            <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldSpecManualUrl)}</span>
              <input type="url" class="abd-ubm-input" name="specManualUrl" placeholder="https://..." value="${escAttr(manualUrl)}" /></label>
            <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldSpecNotes)}</span>
              <textarea class="abd-ubm-input" rows="2" name="specNotes">${escHtml(specs.notes || '')}</textarea></label>
          </div>
        </details>
      </div>
      ${renderDropSlot('dark', L.coverTitle, L, existingBtn)}
      <div class="abd-ubm-cover-gallery" data-el="bm-gallery" hidden></div>
      <div class="abd-ubm-pane-acts"><button type="submit" class="abd-ubm-btn is-primary">${escHtml(L.saveProps)}</button></div>
    </form>`;
}
