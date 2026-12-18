/**
 * @file workspaceGateModal.js
 * @brief Gate bloqueante canónico Disk-First (WORKSPACE_DISK_FIRST_STANDARD.md).
 * Impide operar en cualquier sinte de la suite si no hay WORKING FOLDER configurado.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escHtml } from '../../Utils/escape.js';

const LABELS = {
  es: {
    badge: 'WORKSPACE',
    title: 'Directorio de Trabajo Requerido',
    lead: 'Todos los sintetizadores de ABDSynths trabajan directamente sobre disco en una carpeta de trabajo compartida (WORKING FOLDER).',
    detail: 'Al seleccionarla se creará automáticamente la estructura de carpetas y se copiarán los bancos de fábrica si aún no existen.',
    btn: 'Seleccionar carpeta de trabajo...',
    hint: 'Debes elegir una carpeta válida para continuar.',
    noPicker: 'No hay selector de carpeta disponible en este host.',
    busy: 'Inicializando carpeta de trabajo y bancos de fábrica...',
  },
  en: {
    badge: 'WORKSPACE',
    title: 'Working Folder Required',
    lead: 'All ABDSynths instruments operate directly on disk using a shared working folder (WORKING FOLDER).',
    detail: 'Once selected, the standard folder structure is created automatically and factory banks are seeded if missing.',
    btn: 'Choose Working Folder...',
    hint: 'A valid working folder must be selected to continue.',
    noPicker: 'No folder picker is available in this host.',
    busy: 'Initializing working folder and factory banks...',
  },
};

export async function ensureWorkspaceGate({
  storageDriver,
  locale = 'es',
  synthName = 'ABDSynths',
  onReady = null,
} = {}) {
  const L = LABELS[locale === 'en' ? 'en' : 'es'];
  if (!storageDriver || typeof storageDriver.getConfig !== 'function') {
    return { configured: false, skipped: false, error: 'storage-unavailable' };
  }

  const cfg = await storageDriver.getConfig().catch(() => null);
  const isReady = (c) => c?.configured === true && Boolean(c?.banksRootDir) && c?.exists !== false;
  if (isReady(cfg)) {
    await onReady?.(cfg);
    return cfg;
  }
  const canPick = typeof storageDriver.pickBanksRootDir === 'function';

  return new Promise((resolve) => {
    const dlg = createModalDialog({
      id: 'abd-workspace-gate-modal',
      badge: L.badge,
      title: `${synthName} — ${L.title}`,
      size: 'md',
      mode: 'modal',
      closedby: 'none',
      closeLabel: '',
    });
    if (dlg.closeBtn) dlg.closeBtn.hidden = true;
    dlg.dialog?.addEventListener('cancel', (e) => e.preventDefault());

    dlg.body.innerHTML = `
      <div class="abd-ubm-gate">
        <p style="margin:0;font-weight:600;">${escHtml(L.lead)}</p>
        <p style="margin:0;opacity:0.82;font-size:12px;">${escHtml(L.detail)}</p>
        <button type="button" class="abd-ubm-btn is-primary" data-el="pick-ws-btn">${escHtml(L.btn)}</button>
        <div class="abd-ubm-card-sub" data-el="pick-ws-status">${escHtml(canPick ? L.hint : L.noPicker)}</div>
      </div>`;

    const btn = dlg.body.querySelector('[data-el="pick-ws-btn"]');
    const status = dlg.body.querySelector('[data-el="pick-ws-status"]');
    if (!canPick && btn) btn.disabled = true;

    btn?.addEventListener('click', async () => {
      if (!canPick) return;
      btn.disabled = true;
      try {
        const next = await storageDriver.pickBanksRootDir();
        if (isReady(next)) {
          if (status) status.textContent = L.busy;
          const ready = await onReady?.(next);
          if (ready === false) { if (status) status.textContent = L.hint; return; }
          dlg.close();
          dlg.destroy();
          resolve(next);
          return;
        }
        if (status) status.textContent = L.hint;
      } catch {
        if (status) status.textContent = L.hint;
      } finally {
        if (btn?.isConnected) btn.disabled = false;
      }
    });

    dlg.open();
  });
}
