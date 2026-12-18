/**
 * ABDShared — Components/SynthEngines/Common/engineBankSeqControls.js
 * Universal bank sequence controls (Load Seq -> Piano Roll, Save .mid, Drag-to-DAW).
 * Strictly < 140 lines. 0 #hex/rgb literals.
 */

import { encodeNotesToMidiBytes } from '../../PianoRoll/pianoRollMidiImport.js';

function midiDataUrl(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x4000) {
    bin += String.fromCharCode(...bytes.subarray(i, Math.min(i + 0x4000, bytes.length)));
  }
  return `data:audio/midi;base64,${btoa(bin)}`;
}

function downloadMidiFallback(bytes, filename) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([bytes], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeMidiFile(seq) {
  const stem = String(seq?.name || seq?.id || 'sequence').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'sequence';
  return `${stem}.mid`;
}

export function mountBankSeqControls(hostEl, bridge, initialLocale = 'en') {
  if (!hostEl) return { sync() {}, setLocale() {}, destroy() {} };
  let locale = initialLocale === 'es' ? 'es' : 'en';
  let seqs = [];

  const wrap = document.createElement('div');
  wrap.className = 'abd-ehb-seq-wrap';
  wrap.hidden = true;

  const sel = document.createElement('select');
  sel.className = 'abd-engine-select abd-ehb-seq-sel';
  sel.hidden = true;

  const loadBtn = document.createElement('button');
  loadBtn.type = 'button';
  loadBtn.className = 'abd-engine-btn';
  loadBtn.dataset.act = 'bank-seq-load';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'abd-engine-btn';
  saveBtn.dataset.act = 'bank-seq-save';

  const dragPill = document.createElement('span');
  dragPill.className = 'abd-engine-btn abd-ehb-seq-drag';
  dragPill.draggable = true;
  dragPill.textContent = 'DRAG .MID';

  wrap.append(sel, loadBtn, saveBtn, dragPill);
  hostEl.prepend(wrap);

  const activeSeq = () => seqs[Number(sel.value) || 0] || seqs[0] || null;
  const bytesOf = (s) => (s?.midiBytes instanceof Uint8Array && s.midiBytes.length > 0)
    ? s.midiBytes
    : encodeNotesToMidiBytes(s?.notes || [], s?.name || 'Sequence', s?.bpm || 120, s?.ppq || 96);

  const applyLabels = () => {
    const es = locale === 'es';
    loadBtn.textContent = es ? 'Cargar Seq' : 'Load Seq';
    loadBtn.title = es ? 'Enviar secuencia al Piano Roll' : 'Send sequence to Piano Roll';
    saveBtn.textContent = es ? 'Guardar .mid' : 'Save .mid';
    saveBtn.title = es ? 'Guardar archivo MIDI (.mid) en disco' : 'Save MIDI file (.mid) to disk';
    dragPill.title = es ? 'Arrastra este .mid hacia tu DAW' : 'Drag this .mid into your DAW';
    sel.setAttribute('aria-label', es ? 'Secuencia del banco' : 'Bank sequence');
  };

  loadBtn.addEventListener('click', () => {
    const s = activeSeq();
    if (s) bridge?.loadBankSequence?.(s);
  });

  saveBtn.addEventListener('click', () => {
    const s = activeSeq();
    if (!s) return;
    if (typeof bridge?.saveBankSequenceMidi === 'function') bridge.saveBankSequenceMidi(s);
    else downloadMidiFallback(bytesOf(s), safeMidiFile(s));
  });

  dragPill.addEventListener('dragstart', (ev) => {
    const s = activeSeq();
    if (!s || !ev.dataTransfer || typeof btoa !== 'function') return;
    const filename = safeMidiFile(s);
    const url = midiDataUrl(bytesOf(s));
    ev.dataTransfer.setData('DownloadURL', `audio/midi:${filename}:${url}`);
    ev.dataTransfer.setData('text/uri-list', url);
    ev.dataTransfer.effectAllowed = 'copy';
  });

  const sync = () => {
    const list = bridge?.getBankSequences?.();
    seqs = Array.isArray(list) ? list : [];
    wrap.hidden = seqs.length === 0;
    if (seqs.length === 0) return;
    const prev = sel.value;
    sel.replaceChildren(...seqs.map((s, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = s.name || `Seq ${i + 1}`;
      return o;
    }));
    sel.hidden = seqs.length <= 1;
    if (prev && Number(prev) < seqs.length) sel.value = prev;
  };

  applyLabels();
  sync();
  return {
    sync,
    setLocale(loc) { locale = loc === 'es' ? 'es' : 'en'; applyLabels(); },
    destroy() { wrap.remove(); },
  };
}
