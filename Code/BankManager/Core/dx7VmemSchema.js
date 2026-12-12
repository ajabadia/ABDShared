/**
 * @file dx7VmemSchema.js
 * @brief Decodificador puro para Yamaha DX7 / DX7II VMEM (128 bytes) y mensajes SysEx 0x43.
 */

const LFO_WAVES = ['Triangle', 'Saw Down', 'Saw Up', 'Square', 'Sample & Hold', 'Pitch S&H'];
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = ['-LN', '-EX', '+EX', '+LN'];

function toUint8(raw) {
  if (!raw) return new Uint8Array(0);
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
}

/**
 * Extrae los 128 bytes VMEM de un bloque crudo o mensaje SysEx Yamaha (F0 43 ...).
 * @param {Uint8Array|number[]} rawData
 * @returns {Uint8Array|null}
 */
export function extractDx7VmemPayload(rawData) {
  const bytes = toUint8(rawData);
  if (bytes.length < 128) return null;
  if (bytes[0] !== 0xF0) return bytes.subarray(0, 128);
  const f7 = bytes.indexOf(0xF7, 1);
  const end = f7 > 0 ? f7 : bytes.length;
  // DX7 bulk single (136B = 6B header + 128B VMEM + checksum + F7) or multisample slice
  if (bytes[1] === 0x43 && end >= 134) return bytes.subarray(6, 134);
  if (end - 1 >= 129) return bytes.subarray(end - 129, end - 1);
  return bytes.subarray(0, 128);
}

function readVoiceName(vmem) {
  let out = '';
  for (let i = 118; i < 128; i += 1) {
    const c = vmem[i] & 0x7F;
    if (c >= 0x20 && c <= 0x7E) out += String.fromCharCode(c);
  }
  return out.trim();
}

function decodeOperatorRows(vmem, opNum) {
  const b = (6 - opNum) * 17;
  const sec = `OP${opNum}`;
  const curveByte = vmem[b + 9] || 0;
  const rscAm = vmem[b + 10] || 0;
  const detune = (vmem[b + 11] & 0x0F) - 7;
  const coarseByte = vmem[b + 15] || 0;
  const fixedMode = (coarseByte & 0x01) === 1;
  const coarse = (coarseByte >> 1) & 0x1F;
  const fine = vmem[b + 16] & 0x7F;
  const freqDisplay = fixedMode
    ? `${coarse} (${fine} Hz/step Fixed)`
    : `${coarse === 0 ? 0.5 : coarse}.${String(fine).padStart(2, '0')} Ratio`;

  const row = (id, name, val, disp = String(val)) => ({
    id: `op${opNum}_${id}`, name: `OP${opNum} ${name}`, section: sec,
    value: val, displayValue: disp, editable: false,
  });

  return [
    row('eg_r1', 'EG Rate 1', vmem[b], `${vmem[b]}`),
    row('eg_r2', 'EG Rate 2', vmem[b + 1], `${vmem[b + 1]}`),
    row('eg_r3', 'EG Rate 3', vmem[b + 2], `${vmem[b + 2]}`),
    row('eg_r4', 'EG Rate 4', vmem[b + 3], `${vmem[b + 3]}`),
    row('eg_l1', 'EG Level 1', vmem[b + 4], `${vmem[b + 4]}`),
    row('eg_l2', 'EG Level 2', vmem[b + 5], `${vmem[b + 5]}`),
    row('eg_l3', 'EG Level 3', vmem[b + 6], `${vmem[b + 6]}`),
    row('eg_l4', 'EG Level 4', vmem[b + 7], `${vmem[b + 7]}`),
    row('kbd_brk', 'Kbd Breakpoint', vmem[b + 8], `${vmem[b + 8]}`),
    row('scale_lr', 'Scale Curve L/R', curveByte, `${SCALES[curveByte & 0x03]} / ${SCALES[(curveByte >> 2) & 0x03]}`),
    row('rate_ams', 'Rate Scale / AMS', rscAm, `RS ${rscAm & 0x07} · AMS ${(rscAm >> 3) & 0x03}`),
    row('detune', 'Detune', detune, detune > 0 ? `+${detune}` : `${detune}`),
    row('level', 'Output Level', vmem[b + 14], `${vmem[b + 14]}`),
    row('freq', 'Frequency', coarse, freqDisplay),
  ];
}

/**
 * Decodifica todos los parámetros VMEM de un patch Yamaha DX7 / DX7II.
 * @param {Uint8Array|number[]} rawData
 * @returns {Array<object>}
 */
export function decodeDx7VmemParameters(rawData) {
  const vmem = extractDx7VmemPayload(rawData);
  if (!vmem || vmem.length < 128) return [];
  const rows = [];
  for (let op = 6; op >= 1; op -= 1) rows.push(...decodeOperatorRows(vmem, op));

  const g = 102;
  const add = (id, name, section, val, disp = String(val)) => rows.push({
    id, name, section, value: val, displayValue: disp, editable: false,
  });

  for (let i = 0; i < 4; i += 1) add(`peg_r${i + 1}`, `Pitch EG Rate ${i + 1}`, 'Pitch EG', vmem[g + i]);
  for (let i = 0; i < 4; i += 1) add(`peg_l${i + 1}`, `Pitch EG Level ${i + 1}`, 'Pitch EG', vmem[g + 4 + i]);

  const algo = (vmem[110] & 0x1F) + 1;
  const fbByte = vmem[111] || 0;
  const lfoMeta = vmem[116] || 0;
  const tr = Math.max(0, Math.min(47, vmem[117] & 0x3F));
  const trLabel = `${NOTES[tr % 12]}${Math.floor(tr / 12) + 2}`;

  add('algorithm', 'Algorithm', 'Global', algo, `${algo} / 32`);
  add('feedback', 'Feedback', 'Global', fbByte & 0x07, `${fbByte & 0x07}`);
  add('osc_sync', 'Osc Key Sync', (fbByte >> 3) & 0x01, (fbByte >> 3) & 0x01 ? 'On' : 'Off');
  add('lfo_speed', 'LFO Speed', vmem[112]);
  add('lfo_delay', 'LFO Delay', vmem[113]);
  add('lfo_pmd', 'LFO PM Depth', vmem[114]);
  add('lfo_amd', 'LFO AM Depth', vmem[115]);
  add('lfo_sync', 'LFO Key Sync', lfoMeta & 0x01, lfoMeta & 0x01 ? 'On' : 'Off');
  add('lfo_wave', 'LFO Waveform', (lfoMeta >> 1) & 0x07, LFO_WAVES[(lfoMeta >> 1) & 0x07] || 'Triangle');
  add('pms', 'Pitch Mod Sens', (lfoMeta >> 4) & 0x07);
  add('transpose', 'Transpose', tr, trLabel);
  add('voice_name', 'Voice Name', 'Global', readVoiceName(vmem));
  return rows;
}
