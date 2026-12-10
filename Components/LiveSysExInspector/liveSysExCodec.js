/**
 * @file liveSysExCodec.js
 * @brief Utilidades puras de codificacion, validacion 7-bit y decodificacion SysEx.
 * Strictly < 150 lines. 0 #hex/rgb literals.
 */

export const SYSEX_MAX_DATA_BYTE = 0x7f;

export function toHexByte(byte) {
  return (byte & 0xff).toString(16).padStart(2, '0').toUpperCase();
}

export function validateSysExByte(buffer, index, value) {
  const length = buffer && typeof buffer.length === 'number' ? buffer.length : 0;
  const shown = Number.isInteger(value) ? `0x${toHexByte(value & 0xff)}` : String(value);

  if (length === 0) return { ok: false, index, reason: 'empty-buffer', message: 'Búfer SysEx vacío' };
  if (!Number.isInteger(index) || index < 0 || index >= length) {
    return { ok: false, index, reason: 'out-of-range', message: `Índice ${index} fuera de la trama (0..${length - 1})` };
  }
  if (!Number.isInteger(value)) {
    return { ok: false, index, reason: 'not-integer', message: `«${value}» no es un byte entero` };
  }
  if (index === 0) return { ok: false, index, reason: 'reserved-sof', message: 'El byte 0 es el SOF (F0) y no se edita' };
  if (index === length - 1) return { ok: false, index, reason: 'reserved-eox', message: 'El último byte es el EOX (F7) y no se edita' };
  if (value < 0 || value > SYSEX_MAX_DATA_BYTE) {
    return { ok: false, index, reason: 'not-7bit', message: `${shown} no es un byte de datos MIDI (0x00-0x7F)` };
  }
  return { ok: true, index, value, previous: buffer[index] };
}

export function decodeSysExHeader(buf) {
  if (!buf || buf.length < 2 || buf[0] !== 0xf0) {
    return { valid: false, manufacturer: 'Unknown', deviceId: null, model: null };
  }

  let mfgId = 'Unknown';
  let deviceId = null;
  let model = null;

  if (buf[1] === 0x44) {
    mfgId = 'Casio (0x44)';
    if (buf.length >= 5 && buf[2] === 0x01 && buf[4] === 0x70) model = 'CZ-Series';
  } else if (buf[1] === 0x42) {
    mfgId = 'Korg (0x42)';
    if (buf.length >= 4 && (buf[3] === 0x58 || (buf.length >= 5 && buf[4] === 0x58))) model = 'MS2000';
  } else if (buf[1] === 0x41) {
    mfgId = 'Roland (0x41)';
  } else if (buf[1] === 0x43) {
    mfgId = 'Yamaha (0x43)';
  } else if (buf[1] === 0x00 && buf.length >= 4 && buf[2] === 0x20 && buf[3] === 0x32) {
    mfgId = 'Behringer (0x00 0x20 0x32)';
    model = 'DeepMind';
  } else if (buf[1] === 0x00 && buf.length >= 4 && buf[2] === 0x20 && buf[3] === 0x50) {
    mfgId = 'Hartmann GmbH (0x00 0x20 0x50)';
    model = buf.length >= 5 && buf[4] === 0x01 ? 'Neuron / NeuronVS' : 'Neuron';
    if (buf.length >= 6) deviceId = `0x${toHexByte(buf[5])}`;
  } else if (buf[1] === 0x00 && buf.length >= 4 && buf[2] === 0x20 && buf[3] === 0x33) {
    mfgId = 'Access Music (0x00 0x20 0x33)';
    model = 'Virus B/C';
  }

  if (!deviceId && buf.length >= 3) deviceId = `0x${toHexByte(buf[2])}`;

  return { valid: true, manufacturer: mfgId, deviceId, model, size: buf.length, hasEox: buf[buf.length - 1] === 0xf7 };
}

export function describeSysExByte(byteIdx, val, buffer, meta, describeByteHook) {
  const hex = toHexByte(val);
  if (typeof describeByteHook === 'function') {
    try {
      const desc = describeByteHook(byteIdx, val, buffer);
      if (typeof desc === 'string' && desc.trim().length > 0) return { footer: desc, tooltip: desc };
      if (desc && typeof desc === 'object') {
        const name = desc.name || `Byte ${byteIdx}`;
        const grp = desc.group ? ` [${desc.group}]` : '';
        const detFooter = desc.detail ? ` · ${desc.detail}` : '';
        const detTooltip = desc.detail ? ` (${desc.detail})` : '';
        return {
          footer: `Offset ${byteIdx} (0x${hex}): ${name}${grp}${detFooter}`,
          tooltip: `${name}${grp}${detTooltip}`,
        };
      }
    } catch (_) {
      // Fallback en caso de error en el hook
    }
  }
  const roleText = meta.role === 'sof'
    ? 'Start of Exclusive (F0)'
    : meta.role === 'eox'
      ? 'End of Exclusive (F7)'
      : byteIdx === 1 ? 'Manufacturer ID' : `Data byte (0x${hex})`;
  return {
    footer: `Offset ${byteIdx} [0x${toHexByte(byteIdx)}]: ${roleText}`,
    tooltip: null,
  };
}

export function buildSysExByteMeta(buffer, index) {
  const length = buffer.length;
  if (!Number.isInteger(index) || index < 0 || index >= length) {
    return {
      index, value: null, role: 'none', editable: false, min: 0, max: SYSEX_MAX_DATA_BYTE,
      reason: length === 0 ? 'Búfer vacío' : `Índice fuera de la trama (0..${length - 1})`,
    };
  }
  const value = buffer[index];
  const role = index === 0 ? 'sof' : index === length - 1 ? 'eox' : 'data';
  const corrupt = role === 'data' && value > SYSEX_MAX_DATA_BYTE;
  const reason = role === 'sof'
    ? 'Byte de inicio SOF (F0): estructural'
    : role === 'eox'
      ? 'Byte de fin EOX (F7): estructural'
      : corrupt ? 'El valor actual supera 0x7F; se puede corregir editándolo' : null;
  return { index, value, role, editable: role === 'data', min: 0, max: SYSEX_MAX_DATA_BYTE, reason };
}

export function triggerSysExDownload(buffer, filename, onExport, onFeedback) {
  if (!buffer.length) { onFeedback('Buffer vacío'); return; }
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  if (typeof onExport === 'function') onExport(blob, filename);
  else if (typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  onFeedback(`Exportado ${filename}`);
}

export function writeClipboardText(text, successMsg, onFeedback) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onFeedback(successMsg);
    } catch {
      onFeedback('Error al copiar');
    }
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => onFeedback(successMsg), fallback);
  } else {
    fallback();
  }
}
