/**
 * @file workspaceMigrationModal.js
 * @brief Modal asistente al cambiar banksRootDir con contenido: partir en blanco o migrar selección.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';

const TXT = {
  en: {
    badge: 'MIGRATE', title: 'Workspace Folder Changed',
    desc: 'The previous workspace contains banks. Choose to start fresh or migrate selected banks to the new folder.',
    fromLabel: 'Previous', toLabel: 'New', selAll: 'Select All', selNone: 'None',
    modeLabel: 'Action', modeCopy: 'Copy (keep originals)', modeMove: 'Move (delete originals)',
    startFresh: 'Start Fresh', migrateBtn: 'Migrate Selected',
  },
  es: {
    badge: 'MIGRAR', title: 'Cambio de Directorio de Bancos',
    desc: 'La carpeta anterior contiene bancos. Elige si partir en blanco o migrar los seleccionados al nuevo directorio.',
    fromLabel: 'Anterior', toLabel: 'Nuevo', selAll: 'Todos', selNone: 'Ninguno',
    modeLabel: 'Operación', modeCopy: 'Copiar (conservar originales)', modeMove: 'Mover (borrar originales)',
    startFresh: 'Partir en blanco', migrateBtn: 'Migrar seleccionados',
  },
};

export function openWorkspaceMigrationModal({
  fromDir = '', toDir = '', banks = [], locale = 'es', onStartFresh, onMigrate,
} = {}) {
  const T = TXT[locale === 'en' ? 'en' : 'es'];
  const dlg = createModalDialog({
    id: `abd-ws-migrate-${Date.now()}`, badge: T.badge, title: T.title,
    size: 'md', mode: 'modal', closedby: 'any', closeLabel: T.startFresh,
    onClose: () => dlg.destroy(),
  });

  const groups = new Map();
  for (const b of banks) {
    if (!b?.relPath || b.isBuiltIn) continue;
    const key = [b.brand || 'Other', b.modelName || b.modelId].filter(Boolean).join(' — ');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }

  const groupsHtml = Array.from(groups.entries()).map(([grp, items]) => `
    <div class="abd-ubm-un-row">
      <strong>${escHtml(grp)} (${items.length})</strong>
      ${items.map((b) => `
        <label style="display:flex;align-items:center;gap:6px;font-size:12px">
          <input type="checkbox" data-mig-rel="${escAttr(b.relPath)}" checked />
          <span>${escHtml(b.name)}</span>
          <span class="abd-ubm-card-sub">(${escHtml(b.origin || 'user')})</span>
        </label>`).join('')}
    </div>`).join('');

  dlg.body.innerHTML = `
    <div class="abd-ubm-field" style="gap:10px">
      <p style="margin:0;font-size:12px">${escHtml(T.desc)}</p>
      <div class="abd-ubm-card-sub">${escHtml(T.fromLabel)}: ${escHtml(fromDir || '—')} -> ${escHtml(T.toLabel)}: ${escHtml(toDir || '—')}</div>
      <div class="abd-ubm-pane-acts" style="justify-content:space-between">
        <div class="abd-ubm-chips">
          <button type="button" class="abd-ubm-mini-btn" data-act="mig-all">${escHtml(T.selAll)}</button>
          <button type="button" class="abd-ubm-mini-btn" data-act="mig-none">${escHtml(T.selNone)}</button>
        </div>
        <select class="abd-ubm-input" style="width:auto" data-el="mig-mode">
          <option value="copy">${escHtml(T.modeCopy)}</option>
          <option value="move">${escHtml(T.modeMove)}</option>
        </select>
      </div>
      <div style="max-height:240px;overflow-y:auto">${groupsHtml}</div>
      <div class="abd-ubm-pane-acts">
        <button type="button" class="abd-ubm-btn" data-act="mig-fresh">${escHtml(T.startFresh)}</button>
        <button type="button" class="abd-ubm-btn is-primary" data-act="mig-run">${escHtml(T.migrateBtn)}</button>
      </div>
    </div>`;

  dlg.body.addEventListener('click', async (e) => {
    const act = e.target.closest?.('[data-act]')?.dataset.act;
    if (act === 'mig-all') dlg.body.querySelectorAll('[data-mig-rel]').forEach((c) => { c.checked = true; });
    else if (act === 'mig-none') dlg.body.querySelectorAll('[data-mig-rel]').forEach((c) => { c.checked = false; });
    else if (act === 'mig-fresh') { dlg.close(); await onStartFresh?.(); }
    else if (act === 'mig-run') {
      const relPaths = Array.from(dlg.body.querySelectorAll('[data-mig-rel]:checked')).map((c) => c.dataset.migRel);
      const mode = dlg.body.querySelector('[data-el="mig-mode"]')?.value || 'copy';
      dlg.close();
      await onMigrate?.({ relPaths, mode });
    }
  });

  dlg.open();
  return dlg;
}
