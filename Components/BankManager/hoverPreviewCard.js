/**
 * @file hoverPreviewCard.js
 * @brief Popup flotante (Popover API) con ficha completa al pasar el ratón por un banco o patch.
 */

import { escAttr, escHtml } from '../../Utils/escape.js';
import { BANK_ICONS } from '../bank/bankIcons.js';

const SHOW_DELAY_MS = 240;

function formatBytes(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '';
  if (v < 1024) return `${v} B`;
  if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
  return `${(v / 1048576).toFixed(1)} MB`;
}

function resolveBankCover(bank, view) {
  if (!bank) return '';
  if (bank.coverDataUrl) return bank.coverDataUrl;
  if (bank.libraryCoverDataUrl) return bank.libraryCoverDataUrl;
  const cat = (view.options?.modelCatalog || []).find((m) => m?.modelId === bank.modelId);
  return cat?.modelCoverUrl || view.options?.modelCoverUrl || '';
}

function buildBankCardHtml(bank, view) {
  const L = view.L || {};
  const cover = resolveBankCover(bank, view);
  const coverHtml = cover
    ? `<img class="abd-ubm-hover-img" src="${escAttr(cover)}" alt="${escAttr(bank.name || '')}" />`
    : `<span class="abd-ubm-hover-icon">${BANK_ICONS.database}</span>`;
  const count = Number(bank.presetCount) || (Array.isArray(bank.presets) ? bank.presets.length : 0);
  const countTxt = count > 0 ? `${count} ${L.presetsCount || 'presets'}` : '';
  const sizeTxt = formatBytes(bank.sizeBytes);
  const fmt = bank.presetFormat === 'native' ? 'NATIVE PRO' : (bank.presetFormat === 'sysex' ? 'SYSEX' : '');
  const metaParts = [bank.brand, bank.modelName || bank.modelId, bank.libraryName, L[bank.origin] || bank.origin].filter(Boolean);
  const badges = [
    ...(fmt ? [`<span class="abd-ubm-tag is-pro">${escHtml(fmt)}</span>`] : []),
    ...(countTxt ? [`<span class="abd-ubm-tag">${escHtml(countTxt)}</span>`] : []),
    ...(sizeTxt ? [`<span class="abd-ubm-tag">${escHtml(sizeTxt)}</span>`] : []),
    ...(bank.tags || []).slice(0, 6).map((t) => `<span class="abd-ubm-tag">${escHtml(t)}</span>`),
  ].join('');
  const authorLine = bank.author ? `<div class="abd-ubm-hover-row"><span>${escHtml(L.author || 'Autor')}:</span><strong>${escHtml(bank.author)}</strong></div>` : '';
  const descLine = bank.description ? `<p class="abd-ubm-hover-desc">${escHtml(bank.description)}</p>` : '';
  const pathLine = bank.relPath ? `<div class="abd-ubm-hover-path">${escHtml(bank.relPath)}</div>` : '';
  return `
    <div class="abd-ubm-hover-head">
      <div class="abd-ubm-hover-cover">${coverHtml}</div>
      <div class="abd-ubm-hover-titles">
        <strong class="abd-ubm-hover-title">${escHtml(bank.name || '')}</strong>
        ${metaParts.length ? `<div class="abd-ubm-hover-sub">${escHtml(metaParts.join(' · '))}</div>` : ''}
      </div>
    </div>
    ${authorLine}${descLine}
    ${badges ? `<div class="abd-ubm-hover-tags">${badges}</div>` : ''}
    ${pathLine}`;
}

