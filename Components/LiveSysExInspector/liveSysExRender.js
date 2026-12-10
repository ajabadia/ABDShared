/**
 * @file liveSysExRender.js
 * @brief Renderizado DOM de la barra de metadatos y la rejilla hex/ASCII de LiveSysExInspector.
 * Strictly < 150 lines. 0 #hex/rgb literals.
 */

import { decodeSysExHeader, describeSysExByte, toHexByte } from './liveSysExCodec.js';

function appendMetaItem(metaEl, labelText, valueText) {
  const item = document.createElement('div');
  item.className = 'sysex-inspector__meta-item';
  const lbl = document.createElement('span');
  lbl.className = 'sysex-inspector__meta-label';
  lbl.textContent = `${labelText}:`;
  const val = document.createElement('span');
  val.className = 'sysex-inspector__meta-val';
  val.textContent = valueText;
  item.append(lbl, ' ', val);
  metaEl.appendChild(item);
}

export function renderSysExMeta(metaEl, buffer) {
  if (!metaEl) return;
  metaEl.replaceChildren();
  const header = decodeSysExHeader(buffer);
  if (!header.valid) {
    const lbl = document.createElement('span');
    lbl.className = 'sysex-inspector__meta-label';
    lbl.textContent = 'Trama no reconocida o vacía';
    metaEl.appendChild(lbl);
    return;
  }
  appendMetaItem(metaEl, 'Mfg', header.manufacturer);
  appendMetaItem(metaEl, 'Dev', header.deviceId || '--');
  if (header.model) appendMetaItem(metaEl, 'Model', header.model);
  appendMetaItem(metaEl, 'EOX', header.hasEox ? 'F7 (OK)' : 'Missing');
}

export function renderSysExDiffBadge(diffBadgeEl, diffMode, snapshotA, buffer) {
  if (!diffBadgeEl) return;
  if (!diffMode || !snapshotA) {
    diffBadgeEl.style.display = 'none';
    return;
  }
  const len = buffer.length;
  const maxCmp = Math.max(len, snapshotA.length);
  let diffCount = 0;
  for (let i = 0; i < maxCmp; ++i) {
    if (i >= len || i >= snapshotA.length || buffer[i] !== snapshotA[i]) diffCount++;
  }
  diffBadgeEl.textContent = `Δ ${diffCount} B`;
  diffBadgeEl.style.display = 'inline-flex';
}

function buildByteSpan(byteIdx, val, len, inspector) {
  const span = document.createElement('span');
  span.className = 'sysex-byte';
  span.textContent = toHexByte(val);
  span.dataset.offset = byteIdx;

  if (byteIdx === 0 && val === 0xf0) span.classList.add('sysex-byte--sof');
  else if (byteIdx === len - 1 && val === 0xf7) span.classList.add('sysex-byte--eof');
  else if (byteIdx === 1) span.classList.add('sysex-byte--mfg');

  const meta = inspector.getByteMeta(byteIdx);
  const desc = describeSysExByte(byteIdx, val, inspector.buffer, meta, inspector.options.describeByte);

  if (meta.editable) {
    span.classList.add('sysex-byte--editable');
    span.setAttribute('role', 'button');
    span.setAttribute('tabindex', '0');
    span.setAttribute('aria-label', `Byte ${byteIdx}, ${toHexByte(val)}, editable`);
    span.title = desc.tooltip || `Clic o Enter para editar el byte ${byteIdx} (00-7F)`;
  } else {
    span.classList.add('sysex-byte--locked');
    span.setAttribute('aria-disabled', 'true');
    if (desc.tooltip) span.title = desc.tooltip;
    else if (meta.reason) span.title = meta.reason;
  }

  if (inspector.mutatedIndices.has(byteIdx)) span.classList.add('sysex-byte--mutated');

  if (inspector.diffMode && inspector.snapshotA) {
    const valA = inspector.snapshotA[byteIdx];
    if (valA !== undefined && val !== valA) {
      span.classList.add('sysex-byte--diff');
      span.title =
        `Offset ${byteIdx}: A (0x${toHexByte(valA)}) → B (0x${toHexByte(val)})` +
        (meta.editable ? ' · Clic o Enter para editar' : '');
    }
  }
  return span;
}

export function renderSysExBody(inspector) {
  const { bodyEl, buffer } = inspector;
  if (!bodyEl) return;
  bodyEl.replaceChildren();

  const len = buffer.length;
  if (len === 0) {
    const empty = document.createElement('div');
    empty.style.color = 'var(--sysex-text-muted)';
    empty.style.padding = '20px';
    empty.style.textAlign = 'center';
    empty.textContent = 'Búfer SysEx vacío — mueve un parámetro para inspeccionar datos en vivo.';
    bodyEl.appendChild(empty);
    return;
  }

  const table = document.createElement('table');
  table.className = 'sysex-table';
  const bpr = inspector.options.bytesPerRow;

  for (let offset = 0; offset < len; offset += bpr) {
    const row = document.createElement('tr');
    row.className = 'sysex-row';

    const tdOffset = document.createElement('td');
    tdOffset.className = 'sysex-offset';
    tdOffset.textContent = offset.toString(16).padStart(4, '0').toUpperCase();
    row.appendChild(tdOffset);

    const tdHex = document.createElement('td');
    tdHex.className = 'sysex-hex-col';
    let asciiChunk = '';

    for (let i = 0; i < bpr; ++i) {
      const byteIdx = offset + i;
      if (byteIdx < len) {
        const val = buffer[byteIdx];
        tdHex.appendChild(buildByteSpan(byteIdx, val, len, inspector));
        asciiChunk += val >= 32 && val <= 126 ? String.fromCharCode(val) : '.';
      } else {
        const emptySpan = document.createElement('span');
        emptySpan.className = 'sysex-byte';
        emptySpan.style.opacity = '0';
        emptySpan.textContent = '  ';
        tdHex.appendChild(emptySpan);
      }
    }

    const tdAscii = document.createElement('td');
    tdAscii.className = 'sysex-ascii-col';
    tdAscii.textContent = asciiChunk;
    row.append(tdHex, tdAscii);
    table.appendChild(row);
  }
  bodyEl.appendChild(table);
}
