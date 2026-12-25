/**
 * @file web_hub_ui.mjs
 * @brief Renderizado HTML/CSS/JS del lanzador Web Hub de ABDSynths con iconos standalone (< 120 líneas).
 */

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderHubIndexHtml(products) {
  const counts = { canonical: 0, legacy: 0, missing: 0 };
  const cards = products.map((p) => {
    const st = p.iconStatus || 'missing';
    counts[st] = (counts[st] || 0) + 1;
    const status = [p.hasManifest ? 'Manifest v3' : 'Legacy', p.hasDist ? 'Dist OK' : 'Sin dist', p.hasWasm ? 'WASM' : 'Native'].join(' · ');
    const action = p.hasDist
      ? `<a class="hub-btn hub-btn--primary" href="/synth/${encodeURIComponent(p.repoName)}/">Abrir WebUI</a>`
      : `<span class="hub-muted">Sin WebUI/dist</span>`;
    const meta = `${p.repoName} · ${p.archetype} · ${p.iconRel || ''}`;
    const iconBox = p.iconUrl
      ? `<img class="hub-icon" src="${escapeHtml(p.iconUrl)}" alt="${escapeHtml(p.displayName)}" tabindex="0" data-preview-icon="${escapeHtml(p.iconUrl)}" data-preview-title="${escapeHtml(p.displayName)}" data-preview-sub="${escapeHtml(p.subtitle || '')}" data-preview-meta="${escapeHtml(meta)}"/>`
      : `<div class="hub-icon hub-icon--missing" title="Sin icono standalone">SIN<br/>ICONO</div>`;
    const iconBadge = st === 'canonical'
      ? `<span class="hub-ibadge b-ok" title="${escapeHtml(p.iconRel)}">Assets/icons</span>`
      : st === 'legacy'
        ? `<span class="hub-ibadge b-warn" title="${escapeHtml(p.iconRel)}">Legacy: Resources/</span>`
        : `<span class="hub-ibadge b-miss">FALTA ICONO</span>`;
    return `<article class="hub-card" data-repo="${escapeHtml(p.repoName.toLowerCase())}" data-arch="${escapeHtml(p.archetype)}" data-icon="${escapeHtml(st)}">
      ${iconBox}
      <div class="hub-card__body">
        <div class="hub-card__top"><strong>${escapeHtml(p.displayName)}</strong><span class="hub-pill">${escapeHtml(p.archetype)}</span></div>
        <small class="hub-muted">${escapeHtml(p.repoName)} · ${iconBadge}</small>
        <span class="hub-meta">${escapeHtml(status)}</span>
        <div class="hub-card__actions">${action}</div>
      </div>
    </article>`;
  }).join('');

  return `<!doctype html><html lang="es" data-theme="d50-dark"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>ABDSynths Suite Hub</title>
<link rel="stylesheet" href="/shared/Assets/styles/index.css"/>
<style>
  :root{color-scheme:dark}
  body{margin:0;padding:24px;font-family:var(--font-sans,system-ui,sans-serif);background:var(--color-bg-base,#161a20);color:var(--color-text-main,#e6eef6)}
  .hub-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--color-panel-border,#394452);padding-bottom:14px}
  .hub-head h1{margin:0;font-size:1.35rem;letter-spacing:.03em;color:var(--color-text-main,#e6eef6)}
  .hub-nav,.hub-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .hub-btn,.hub-link,select,input{font:inherit;font-size:.86rem;padding:6px 11px;border-radius:6px;border:1px solid var(--color-panel-border,#394452);background:var(--color-panel-surface,#222831);color:var(--color-text-main,#e6eef6);text-decoration:none;cursor:pointer}
  .hub-btn--primary{border-color:var(--color-accent,#5c8ab5);background:var(--color-accent-dim,rgba(92,138,181,.22))}
  .hub-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px}
  .hub-card{display:flex;gap:12px;align-items:flex-start;padding:13px;border-radius:8px;border:1px solid var(--color-panel-border,#394452);background:var(--color-panel-surface,#222831)}
  .hub-card__body{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
  .hub-card__top,.hub-card__actions{display:flex;justify-content:space-between;align-items:center;gap:6px}
  .hub-icon{width:64px;height:64px;flex:0 0 64px;object-fit:contain;border-radius:8px;background:var(--color-bg-base,#161a20);border:1px solid var(--color-panel-border,#394452);padding:4px;cursor:zoom-in;transition:border-color .15s,transform .15s}
  .hub-icon:hover{border-color:var(--color-accent,#5c8ab5);transform:scale(1.06)}
  .hub-icon--missing{display:flex;align-items:center;justify-content:center;text-align:center;font-size:.66rem;font-weight:700;border-style:dashed;color:var(--color-led-active,#e54848)}
  .hub-pill,.hub-ibadge{font-size:.7rem;padding:2px 6px;border-radius:999px;border:1px solid var(--color-panel-border,#394452);color:var(--color-text-muted,#94a3b8)}
  .b-ok{color:#4ade80}.b-warn{color:#fbbf24}.b-miss{color:#f87171}
  .hub-meta,.hub-muted{color:var(--color-text-muted,#94a3b8);font-size:.82rem}
</style></head><body data-theme="d50-dark">
<header class="hub-head">
  <div><h1>ABDSynths Suite Hub</h1><small class="hub-muted">${products.length} productos · ${counts.canonical} Assets/icons · ${counts.legacy} legacy · ${counts.missing} sin icono · COOP/COEP</small></div>
  <nav class="hub-nav">
    <select id="hub-theme" aria-label="Tema"><option value="d50-dark">D-50 Dark</option><option value="ms2000">MS2000</option><option value="juno">Juno</option><option value="cz101">CZ-101</option><option value="d50-light">D-50 Light</option></select>
    <a class="hub-btn hub-btn--primary" href="/admin/">Consola Admin (/admin/)</a>
    <a class="hub-link" href="/shared/demo/gallery.html">UnitKit v3 Gallery</a>
    <a class="hub-link" href="/api/products">JSON API</a>
  </nav>
</header>
<div class="hub-controls" style="margin-bottom:14px">
  <input id="flt-q" type="search" placeholder="Filtrar instrumento..." />
  <select id="flt-arch"><option value="">Todos los arquetipos</option><option value="dedicated_synth">dedicated_synth</option><option value="workstation_host">workstation_host</option><option value="modular_lab">modular_lab</option></select>
  <select id="flt-icon"><option value="">Todos los iconos</option><option value="canonical">Canónico (Assets/icons)</option><option value="legacy">Legacy (Resources/)</option><option value="missing">Sin icono (faltan)</option></select>
</div>
<main id="hub-grid" class="hub-grid">${cards}</main>
<script type="module">
import { installIconHoverPreview } from '/admin/icon_preview.js';
installIconHoverPreview();
const $ = (s) => document.querySelector(s);
$('#hub-theme').onchange = (e) => { document.documentElement.dataset.theme = e.target.value; document.body.dataset.theme = e.target.value; };
function filterCards() {
  const q = $('#flt-q').value.trim().toLowerCase(), a = $('#flt-arch').value, ic = $('#flt-icon').value;
  document.querySelectorAll('.hub-card').forEach((c) => {
    c.style.display = (!q || c.dataset.repo.includes(q)) && (!a || c.dataset.arch === a) && (!ic || c.dataset.icon === ic) ? '' : 'none';
  });
}
$('#flt-q').oninput = filterCards; $('#flt-arch').onchange = filterCards; $('#flt-icon').onchange = filterCards;
</script></body></html>`;
}
