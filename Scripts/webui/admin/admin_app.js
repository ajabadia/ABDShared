import { mountCanvasViewer } from './admin_canvas.js';
import { escapeHtml, renderMarkdownHtml } from './admin_md.js';
import { installIconHoverPreview } from './icon_preview.js';
import { initInstallerTab } from './admin_installer.js';

const $ = (s) => document.querySelector(s);
const state = { files: [], currentFile: '', lastCanvas: '', auditRows: [], products: [] };

const setToast = (msg) => { $('#adm-toast').textContent = msg; };
const appendLog = (txt) => { $('#adm-log').textContent = `${txt}\n\n${$('#adm-log').textContent}`.slice(0, 12000); };

function switchView(viewId) {
  document.querySelectorAll('.adm-tab, .adm-view').forEach((el) => el.classList.remove('is-active'));
  document.querySelector(`.adm-tab[data-view="${viewId}"]`)?.classList.add('is-active');
  $(`#view-${viewId}`)?.classList.add('is-active');
}

document.querySelectorAll('.adm-tab').forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
$('#adm-theme').onchange = (e) => { document.documentElement.dataset.theme = e.target.value; document.body.dataset.theme = e.target.value; };

function renderVaultTree(files, q = '') {
  const ql = q.trim().toLowerCase();
  const filtered = files.filter((f) => !ql || f.path.toLowerCase().includes(ql));
  const groups = new Map();
  for (const f of filtered) {
    if (!groups.has(f.folder)) groups.set(f.folder, []);
    groups.get(f.folder).push(f);
  }
  const tree = $('#vault-tree');
  tree.textContent = '';
  for (const [folder, items] of groups) {
    const det = document.createElement('details');
    det.className = 'vault-folder';
    det.open = Boolean(ql) || folder === 'root' || folder === 'factory';
    const sum = document.createElement('summary');
    sum.textContent = `${folder} (${items.length})`;
    det.appendChild(sum);
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vault-item${item.path === state.currentFile ? ' is-active' : ''}`;
      btn.textContent = item.ext === 'canvas' ? `[canvas] ${item.name}` : item.name;
      btn.onclick = () => openVaultDoc(item.path, false);
      det.appendChild(btn);
    }
    tree.appendChild(det);
  }
}

async function openVaultDoc(relPath, fromCanvas = false) {
  switchView('vault');
  const r = await fetch(`/api/docs?file=${encodeURIComponent(relPath)}`);
  if (!r.ok) { setToast(`No encontrado: ${relPath}`); return; }
  const d = await r.json();
  state.currentFile = d.file;
  if (d.ext === 'canvas') state.lastCanvas = d.file;
  $('#vault-current').textContent = d.file;
  $('#btn-back-canvas').hidden = !(fromCanvas && state.lastCanvas && d.ext !== 'canvas');
  const body = $('#vault-body');
  if (d.ext === 'canvas') {
    mountCanvasViewer(body, d.content, { onOpenDoc: (fp) => openVaultDoc(fp, true) });
  } else {
    body.innerHTML = renderMarkdownHtml(d.content, d.file, state.files);
    body.querySelectorAll('[data-doc-link]').forEach((a) => {
      a.onclick = (ev) => { ev.preventDefault(); openVaultDoc(a.dataset.docLink, false); };
    });
  }
  renderVaultTree(state.files, $('#vault-filter').value);
}

$('#btn-back-canvas').onclick = () => { if (state.lastCanvas) openVaultDoc(state.lastCanvas, false); };
$('#btn-vault-graph').onclick = () => openVaultDoc('00_GRAFO_ARQUITECTURA.canvas', false);
$('#vault-filter').oninput = () => renderVaultTree(state.files, $('#vault-filter').value);

$('#btn-vault-search').onclick = async () => {
  const q = $('#vault-filter').value.trim();
  if (!q) return renderVaultTree(state.files, '');
  const d = await (await fetch(`/api/docs?q=${encodeURIComponent(q)}`)).json();
  const body = $('#vault-body');
  body.innerHTML = `<h3>Resultados para "${escapeHtml(q)}" (${(d.hits || []).length})</h3>`
    + (d.hits || []).map((h) => `<p><a href="#" data-hit="${escapeHtml(h.path)}"><strong>${escapeHtml(h.path)}</strong></a><br/><span class="adm-muted">${escapeHtml(h.snippet)}</span></p>`).join('');
  body.querySelectorAll('[data-hit]').forEach((a) => { a.onclick = (ev) => { ev.preventDefault(); openVaultDoc(a.dataset.hit, false); }; });
};

$('#btn-docs-check').onclick = async () => {
  setToast('Validando Vault Obsidian...');
  const d = await (await fetch('/api/docs/check', { method: 'POST' })).json();
  const badge = $('#adm-vault-badge');
  badge.textContent = d.ok ? 'Vault: OK' : 'Vault: ERROR';
  badge.className = `badge ${d.ok ? 'b-ok' : 'b-fail'}`;
  appendLog(`[docs:check]\n${d.output}`);
  setToast(d.ok ? 'Vault validado correctamente' : 'docs:check detectó errores');
};

async function loadDoctor() {
  setToast('Ejecutando synth:doctor --all...');
  const d = await (await fetch('/api/doctor')).json();
  const rows = d.rows || [];
  const full = rows.filter((r) => r.score === 100 && r.issues === 0).length;
  const zeroJuce = rows.filter((r) => r.juce === 0).length;
  const issues = rows.reduce((a, r) => a + r.issues, 0);
  const byRepo = new Map(state.products.map((p) => [p.repoName, p]));
  const iconCell = (repo) => {
    const p = byRepo.get(repo);
    if (!p || !p.iconUrl) return '<span class="badge b-fail">FALTA</span>';
    const bCls = p.iconStatus === 'canonical' ? 'b-ok' : 'b-warn';
    const lbl = p.iconStatus === 'canonical' ? 'OK' : 'LEGACY';
    const meta = `${p.repoName} · ${p.archetype} · ${p.iconRel || ''}`;
    return `<span class="adm-icon-cell"><img class="adm-icon-32" src="${escapeHtml(p.iconUrl)}" alt="${escapeHtml(p.displayName)}" tabindex="0" data-preview-icon="${escapeHtml(p.iconUrl)}" data-preview-title="${escapeHtml(p.displayName)}" data-preview-sub="${escapeHtml(p.subtitle || '')}" data-preview-meta="${escapeHtml(meta)}"/><span class="badge ${bCls}">${lbl}</span></span>`;
  };
  $('#doc-kpis').innerHTML = `<span class="badge b-neutral">Productos: ${rows.length}</span><span class="badge b-ok">Al 100%: ${full}</span><span class="badge b-ok">Zero-JUCE: ${zeroJuce}/${rows.length}</span><span class="badge ${issues ? 'b-warn' : 'b-ok'}">Issues: ${issues}</span>`;
  $('#doc-table-wrap').innerHTML = `<table class="adm-table"><thead><tr><th>Icono</th><th>Estado</th><th>Repo</th><th>Score</th><th>Manifest</th><th>JUCE</th><th>Issues</th><th>Acciones</th></tr></thead><tbody>`
    + rows.map((r) => `<tr><td>${iconCell(r.repo)}</td><td><span class="badge b-${escapeHtml(r.status.toLowerCase())}">${escapeHtml(r.status)}</span></td><td><strong>${escapeHtml(r.repo)}</strong></td><td>${r.score}%</td><td>${escapeHtml(r.manifest)}</td><td>${r.juce}</td><td>${r.issues}</td><td><button class="adm-btn" data-act="audit" data-r="${escapeHtml(r.repo)}">Auditar</button> <button class="adm-btn" data-act="cert" data-r="${escapeHtml(r.repo)}">Certificar</button> <button class="adm-btn" data-act="cpp" data-r="${escapeHtml(r.repo)}">C++20</button> <button class="adm-btn" data-act="snap" data-r="${escapeHtml(r.repo)}">ZIP</button></td></tr>`).join('')
    + '</tbody></table>';
  $('#doc-table-wrap').querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => runRepoAction(b.dataset.act, b.dataset.r); });
  setToast('Semáforo actualizado');
}

async function runRepoAction(act, repo) {
  if (act === 'audit') { switchView('audit'); return runAudit(`repo:${repo}`); }
  const url = act === 'snap' ? `/api/snapshot?repo=${encodeURIComponent(repo)}` : `/api/certify?repo=${encodeURIComponent(repo)}&withCpp=${act === 'cpp' ? '1' : '0'}`;
  setToast(`Ejecutando ${act} en ${repo}...`);
  const d = await (await fetch(url, { method: 'POST' })).json();
  appendLog(`[${act}:${repo}]\n${d.output || ''}`);
  setToast(d.ok ? `${act} OK en ${repo}` : `Error en ${act} (${repo})`);
  if (act === 'snap') loadBackups();
}

function renderAuditTable() {
  const q = $('#aud-q').value.trim().toLowerCase();
  const rows = state.auditRows.filter((f) => !q || `${f.repo} ${f.ruleId} ${f.file} ${f.detail}`.toLowerCase().includes(q));
  $('#aud-table-wrap').innerHTML = `<table class="adm-table"><thead><tr><th>Sev</th><th>Repo</th><th>Regla</th><th>Archivo</th><th>Detalle</th></tr></thead><tbody>`
    + rows.slice(0, 200).map((f) => `<tr><td><span class="badge b-${escapeHtml(f.severity)}">${escapeHtml(f.severity.toUpperCase())}</span></td><td>${escapeHtml(f.repo)}</td><td>${escapeHtml(f.ruleId)}</td><td><code>${escapeHtml(f.file)}:${f.line}</code></td><td>${escapeHtml(f.detail)}</td></tr>`).join('')
    + '</tbody></table>';
}

async function runAudit(overrideScope) {
  const scope = overrideScope || $('#aud-scope').value;
  const q = new URLSearchParams({ scope, domain: $('#aud-domain').value, minSeverity: $('#aud-sev').value });
  setToast(`Auditando ${scope}...`);
  const d = await (await fetch(`/api/audit?${q}`)).json();
  state.auditRows = d.findings || [];
  $('#aud-summary').textContent = `Repos: ${d.reposScanned || 0} · Hallazgos: ${d.totalFindings || 0}`;
  renderAuditTable();
  setToast('Auditoría completada');
}

$('#btn-run-doctor').onclick = loadDoctor;
$('#btn-run-audit').onclick = () => runAudit();
$('#aud-q').oninput = renderAuditTable;
$('#btn-save-audit').onclick = async () => {
  const q = new URLSearchParams({ scope: $('#aud-scope').value, domain: $('#aud-domain').value, minSeverity: $('#aud-sev').value });
  const d = await (await fetch(`/api/audit/save?${q}`, { method: 'POST' })).json();
  appendLog(`[audit:save]\n${d.output || ''}`);
  setToast(d.ok ? `Guardado ${d.fileName} en _backups\\` : 'Error guardando informe');
  loadBackups();
};

async function loadBackups() {
  const d = await (await fetch('/api/backups')).json();
  $('#backups-table-wrap').innerHTML = `<table class="adm-table"><thead><tr><th>Archivo</th><th>Tamaño</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>`
    + (d.items || []).slice(0, 80).map((i) => `<tr><td><code>${escapeHtml(i.name)}</code></td><td>${i.sizeMB} MB</td><td>${escapeHtml(i.mtime.slice(0, 19).replace('T', ' '))}</td><td>${i.ext === 'md' ? `<button class="adm-btn" data-bmd="${escapeHtml(i.name)}">Ver .md</button> ` : ''}<a class="adm-btn" href="/api/backups/file?name=${encodeURIComponent(i.name)}&raw=1">Descargar</a></td></tr>`).join('')
    + '</tbody></table>';
  $('#backups-table-wrap').querySelectorAll('[data-bmd]').forEach((b) => {
    b.onclick = async () => {
      const res = await (await fetch(`/api/backups/file?name=${encodeURIComponent(b.dataset.bmd)}`)).json();
      switchView('vault');
      $('#vault-current').textContent = `_backups/${res.name}`;
      $('#btn-back-canvas').hidden = true;
      $('#vault-body').innerHTML = renderMarkdownHtml(res.content, res.name, state.files);
    };
  });
}

$('#btn-refresh-backups').onclick = loadBackups;
$('#btn-create-snap').onclick = () => runRepoAction('snap', $('#snap-repo').value);

async function init() {
  const [docsRes, prodRes] = await Promise.all([fetch('/api/docs'), fetch('/api/products')]);
  state.files = (await docsRes.json()).files || [];
  state.products = (await prodRes.json()).products || [];
  $('#snap-repo').innerHTML = state.products.map((p) => `<option value="${escapeHtml(p.repoName)}">${escapeHtml(p.repoName)}</option>`).join('');
  renderVaultTree(state.files);
  loadBackups();
  if (state.files.some((f) => f.path === '00_MAPA_DOCUMENTACION_OBSIDIAN.md')) openVaultDoc('00_MAPA_DOCUMENTACION_OBSIDIAN.md');
  else if (state.files.length) openVaultDoc(state.files[0].path);
}

installIconHoverPreview();
initInstallerTab({ setToast, appendLog });
init();