function buildPresetCardHtml(preset, slotIdx, bank, view) {
  const L = view.L || {};
  const cover = resolveBankCover(bank, view);
  const coverHtml = cover
    ? `<img class="abd-ubm-hover-img" src="${escAttr(cover)}" alt="${escAttr(bank?.name || '')}" />`
    : `<span class="abd-ubm-hover-icon">${BANK_ICONS.database}</span>`;
  const label = preset.slotLabel || String(slotIdx + 1).padStart(3, '0');
  const name = preset.name || `#${label}`;
  const cat = String(preset.category || '').trim();
  const author = preset.author || preset.patchData?.author || bank?.author || '';
  const notes = preset.notes || preset.patchData?.notes || preset.description || '';
  const tags = Array.isArray(preset.tags) ? preset.tags : (Array.isArray(preset.patchData?.tags) ? preset.patchData.tags : []);
  const bytes = Number(preset.byteLength || preset.rawBytes?.length || 0);
  const badges = [
    ...(cat ? [`<span class="abd-ubm-tag is-pro">${escHtml(cat)}</span>`] : []),
    ...(preset.isDrum ? [`<span class="abd-ubm-tag">Drum Kit</span>`] : []),
    ...(bytes > 0 ? [`<span class="abd-ubm-tag">${bytes} B</span>`] : []),
    ...tags.slice(0, 6).map((t) => `<span class="abd-ubm-tag">${escHtml(t)}</span>`),
  ].join('');
  const bankSub = bank ? `${bank.name || ''}${bank.modelName ? ` · ${bank.modelName}` : ''}` : '';
  const authorLine = author ? `<div class="abd-ubm-hover-row"><span>${escHtml(L.author || 'Autor')}:</span><strong>${escHtml(author)}</strong></div>` : '';
  const notesLine = notes ? `<p class="abd-ubm-hover-desc">${escHtml(notes)}</p>` : '';
  return `
    <div class="abd-ubm-hover-head">
      <div class="abd-ubm-hover-cover is-sm">${coverHtml}</div>
      <div class="abd-ubm-hover-titles">
        <strong class="abd-ubm-hover-title"><span class="abd-ubm-hover-slot">${escHtml(label)}</span> ${escHtml(name)}</strong>
        ${bankSub ? `<div class="abd-ubm-hover-sub">${escHtml(bankSub)}</div>` : ''}
      </div>
    </div>
    ${authorLine}${notesLine}
    ${badges ? `<div class="abd-ubm-hover-tags">${badges}</div>` : ''}`;
}

export function bindHoverPreviewCard(view) {
  if (typeof document === 'undefined' || !view?.el) return () => {};
  const { el } = view;
  const card = document.createElement('div');
  card.className = 'abd-ubm-hover-card';
  card.setAttribute('role', 'tooltip');
  card.hidden = true;
  document.body.appendChild(card);

  let timer = null;
  let activeKey = '';
  let visible = false;

  const hide = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    activeKey = '';
    if (!visible) return;
    visible = false;
    try { if (typeof card.hidePopover === 'function') card.hidePopover(); } catch { /* ignore */ }
    card.hidden = true;
  };

  const positionCard = (anchorRect) => {
    const pad = 10;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const r = card.getBoundingClientRect();
    let left = anchorRect.right + pad;
    if (left + r.width > vw - pad) left = anchorRect.left - r.width - pad;
    if (left < pad) left = Math.max(pad, Math.min(vw - r.width - pad, anchorRect.left));
    let top = anchorRect.top;
    if (top + r.height > vh - pad) top = vh - r.height - pad;
    if (top < pad) top = pad;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  };

  const show = (html, anchorEl) => {
    if (!anchorEl?.isConnected) return;
    card.innerHTML = html;
    card.hidden = false;
    visible = true;
    if (typeof card.showPopover === 'function') {
      try {
        card.setAttribute('popover', 'manual');
        if (!card.matches(':popover-open')) card.showPopover();
      } catch { /* fallback to fixed z-index */ }
    }
    positionCard(anchorEl.getBoundingClientRect());
  };

  const resolveTarget = (target) => {
    const bankEl = target?.closest?.('.abd-ubm-bank-row, .abd-ubm-tree-bank, .abd-ubm-bank-card');
    if (bankEl && el.contains(bankEl)) {
      const rel = bankEl.dataset.rel;
      const bank = view.state.banks.find((b) => b.relPath === rel);
      if (bank) return { key: `b:${rel}`, anchor: bankEl, build: () => buildBankCardHtml(bank, view) };
    }
    const presetEl = target?.closest?.('.abd-ubm-preset-row');
    if (presetEl && el.contains(presetEl)) {
      const idx = Number(presetEl.dataset.presetIdx);
      const bank = view.getSelectedBank?.();
      const preset = view.state.presets.find((p, i) => Number(p?.index ?? i) === idx) || view.state.presets[idx];
      if (preset) return { key: `p:${bank?.relPath || ''}:${idx}`, anchor: presetEl, build: () => buildPresetCardHtml(preset, idx, bank, view) };
    }
    return null;
  };

  const onMove = (e) => {
    if (e.buttons) { hide(); return; }
    const hit = resolveTarget(e.target);
    if (!hit) { hide(); return; }
    if (hit.key === activeKey) return;
    activeKey = hit.key;
    if (timer) { clearTimeout(timer); timer = null; }
    if (visible) { show(hit.build(), hit.anchor); return; }
    timer = setTimeout(() => { timer = null; if (activeKey === hit.key) show(hit.build(), hit.anchor); }, SHOW_DELAY_MS);
  };

  const onLeave = () => hide();
  const onDown = () => hide();
  const onScroll = () => hide();
  const onKey = () => hide();

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('pointerdown', onDown, true);
  el.addEventListener('scroll', onScroll, true);
  window.addEventListener('keydown', onKey);

  return () => {
    hide();
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
    el.removeEventListener('pointerdown', onDown, true);
    el.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('keydown', onKey);
    card.remove();
  };
}
