/**
 * @file hardwareSpecsModal.js
 * @brief Modal agnóstica de especificaciones técnicas leídas desde cada ModelContract.
 */

import { createModalDialog } from '../WebFrame/ModalDialog.js';
import { escAttr, escHtml } from '../../Utils/escape.js';

export function getHardwareSpec(contract) {
  return contract?.hardwareSpecs || null;
}

const TXT = {
  en: {
    title: 'Hardware Specifications', basic: 'Basic Information', keys: 'Keyboard & Display',
    conn: 'Connections', feat: 'Features', phys: 'Physical', notes: 'Notes', links: 'Links',
    empty: 'No extended specification declared in this equipment contract.',
  },
  es: {
    title: 'Especificaciones Técnicas', basic: 'Información Básica', keys: 'Teclado y Pantalla',
    conn: 'Conectividad', feat: 'Características', phys: 'Físico', notes: 'Notas', links: 'Enlaces',
    empty: 'Sin ficha técnica ampliada declarada en el contrato de este equipo.',
  },
};

function field(label, value) {
  if (value === null || value === undefined || value === '') return '';
  const str = Array.isArray(value) ? value.join(', ') : String(value);
  return `<div class="abd-ubm-spec-row"><span class="abd-ubm-spec-label">${escHtml(label)}</span><strong>${escHtml(str)}</strong></div>`;
}

function section(title, rowsHtml) {
  return rowsHtml ? `<div class="abd-ubm-ds-col"><div class="abd-ubm-ds-section-title">${escHtml(title)}</div>${rowsHtml}</div>` : '';
}

export function openHardwareSpecsModal({ modelId, contract = null, spec = null, locale = 'en' } = {}) {
  const T = TXT[locale === 'es' ? 'es' : 'en'];
  const s = spec || getHardwareSpec(contract) || {};
  const c = contract || {};
  const titleName = [s.manufacturer || c.manufacturer, s.model || c.displayName || modelId].filter(Boolean).join(' ');

  const dlg = createModalDialog({
    id: `abd-hw-specs-${Date.now()}`,
    badge: 'SPECS',
    title: `${T.title}: ${titleName || ''}`,
    size: 'lg',
    mode: 'modal',
    closedby: 'any',
    closeLabel: locale === 'es' ? 'Cerrar' : 'Close',
    onClose: () => dlg.destroy(),
  });

  const capStr = s.voices || (c.bankCapacity ? `${c.bankCapacity} patches (${c.programsPerBank || '?'}/bank)` : '');
  const basic = [
    field('Manufacturer', s.manufacturer || c.manufacturer),
    field('Model', s.model || c.displayName || modelId),
    field('Year', s.year),
    field('Type', s.type),
    field('Synthesis', s.synthesis),
    field('Polyphony', s.polyphony ? `${s.polyphony} voices` : ''),
    field('Programs', capStr),
    field('Oscillators', s.oscillators),
  ].join('');
  const keys = [field('Keyboard', s.keyboard), field('Display', s.display)].join('');
  const conn = [field('MIDI', s.midi), field('Audio', s.audio), field('Connections', s.connections)].join('');
  const feat = [
    field('Effects', s.effects), field('Arpeggiator', s.arpeggiator),
    field('Sequencer', s.sequencer), field('Mod Matrix', s.modMatrix),
  ].join('');
  const phys = [
    field('Dimensions', s.dimensions), field('Weight', s.weight),
    field('Power', s.power), field('Firmware', s.firmware),
  ].join('');

  const links = s.links ? Object.entries(s.links).filter(([, u]) => u) : [];
  const linksHtml = links.length
    ? `<div class="abd-ubm-chips">${links.map(([k, u]) => `<a class="abd-ubm-btn" href="${escAttr(u)}" target="_blank" rel="noopener">${escHtml(k)}</a>`).join('')}</div>`
    : '';
  const notesSec = (s.notes || linksHtml)
    ? `<div class="abd-ubm-ds-col"><div class="abd-ubm-ds-section-title">${escHtml(T.notes)}</div>${s.notes ? `<p class="abd-ubm-spec-notes">${escHtml(s.notes)}</p>` : ''}${linksHtml}</div>`
    : '';

  const body = [section(T.basic, basic), section(T.keys, keys), section(T.conn, conn), section(T.feat, feat), section(T.phys, phys), notesSec].filter(Boolean).join('');
  dlg.body.innerHTML = body ? `<div class="abd-ubm-spec-grid">${body}</div>` : `<div class="abd-ubm-empty">${escHtml(T.empty)}</div>`;
  dlg.open();
  return dlg;
}
