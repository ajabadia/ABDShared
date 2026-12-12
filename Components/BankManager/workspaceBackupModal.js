/**
 * @file workspaceBackupModal.js
 * @brief Modal de Backup y Restauración versionada de librería completa o acotada por scopeModels.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

function triggerZipDownload(filename, bytes) {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STATUS_LABEL = {
  en: { new: 'New', unchanged: 'Same', newer_in_backup: 'Newer in backup', older_in_backup: 'Older in backup', conflict: 'Conflict' },
  es: { new: 'Nuevo', unchanged: 'Igual', newer_in_backup: 'Más reciente', older_in_backup: 'Más antiguo', conflict: 'Conflicto' },
};

export function openWorkspaceBackupModal({
  banks = [], scopeModels = [], modelCatalog = [], locale = 'en',
  onCreateBackup, onInspectBackupPlan, onApplyBackup, onRestored,
} = {}) {
  const isEs = locale === 'es';
  const scoped = Array.isArray(scopeModels) && scopeModels.length > 0;
  const userBanks = (banks || []).filter((b) => b && !b.isBuiltIn && (!scoped || scopeModels.includes(b.modelId)));
  const selectedRels = new Set(userBanks.map((b) => b.relPath));
  let tab = 'backup';
  let backupMode = scoped ? 'selected' : 'all';
  let conflictStrategy = 'skip';
  let plan = null;
  let backupBytes = null;
  let restoreChecked = new Set();
  let statusMsg = '';

  const dlg = createModalDialog({
    id: `abd-ws-backup-${Date.now()}`, badge: 'BACKUP', size: 'lg', mode: 'modal', closedby: 'any',
    title: isEs ? 'Backup y Restauración de Librería' : 'Library Backup & Restore',
    closeLabel: isEs ? 'Cerrar' : 'Close',
    onClose: () => dlg.destroy(),
  });

  const renderBackupTab = () => {
    const scopeHint = scoped
      ? `<div class="abd-ubm-compare-bar"><span>${escHtml(isEs ? 'Alcance acotado al instrumento:' : 'Scoped to instrument:')} <strong>${escHtml(scopeModels.join(', '))}</strong></span></div>`
      : `<div class="abd-ubm-chips">
           <label class="abd-ubm-chip"><input type="radio" name="bkm" value="all"${backupMode === 'all' ? ' checked' : ''} /> ${escHtml(isEs ? 'Toda la librería (incl. _originals/_covers)' : 'Full workspace (incl. _originals/_covers)')}</label>
           <label class="abd-ubm-chip"><input type="radio" name="bkm" value="selected"${backupMode === 'selected' ? ' checked' : ''} /> ${escHtml(isEs ? 'Selección parcial de bancos' : 'Partial bank selection')}</label>
         </div>`;
    const listHtml = (scoped || backupMode === 'selected')
      ? `<div style="max-height:240px;overflow:auto">${userBanks.map((b) => `
          <label class="abd-ubm-preset-row">
            <input type="checkbox" data-bk-rel="${escAttr(b.relPath)}"${selectedRels.has(b.relPath) ? ' checked' : ''} />
            <span class="abd-ds-name">${escHtml(b.name)}</span>
            <span class="abd-ubm-tag">${escHtml(b.modelName || b.modelId || '')}</span>
          </label>`).join('') || `<div class="abd-ubm-empty">${escHtml(isEs ? 'No hay bancos.' : 'No banks.')}</div>`}</div>`
      : `<div class="abd-ubm-card-sub">${escHtml(isEs ? `Se empaquetarán ${userBanks.length} banco(s) con sus originales, portadas y metadatos.` : `Will pack ${userBanks.length} bank(s) with originals, covers and metadata.`)}</div>`;
    return `
      <div class="abd-ubm-field" style="gap:10px">
        ${scopeHint}
        ${listHtml}
        <div class="abd-ubm-pane-acts" style="justify-content:flex-end">
          <button type="button" class="abd-ubm-btn is-primary" data-act="create-backup"${typeof onCreateBackup === 'function' ? '' : ' disabled'}>${escHtml(isEs ? 'Descargar .abdbackup.zip' : 'Download .abdbackup.zip')}</button>
        </div>
      </div>`;
  };

  const renderRestoreTab = () => {
    const stMap = STATUS_LABEL[isEs ? 'es' : 'en'];
    const bankEntries = (plan?.entries || []).filter((e) => e.relPath.endsWith('.abdbank'));
    const rowsHtml = plan
      ? (bankEntries.length
          ? bankEntries.map((e) => `
              <label class="abd-ubm-preset-row">
                <input type="checkbox" data-rst-rel="${escAttr(e.relPath)}"${restoreChecked.has(e.relPath) ? ' checked' : ''} />
                <span class="abd-ds-name" title="${escAttr(e.relPath)}">${escHtml(e.relPath)}</span>
                <span class="abd-ubm-card-sub">Rev ${escHtml(e.backupRev || '?')} / ${escHtml(e.currentRev || '-')}</span>
                <span class="abd-ubm-tag${e.status === 'conflict' ? ' is-pro' : ''}">${escHtml(stMap[e.status] || e.status)}</span>
              </label>`).join('')
          : `<div class="abd-ubm-empty">${escHtml(isEs ? 'No hay bancos compatibles en este backup.' : 'No compatible banks in backup.')}</div>`)
      : `<div class="abd-ubm-empty">${escHtml(isEs ? 'Selecciona un archivo .abdbackup.zip para analizar diferencias y versiones.' : 'Choose a .abdbackup.zip file to inspect versions and differences.')}</div>`;

    return `
      <div class="abd-ubm-field" style="gap:10px">
        <div class="abd-ubm-ficha" style="justify-content:space-between">
          <label class="abd-ubm-btn">${escHtml(isEs ? 'Elegir .abdbackup.zip...' : 'Pick .abdbackup.zip...')}<input type="file" accept=".abdbackup.zip,.zip" data-el="backup-file" hidden /></label>
          <select class="abd-ubm-input" style="width:auto" data-el="rst-strategy">
            <option value="skip"${conflictStrategy === 'skip' ? ' selected' : ''}>${escHtml(isEs ? 'Omitir existentes (seguro)' : 'Skip existing (safe)')}</option>
            <option value="keepBoth"${conflictStrategy === 'keepBoth' ? ' selected' : ''}>${escHtml(isEs ? 'Conservar ambos (_restored)' : 'Keep both (_restored)')}</option>
            <option value="overwrite"${conflictStrategy === 'overwrite' ? ' selected' : ''}>${escHtml(isEs ? 'Sobrescribir existentes' : 'Overwrite existing')}</option>
          </select>
        </div>
        <div style="max-height:240px;overflow:auto">${rowsHtml}</div>
        <div class="abd-ubm-pane-acts" style="justify-content:flex-end">
          <button type="button" class="abd-ubm-btn is-primary" data-act="apply-restore"${backupBytes && restoreChecked.size ? '' : ' disabled'}>${escHtml(isEs ? 'Restaurar seleccionados' : 'Restore Selected')}</button>
        </div>
      </div>`;
  };

  const render = () => {
    const tabs = `
      <div class="abd-ubm-chips" style="margin-bottom:8px">
        <button type="button" class="abd-ubm-chip${tab === 'backup' ? ' is-active' : ''}" data-btab="backup">${escHtml(isEs ? 'Crear Backup' : 'Create Backup')}</button>
        <button type="button" class="abd-ubm-chip${tab === 'restore' ? ' is-active' : ''}" data-btab="restore">${escHtml(isEs ? 'Restaurar' : 'Restore')}</button>
      </div>`;
    dlg.body.innerHTML = `${tabs}${tab === 'backup' ? renderBackupTab() : renderRestoreTab()}<div class="abd-ubm-status" data-el="bk-status">${escHtml(statusMsg)}</div>`;
  };

  dlg.body.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.name === 'bkm') { backupMode = t.value; render(); return; }
    if (t.dataset?.bkRel) { if (t.checked) selectedRels.add(t.dataset.bkRel); else selectedRels.delete(t.dataset.bkRel); return; }
    if (t.dataset?.rstRel) { if (t.checked) restoreChecked.add(t.dataset.rstRel); else restoreChecked.delete(t.dataset.rstRel); render(); return; }
    if (t.matches?.('[data-el="rst-strategy"]')) { conflictStrategy = t.value; return; }
    if (t.matches?.('[data-el="backup-file"]') && t.files?.[0] && onInspectBackupPlan) {
      backupBytes = new Uint8Array(await t.files[0].arrayBuffer());
      plan = await onInspectBackupPlan({ backupBytes, scopeModels });
      restoreChecked = new Set((plan.entries || []).filter((e) => e.relPath.endsWith('.abdbank') && e.status !== 'unchanged' && e.status !== 'older_in_backup').map((e) => e.relPath));
      if (!restoreChecked.size) restoreChecked = new Set((plan.entries || []).filter((e) => e.relPath.endsWith('.abdbank')).map((e) => e.relPath));
      statusMsg = `${(plan.entries || []).filter((e) => e.relPath.endsWith('.abdbank')).length} ${isEs ? 'banco(s) analizados' : 'bank(s) inspected'}`;
      render();
    }
  });

  dlg.body.addEventListener('click', async (ev) => {
    const nextTab = ev.target.closest?.('[data-btab]')?.dataset.btab;
    if (nextTab) { tab = nextTab; render(); return; }
    const act = ev.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'create-backup' && onCreateBackup) {
      const selBanks = (scoped || backupMode === 'selected') ? Array.from(selectedRels) : null;
      const bytes = await onCreateBackup({ scopeModels, selectedBanks: selBanks });
      const tag = scoped ? scopeModels[0] : 'workspace';
      const stamp = new Date().toISOString().slice(0, 10);
      triggerZipDownload(`abd-backup_${tag}_${stamp}.abdbackup.zip`, bytes);
      statusMsg = `${isEs ? 'Backup creado' : 'Backup created'} (${Math.round(bytes.length / 1024)} KB)`;
      render();
    } else if (act === 'apply-restore' && onApplyBackup && backupBytes) {
      const res = await onApplyBackup({ backupBytes, scopeModels, selectedRelPaths: Array.from(restoreChecked), conflictStrategy });
      statusMsg = isEs
        ? `Restaurados: ${res.applied.length}, omitidos: ${res.skipped.length}, errores: ${res.errors.length}`
        : `Restored: ${res.applied.length}, skipped: ${res.skipped.length}, errors: ${res.errors.length}`;
      await onRestored?.();
      plan = onInspectBackupPlan ? await onInspectBackupPlan({ backupBytes, scopeModels }) : plan;
      render();
    }
  });

  render(); dlg.open();
  return dlg;
}
