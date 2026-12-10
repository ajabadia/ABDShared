/**
 * @file patchBulk.js
 * @brief Renombrado masivo con plantillas y export/import de nombres via CSV (modulo puro).
 */

const CSV_PLACEHOLDERS = ['{name}', '{index}', '{address}', '{model}', '{bank}'];

/**
 * Sustituye los placeholders de la plantilla con los datos del patch.
 */
export function applyRenameTemplate(template, ctx) {
  const { name = '', index = 0, contract = null, bankName = '' } = ctx || {};
  const address = contract && typeof contract.getProgramAddress === 'function'
    ? contract.getProgramAddress(index)
    : String(index + 1);
  const model = contract?.displayName || '';

  return String(template || '')
    .replace(/\{name\}/g, name)
    .replace(/\{index\}/g, String(index + 1))
    .replace(/\{address\}/g, address)
    .replace(/\{model\}/g, model)
    .replace(/\{bank\}/g, bankName);
}

/**
 * Comprueba si la plantilla es valida para N patches.
 */
export function validateRenameTemplate(template, count) {
  const t = (template || '').trim();
  if (!t) return { valid: false, reason: 'Empty template' };
  if (count > 1 && !CSV_PLACEHOLDERS.some((p) => t.includes(p))) {
    return { valid: false, reason: `Template contains no placeholders: ${count} patches would receive the same name` };
  }
  return { valid: true };
}

function escapeCsv(value) {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Serializa patches a CSV de nombres.
 */
export function patchesToCsv(rows) {
  const header = 'bankId,bankName,index,name,address';
  const lines = rows.map((r) => {
    const address = r.contract && typeof r.contract.getProgramAddress === 'function'
      ? r.contract.getProgramAddress(r.index)
      : '';
    return [r.bankId, r.bankName, r.index, r.name, address]
      .map(escapeCsv)
      .join(',');
  });
  return [header, ...lines].join('\n');
}

/**
 * Divide una linea CSV respetando comillas dobles.
 */
export function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { current += '"'; i++; }
        else inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return inQuotes ? null : fields;
}

/**
 * Parsea un CSV de nombres tolerante en cabecera.
 */
export function parseNamesCsv(text) {
  const errors = [];
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return { rows: [], errors: ['Empty CSV'] };

  const header = parseCsvLine(lines[0]);
  if (!header) return { rows: [], errors: ['Unreadable header (unclosed quotes)'] };

  const col = {};
  header.forEach((name, i) => { col[name.trim().toLowerCase()] = i; });

  const required = ['bankid', 'index', 'name'];
  const missing = required.filter((k) => !(k in col));
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [`Cabecera incompleta. Faltan: ${missing.join(', ')} (necesarias: bankId, index, name)`],
    };
  }

  const get = (row, key) => (key in col && row[col[key]] !== undefined ? row[col[key]] : '');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const parsed = parseCsvLine(lines[i]);
    if (!parsed) {
      errors.push(`Linea ${i + 1}: skipped (unclosed quotes)`);
      continue;
    }
    const bankId = get(parsed, 'bankid');
    const index = parseInt(get(parsed, 'index'), 10);
    if (!bankId || Number.isNaN(index)) {
      errors.push(`Linea ${i + 1}: skipped (invalid bankId or index)`);
      continue;
    }
    rows.push({ bankId, bankName: get(parsed, 'bankname'), index, name: get(parsed, 'name') });
  }
  return { rows, errors };
}

function isEmptyMergeSlot(p) {
  const name = String(p?.name || '').trim();
  return !p || !name || /^init(\b|\s|$)/i.test(name) || /^empty$/i.test(name);
}

/**
 * Planifica copiar, mover o mezclar presets seleccionados hacia un banco destino.
 */
export function planBankTransfer({
  sourcePresets = [],
  targetPresets = [],
  selectedIndices = null,
  mode = 'copy',
  targetOffset = 0,
  capacity = 128,
} = {}) {
  const useIndices = Array.isArray(selectedIndices) && selectedIndices.length
    ? selectedIndices
    : sourcePresets.map((p, i) => (Number.isFinite(Number(p?.index)) ? Number(p.index) : i));
  const srcByIdx = new Map(sourcePresets.map((p, i) => [Number.isFinite(Number(p?.index)) ? Number(p.index) : i, p]));
  const selected = useIndices.map((idx) => ({ origIdx: idx, preset: srcByIdx.get(idx) })).filter((x) => x.preset);

  const targetUpdates = [];
  const sourceClears = [];
  let skipped = 0;
  let cursor = Math.max(0, Number(targetOffset) || 0);

  for (const item of selected) {
    if (mode === 'merge') {
      if (isEmptyMergeSlot(item.preset)) { skipped += 1; continue; }
      while (cursor < capacity && targetPresets[cursor] && !isEmptyMergeSlot(targetPresets[cursor])) cursor += 1;
      if (cursor >= capacity) { skipped += 1; continue; }
      targetUpdates.push({ slotIdx: cursor, oldPreset: targetPresets[cursor] || null, nextPreset: item.preset });
      cursor += 1;
      continue;
    }
    if (cursor >= capacity) { skipped += 1; continue; }
    targetUpdates.push({ slotIdx: cursor, oldPreset: targetPresets[cursor] || null, nextPreset: item.preset });
    if (mode === 'move') sourceClears.push({ slotIdx: item.origIdx, oldPreset: item.preset });
    cursor += 1;
  }
  return { targetUpdates, sourceClears, skipped };
}
