/**
 * @file admin_md.js
 * @brief Renderizador seguro de Markdown GFM + Obsidian (wikilinks, callouts, frontmatter, tablas) (< 160 líneas).
 */

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function resolveWikiTarget(rawTarget, currentFile, allFiles) {
  const clean = String(rawTarget || '').split('#')[0].trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  const baseDir = currentFile && currentFile.includes('/') ? currentFile.slice(0, currentFile.lastIndexOf('/')) : '';
  const joined = clean.startsWith('../') || (!clean.includes('/') && baseDir)
    ? normalizeRelPath(baseDir ? `${baseDir}/${clean}` : clean)
    : normalizeRelPath(clean);
  const candidates = [joined, `${joined}.md`, clean, `${clean}.md`];
  const paths = new Set((allFiles || []).map((f) => f.path));
  for (const c of candidates) {
    if (paths.has(c)) return c;
  }
  const lower = clean.toLowerCase();
  const byName = (allFiles || []).find((f) => {
    const noExt = f.path.replace(/\.(md|canvas)$/i, '').toLowerCase();
    return noExt === lower || f.name.toLowerCase() === lower || f.name.replace(/\.(md|canvas)$/i, '').toLowerCase() === lower;
  });
  return byName ? byName.path : '';
}

function normalizeRelPath(p) {
  const parts = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

function inlineFormat(escapedLine, currentFile, allFiles) {
  let out = escapedLine
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
    const resolved = resolveWikiTarget(target, currentFile, allFiles);
    const label = alias || target.trim();
    return resolved
      ? `<a href="#" data-doc-link="${escapeHtml(resolved)}">${label}</a>`
      : `<span class="adm-muted">[[${label}]]</span>`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    if (/^https?:\/\//i.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
    const resolved = resolveWikiTarget(href, currentFile, allFiles);
    return resolved
      ? `<a href="#" data-doc-link="${escapeHtml(resolved)}">${label}</a>`
      : `<span>${label}</span>`;
  });
  return out;
}

function renderTable(lines, currentFile, allFiles) {
  const parseRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => inlineFormat(escapeHtml(c.trim()), currentFile, allFiles));
  const head = parseRow(lines[0]);
  const body = lines.slice(2).map(parseRow);
  return `<table class="adm-table"><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

export function renderMarkdownHtml(mdText, currentFile, allFiles) {
  let src = String(mdText || '').replace(/\r\n/g, '\n');
  let fmHtml = '';
  const fmMatch = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fmMatch) {
    src = src.slice(fmMatch[0].length);
    const chips = fmMatch[1].split('\n').filter((l) => l.includes(':')).slice(0, 8)
      .map((l) => `<span class="badge b-neutral">${escapeHtml(l.trim())}</span>`).join('');
    if (chips) fmHtml = `<div class="md-fm">${chips}</div>`;
  }
  const blocks = [];
  src = src.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code) => {
    const idx = blocks.length;
    blocks.push(`<pre><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return `\n@@CODE_${idx}@@\n`;
  });
  const lines = src.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^@@CODE_\d+@@$/.test(line.trim())) { out.push(blocks[Number(line.trim().slice(7, -2))]); continue; }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|/.test(lines[i + 1])) {
      const tbl = [line, lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) { tbl.push(lines[i]); i += 1; }
      i -= 1;
      out.push(renderTable(tbl, currentFile, allFiles));
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.+)$/);
    if (h) { out.push(`<h${h[1].length}>${inlineFormat(escapeHtml(h[2]), currentFile, allFiles)}</h${h[1].length}>`); continue; }
    if (/^>\s*\[!([A-Z]+)\]/.test(line)) {
      const call = [line.replace(/^>\s*/, '')];
      while (i + 1 < lines.length && lines[i + 1].startsWith('>')) { i += 1; call.push(lines[i].replace(/^>\s?/, '')); }
      out.push(`<div class="md-callout">${call.map((c) => inlineFormat(escapeHtml(c), currentFile, allFiles)).join('<br/>')}</div>`);
      continue;
    }
    if (/^>\s?/.test(line)) { out.push(`<blockquote class="md-callout">${inlineFormat(escapeHtml(line.replace(/^>\s?/, '')), currentFile, allFiles)}</blockquote>`); continue; }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const txt = lines[i].replace(/^\s*[-*]\s+/, '').replace(/^\[( |x|X)\]\s*/, (_, chk) => (chk === ' ' ? '☐ ' : '☑ '));
        items.push(`<li>${inlineFormat(escapeHtml(txt), currentFile, allFiles)}</li>`);
        i += 1;
      }
      i -= 1;
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (!line.trim()) { out.push(''); continue; }
    out.push(`<p>${inlineFormat(escapeHtml(line), currentFile, allFiles)}</p>`);
  }
  return fmHtml + out.join('\n');
}
