/**
 * ABDShared — Components/SynthEngines/Mc303/mc303DrumMapHelpers.js
 * Pad edit detection and DOM event binding for Mc303DrumMapView.
 */

import { MC303_DRUM_PAD_DEFAULTS } from './mc303ParamSpecs.js';

export function isMc303PadEdited(bridge, note, fields) {
  const st = bridge?.getState?.() || {};
  return fields.some((f) => {
    const k = `drum.${note}.${f}`;
    const raw = st[k] ?? bridge?.getParam?.(k);
    if (raw === undefined || !Number.isFinite(Number(raw))) return false;
    return Math.abs(Number(raw) - MC303_DRUM_PAD_DEFAULTS[f]) > 0.01;
  });
}

export function bindMc303DrumMapEvents(view, actionsEl, grid) {
  actionsEl.querySelectorAll('[data-pad-filter]').forEach((b) => b.addEventListener('click', () => {
    view.padFilter = b.dataset.padFilter; view.render();
  }));
  actionsEl.querySelector('[data-act="midi-auto"]')?.addEventListener('click', (e) => {
    view.midiAuto = !view.midiAuto; e.currentTarget.setAttribute('aria-pressed', String(view.midiAuto));
  });
  actionsEl.querySelector('[data-act="audition-pad"]')?.addEventListener('click', (e) => {
    view.auditionOnSelect = !view.auditionOnSelect; e.currentTarget.setAttribute('aria-pressed', String(view.auditionOnSelect));
  });
  actionsEl.querySelector('[data-act="note-dec"]')?.addEventListener('click', () => view.selectNote(view.selectedNote - 1, false));
  actionsEl.querySelector('[data-act="note-inc"]')?.addEventListener('click', () => view.selectNote(view.selectedNote + 1, false));
  actionsEl.querySelector('[data-el="drum-note-jump"]')?.addEventListener('change', (e) => {
    const n = Number(e.target.value); if (Number.isFinite(n)) view.selectNote(n, false);
  });
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-drum-note]');
    if (btn) view.selectNote(Number(btn.dataset.drumNote), true);
  });
}
