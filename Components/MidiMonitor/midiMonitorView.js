/**
 * ABDShared -- Components/MidiMonitor/midiMonitorView.js
 * Tokenized HTML builders and ES/EN labels for MidiMonitorModal. Strictly < 120 lines.
 */

import { formatTimestamp } from './midiMonitorDecoder.js';

export const MMON_TEXT = {
  es: {
    title: 'MONITOR MIDI EN VIVO', close: 'Cerrar (Esc)', pause: 'PAUSA', live: 'EN VIVO',
    clear: 'LIMPIAR', copy: 'COPIAR', copied: 'COPIADO', exportTxt: '.TXT', exportJson: '.JSON',
    empty: 'Sin eventos MIDI todavía. Toca el teclado o envía MIDI.',
    chAll: 'CH ALL', dir: 'DIR', type: 'TIPO', ch: 'CH', data: 'MENSAJE', hex: 'HEX', time: 'TIEMPO',
  },
  en: {
    title: 'LIVE MIDI MONITOR', close: 'Close (Esc)', pause: 'PAUSED', live: 'LIVE',
    clear: 'CLEAR', copy: 'COPY', copied: 'COPIED', exportTxt: '.TXT', exportJson: '.JSON',
    empty: 'No MIDI events yet. Play the keyboard or send MIDI.',
    chAll: 'CH ALL', dir: 'DIR', type: 'TYPE', ch: 'CH', data: 'MESSAGE', hex: 'HEX', time: 'TIME',
  },
};

const CATS = [['note', 'NOTE'], ['cc', 'CC/PC'], ['expr', 'PB/AT'], ['sysex', 'SYSEX'], ['clock', 'CLK']];
const DIRS = ['all', 'in', 'out', 'int'];

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mmonText(locale, key) {
  return (MMON_TEXT[locale] || MMON_TEXT.es)[key] || key;
}

export function buildMonitorShellSlots(locale, { dirFilter, cats, maxEntries }) {
  const t = (k) => mmonText(locale, k);
  const subbar = `<div class="abd-mmon-toolbar">
    <div class="abd-mmon-group" data-mmon-dirs>
      ${DIRS.map((d) => `<button type="button" class="abd-mmon-pill${d === dirFilter ? ' is-active' : ''}" data-mmon-dir="${d}">${d.toUpperCase()}</button>`).join('')}
    </div>
    <div class="abd-mmon-group" data-mmon-cats>
      ${CATS.map(([id, lbl]) => `<button type="button" class="abd-mmon-pill${cats.has(id) ? ' is-active' : ''}" data-mmon-cat="${id}">${lbl}</button>`).join('')}
    </div>
    <div class="abd-mmon-group">
      <button type="button" class="abd-mmon-pill" data-mmon-ch-dec>◀</button>
      <span class="abd-mmon-ch" data-mmon-ch-lbl>${t('chAll')}</span>
      <button type="button" class="abd-mmon-pill" data-mmon-ch-inc>▶</button>
    </div>
  </div>`;
  const actions = `<button type="button" class="abd-mmon-btn is-live" data-mmon-act="pause">${t('live')}</button>
    <button type="button" class="abd-mmon-btn" data-mmon-act="clear">${t('clear')}</button>
    <button type="button" class="abd-mmon-btn" data-mmon-act="copy">${t('copy')}</button>
    <button type="button" class="abd-mmon-btn" data-mmon-act="export-txt">${t('exportTxt')}</button>
    <button type="button" class="abd-mmon-btn" data-mmon-act="export-json">${t('exportJson')}</button>`;
  const content = `<div class="abd-mmon-wrap">
    <div class="abd-mmon-head-row"><span data-mmon-col="time">${t('time')}</span><span data-mmon-col="dir">${t('dir')}</span><span data-mmon-col="ch">${t('ch')}</span><span data-mmon-col="type">${t('type')}</span><span data-mmon-col="data">${t('data')}</span><span data-mmon-col="hex">${t('hex')}</span></div>
    <div class="abd-mmon-list" data-mmon-list></div>
  </div>`;
  const footer = `<div class="abd-mmon-footer">
    <span class="abd-mmon-stat" data-mmon-stats>RX 0 · TX/INT 0 · 0/${maxEntries} · 0 ev/s</span>
    <span class="abd-mmon-stat" data-mmon-ports>WebMIDI: —</span>
  </div>`;
  return { subbar, actions, content, footer };
}

export function renderMonitorRowsHtml(rows, originMs, emptyText) {
  if (!rows.length) return `<div class="abd-mmon-empty">${escHtml(emptyText)}</div>`;
  return rows.map((e) => `<div class="abd-mmon-row abd-mmon-row--${e.category}">
    <span class="abd-mmon-ts">${formatTimestamp(e.tsMs, originMs)}</span>
    <span class="abd-mmon-dir abd-mmon-dir--${e.dir}">${e.dir.toUpperCase()}</span>
    <span class="abd-mmon-chcell">${e.ch ? String(e.ch).padStart(2, '0') : '--'}</span>
    <span class="abd-mmon-type">${escHtml(e.type)}</span>
    <span class="abd-mmon-sum">${escHtml(e.summary)}</span>
    <span class="abd-mmon-hex">${escHtml(e.hex)}</span>
  </div>`).join('');
}
