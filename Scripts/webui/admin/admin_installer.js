import { escapeHtml } from './admin_md.js';

const $ = (s) => document.querySelector(s);

export function initInstallerTab({ setToast, appendLog }) {
  const wrap = $('#inst-table-wrap');
  const channelSel = $('#inst-channel');
  const banksChk = $('#inst-with-banks');
  if (!wrap || !channelSel) return;

  async function refreshStatus() {
    const ch = encodeURIComponent(channelSel.value || 'prod');
    setToast('Cargando estado del instalador...');
    const res = await fetch(`/api/installer/status?channel=${ch}`);
    const data = await res.json();
    const rows = data.rows || [];
    const roots = data.roots || {};

    $('#inst-roots-info').textContent =
      `CLAP: ${roots.clapDir || '-'} | VST3: ${roots.vst3Dir || '-'} | Standalone: ${roots.standaloneDir || '-'}`;

    wrap.innerHTML = `<table class="adm-table"><thead><tr>`
      + `<th>Producto</th><th>Canal / Disp.</th><th>Instalado</th><th>Staging</th><th>Acciones</th>`
      + `</tr></thead><tbody>`
      + rows.map((r) => {
        const badge = r.stagedReady ? '<span class="badge b-ok">Staged</span>' : '<span class="badge b-neutral">Sin build</span>';
        const inst = r.installedVersion ? `${escapeHtml(r.installedVersion)} (${escapeHtml((r.installedFormats || []).join(','))})` : '—';
        return `<tr>`
          + `<td><strong>${escapeHtml(r.repo)}</strong><br><span class="adm-muted">${escapeHtml(r.productId)}</span></td>`
          + `<td><code>${escapeHtml(r.channel)}</code> · ${escapeHtml(r.availableVersion)}</td>`
          + `<td>${inst}</td>`
          + `<td>${badge}</td>`
          + `<td>`
          + `<button class="adm-btn" data-inst-pkg="${escapeHtml(r.productId)}">Empaquetar</button> `
          + `<button class="adm-btn adm-btn--primary" data-inst-run="${escapeHtml(r.productId)}">Instalar</button>`
          + `</td></tr>`;
      }).join('')
      + `</tbody></table>`;

    wrap.querySelectorAll('[data-inst-pkg]').forEach((btn) => {
      btn.onclick = () => runAction('package', btn.dataset.instPkg);
    });
    wrap.querySelectorAll('[data-inst-run]').forEach((btn) => {
      btn.onclick = () => runAction('install', btn.dataset.instRun);
    });
    setToast(`Instalador listo (${rows.length} productos)`);
  }

  async function runAction(kind, productId = '') {
    const q = new URLSearchParams({
      channel: channelSel.value || 'prod',
      withBanks: banksChk?.checked ? '1' : '0',
    });
    if (productId) q.set('product', productId);
    setToast(`Ejecutando instalador (${kind})...`);
    const res = await fetch(`/api/installer/${kind}?${q}`, { method: 'POST' });
    const data = await res.json();
    appendLog(`[installer:${kind}] ${productId || 'ALL'}\n${JSON.stringify(data.results || data, null, 2)}`);
    setToast(data.ok ? `Instalador ${kind} OK` : `Error en instalador (${kind})`);
    refreshStatus();
  }

  $('#btn-inst-refresh')?.addEventListener('click', refreshStatus);
  $('#btn-inst-pkg-all')?.addEventListener('click', () => runAction('package', ''));
  $('#btn-inst-all')?.addEventListener('click', () => runAction('install', ''));
  channelSel.addEventListener('change', refreshStatus);
  document.querySelector('.adm-tab[data-view="installer"]')?.addEventListener('click', refreshStatus);
}
