/**
 * ABDShared — Controls/mpcPadMatrixEvents.js
 * Event binding and cleanup for MpcPadMatrix.
 */

import { LEVEL16_TYPES } from './mpcPadPerformHelpers.js';

export function bindMpcPadEvents(matrix) {
  const ac = new AbortController();
  const { signal } = ac;
  const padFromEvent = (ev) => ev.target.closest?.('.abd-mpc-pad') || null;
  let heldPad = null;
  let heldPointerId = null;

  matrix.el.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    if (btn.dataset.mode) {
      if (!matrix.allowedModes || matrix.allowedModes.includes(btn.dataset.mode)) {
        matrix.mode = btn.dataset.mode; matrix.refresh();
      }
    } else if (btn.dataset.padBank !== undefined) matrix.setPadBank(parseInt(btn.dataset.padBank, 10));
    else if (btn.id === 'mpc-wave-btn') matrix.setShowWaveforms(!matrix.showWaveforms);
    else if (btn.id === 'mpc-lvl16-type') {
      matrix.level16Type = LEVEL16_TYPES[(LEVEL16_TYPES.indexOf(matrix.level16Type) + 1) % LEVEL16_TYPES.length];
      matrix.onLevel16TypeChange?.(matrix.level16Type); matrix.refresh();
    } else if (btn.id === 'mpc-inkey-btn') { matrix.inKey = !matrix.inKey; matrix.refresh(); }
    else if (btn.id === 'mpc-full-btn') { matrix.fullLevel = !matrix.fullLevel; matrix.refresh(); }
    else if (btn.id === 'mpc-oct-up') { matrix.baseOctave = Math.min(8, matrix.baseOctave + 1); matrix.refresh(); }
    else if (btn.id === 'mpc-oct-down') { matrix.baseOctave = Math.max(0, matrix.baseOctave - 1); matrix.refresh(); }
  }, { signal });
  matrix.el.querySelector('#mpc-root-sel')?.addEventListener('change', (e) => {
    matrix.rootNote = parseInt(e.target.value, 10); matrix.refresh();
  }, { signal });
  matrix.el.querySelector('#mpc-scale-sel')?.addEventListener('change', (e) => {
    matrix.scale = e.target.value; matrix.refresh();
  }, { signal });

  const grid = matrix.el.querySelector('.abd-mpc-grid');
  const triggerPad = (padEl, clientY) => {
    const idx = parseInt(padEl.dataset.padIndex, 10), d = matrix.padData[idx];
    if (!d) return;
    matrix.selectedPad = matrix.mode === 'drum' ? matrix.padBank * 16 + idx : idx;
    padEl.classList.add('is-active'); padEl.setAttribute('aria-pressed', 'true');
    const rect = padEl.getBoundingClientRect();
    const vel = d.vel || (matrix.fullLevel || clientY === null ? 127 : Math.round(30 + Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height)) * 97));
    for (const n of (d.notes || [d.note])) matrix.onPadTrigger?.(idx, n, vel, d);
  };
  const releasePad = (padEl) => {
    if (!padEl) return;
    const idx = parseInt(padEl.dataset.padIndex, 10), d = matrix.padData[idx];
    padEl.classList.remove('is-active'); padEl.setAttribute('aria-pressed', 'false');
    if (d) for (const n of (d.notes || [d.note])) matrix.onPadRelease?.(idx, n, d);
  };
  const releaseHeld = () => {
    if (!heldPad) return;
    const pad = heldPad;
    if (heldPointerId != null) { try { pad.releasePointerCapture?.(heldPointerId); } catch { /* ignore */ } }
    heldPad = null; heldPointerId = null;
    releasePad(pad);
  };
  if (grid) {
    grid.addEventListener('pointerdown', (ev) => {
      const p = padFromEvent(ev);
      if (!p) return;
      try { p.setPointerCapture?.(ev.pointerId); } catch { /* ignore */ }
      heldPad = p; heldPointerId = ev.pointerId;
      triggerPad(p, ev.clientY);
    }, { signal });
    const release = (ev) => {
      const p = padFromEvent(ev) || heldPad;
      if (!p) return;
      if (ev.pointerId != null) { try { p.releasePointerCapture?.(ev.pointerId); } catch { /* ignore */ } }
      if (heldPad === p) { heldPad = null; heldPointerId = null; }
      releasePad(p);
    };
    grid.addEventListener('pointerup', release, { signal });
    grid.addEventListener('pointercancel', release, { signal });
    grid.addEventListener('keydown', (ev) => {
      if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) {
        const p = padFromEvent(ev);
        if (p) { ev.preventDefault(); triggerPad(p, null); }
      }
    }, { signal });
    grid.addEventListener('keyup', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') releasePad(padFromEvent(ev));
    }, { signal });
  }
  return () => { releaseHeld(); ac.abort(); };
}
