/**
 * @file bankPropertiesTemplate.js
 * @brief Plantilla 2 columnas "Ficha del Banco / Propiedades" sobre WebFrame v2 (sin #hex ni JSON manual).
 */

import { escAttr, escHtml } from '../../Utils/escape.js';

export const SUGGESTED_BANK_TAGS = [
  'factory', 'user', 'community', 'commercial', 'free',
  'pads', 'leads', 'bass', 'keys', 'strings', 'brass', 'arps',
];

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString();
}

function fmtBytes(n) {
  const b = Number(n);
  if (!Number.isFinite(b) || b <= 0) return '';
  return b >= 1024 ? `${(b / 1024).toFixed(1)} KB` : `${b} B`;
}

export function renderBankPropertiesFormHtml({
  bank = {}, models = [], libraries = [], recentTags = [], lockModel = false, hasDownloadSource = false, hasRestoreOriginal = false, existingCoversCount = 0, L,
}) {
  const modelOpts = (models.length ? models : [{ id: bank.modelId || 'generic', name: bank.modelId || 'Generic' }])
    .map((m) => `<option value="${escAttr(m.id)}"${m.id === bank.modelId ? ' selected' : ''}>${escHtml(m.name || m.id)}</option>`).join('');
  const originOpts = ['official', 'commercial', 'community', 'user', 'tapes']
    .map((o) => `<option value="${escAttr(o)}"${o === String(bank.origin || 'user').toLowerCase() ? ' selected' : ''}>${escHtml(L[o] || o)}</option>`).join('');
  const libOpts = libraries.map((lib) => `<option value="${escAttr(lib)}"></option>`).join('');
  const tagSug = recentTags.map((t) => `<option value="${escAttr(t)}"></option>`).join('');
  const presetPills = SUGGESTED_BANK_TAGS.map(
    (t) => `<button type="button" class="abd-ubm-mini-btn" data-add-tag="${escAttr(t)}">${escHtml(t)}</button>`,
  ).join('');
  const historyHtml = (bank.createdAt || bank.updatedAt)
    ? `<div class="abd-ubm-field"><span>${escHtml(L.fieldHistory)}</span><div class="abd-ubm-card-sub">${escHtml(L.createdLabel)}: ${escHtml(fmtDate(bank.createdAt))} · ${escHtml(L.updatedLabel)}: ${escHtml(fmtDate(bank.updatedAt))}</div></div>`
    : '';
  const sources = Array.isArray(bank.sources) ? bank.sources : [];
  const revMeta = [
    bank.revision ? `${L.revisionLabel || 'Rev.'} ${bank.revision}` : '',
    bank.contentHash ? String(bank.contentHash).slice(0, 8) : '',
  ].filter(Boolean).join(' · ');
  const canRestore = hasRestoreOriginal && bank.baseContentHash && bank.contentHash && bank.contentHash !== bank.baseContentHash && sources.length > 0;
  const sourcesHtml = sources.length
    ? `<div class="abd-ubm-field"><span>${escHtml(L.attachedOriginals || 'Attached originals')}${revMeta ? ` (${escHtml(revMeta)})` : ''}</span>
        <div class="abd-ubm-chips" style="flex-direction:column;align-items:stretch;gap:4px">
          ${sources.map((s) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span class="abd-ubm-card-sub">${escHtml(s.fileName)}${fmtBytes(s.sizeBytes) ? ` · ${escHtml(fmtBytes(s.sizeBytes))}` : ''}</span>${hasDownloadSource ? `<button type="button" class="abd-ubm-mini-btn" data-dl-source="${escAttr(s.fileName)}">${escHtml(L.downloadBtn || 'Download')}</button>` : ''}</div>`).join('')}
        </div>${canRestore ? `<button type="button" class="abd-ubm-btn" data-act="restore-orig">${escHtml(L.restoreOriginal || 'Restore')}</button>` : ''}</div>`
    : '';

  return `
    <form class="abd-ubm-ds-grid" data-el="form">
      <div class="abd-ubm-ds-col">
        <div class="abd-ubm-ds-section-title">${escHtml(L.sectionInfo)}</div>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldName)}</span>
          <input class="abd-ubm-input" name="displayName" value="${escAttr(bank.name || bank.bankName || '')}" required />
        </label>
        <div class="abd-ubm-form">
          <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldModel)}</span>
            <select class="abd-ubm-input" name="modelId"${lockModel ? ' disabled' : ''}>${modelOpts}</select>
          </label>
          <label class="abd-ubm-field"><span>${escHtml(L.fieldOrigin)}</span>
            <select class="abd-ubm-input" name="origin">${originOpts}</select>
          </label>
          <label class="abd-ubm-field"><span>${escHtml(L.fieldLibrary)}</span>
            <input class="abd-ubm-input" name="libraryName" list="abd-lib-list" value="${escAttr(bank.libraryName || '')}" />
            <datalist id="abd-lib-list">${libOpts}</datalist>
          </label>
          <label class="abd-ubm-field"><span>${escHtml(L.fieldAuthor)}</span>
            <input class="abd-ubm-input" name="author" value="${escAttr(bank.author || '')}" />
          </label>
          <label class="abd-ubm-field"><span>${escHtml(L.fieldSource)}</span>
            <input class="abd-ubm-input" name="source" value="${escAttr(bank.source || '')}" placeholder="Factory ROM, Imported from..." />
          </label>
          <label class="abd-ubm-field abd-ubm-field--full"><span>${escHtml(L.fieldLicense)}</span>
            <input class="abd-ubm-input" name="license" value="${escAttr(bank.license || '')}" placeholder="Freeware, MIT, Proprietary..." />
          </label>
        </div>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldDesc)}</span>
          <textarea class="abd-ubm-input" name="description" rows="2">${escHtml(bank.description || '')}</textarea>
        </label>
        <div class="abd-ubm-field"><span>${escHtml(L.fieldTags)}</span>
          <div class="abd-ubm-chips" data-el="tags-list"></div>
          <input class="abd-ubm-input" data-el="tag-input" list="abd-tag-list" placeholder="${escAttr(L.tagPlaceholder)}" />
          <datalist id="abd-tag-list">${tagSug}</datalist>
          <div class="abd-ubm-tag-presets">${presetPills}</div>
        </div>
        ${historyHtml}
      </div>
      <div class="abd-ubm-ds-col">
        <div class="abd-ubm-ds-section-title">${escHtml(L.sectionTechnical)}</div>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldFirmware)}</span>
          <input class="abd-ubm-input" name="firmwareCompatible" value="${escAttr(bank.firmwareCompatible || '')}" placeholder="v1.4.4+, OS 4.9..." />
        </label>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldKnownIssues)}</span>
          <textarea class="abd-ubm-input" name="knownIssues" rows="2">${escHtml(bank.knownIssues || '')}</textarea>
        </label>
        <label class="abd-ubm-field"><span>${escHtml(L.fieldNotes)}</span>
          <textarea class="abd-ubm-input" name="notes" rows="3">${escHtml(bank.notes || '')}</textarea>
        </label>
        <div class="abd-ubm-field"><span>${escHtml(L.coverTitle)}</span>
          <div class="abd-ubm-cover-drop" data-el="cover-drop">
            <img class="abd-ubm-cover-prev" data-el="cover-prev" alt="Cover preview" hidden />
            <div class="abd-ubm-cover-actions">
              <span>${escHtml(L.coverDrop)}</span>
              <input type="file" accept="image/*" data-el="cover-file" hidden />
              <button type="button" class="abd-ubm-btn" data-act="pick-cover">${escHtml(L.coverPick)}</button>
              ${existingCoversCount > 0 ? `<button type="button" class="abd-ubm-btn" data-act="toggle-existing-covers">${escHtml(L.pickExistingCover || 'Existing covers')} (${existingCoversCount})</button>` : ''}
              <button type="button" class="abd-ubm-btn" data-act="clear-cover">${escHtml(L.coverRemove)}</button>
            </div>
          </div>
          <div class="abd-ubm-cover-gallery" data-el="cover-gallery" hidden></div>
        </div>
        ${sourcesHtml}
        <label class="abd-ubm-field">
          <span><input type="checkbox" name="moveFile" checked /> ${escHtml(L.autoMove)}</span>
        </label>
        <div class="abd-ubm-pane-acts">
          <button type="submit" class="abd-ubm-btn is-primary">${escHtml(L.saveProps)}</button>
        </div>
      </div>
    </form>`;
}
