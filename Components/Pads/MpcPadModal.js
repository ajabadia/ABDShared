/**
 * ABDShared — Pads/MpcPadModal.js
 * Universal Floating Modeless MPC 16-Pad Performance Dialog with Note Repeat / Roll.
 * Wraps MpcPadMatrix in a draggable floating window. Strictly < 200 lines.
 */

import { MpcPadMatrix, DEFAULT_DRUM_KIT } from '../Controls/MpcPadMatrix.js';
import { ROLL_DIVISIONS, resolveRollIntervalMs, LEVEL16_TYPES, level16Label } from '../Controls/mpcPadPerformHelpers.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

export class MpcPadModal {
  constructor(options = {}) {
    this.opts = options;
    this.currentPart = options.partIndex ?? 0;
    this.locale = options.locale || 'es';
    this.inputQuantize = options.inputQuantize || '1/16';
    this.rollDiv = 'off';
    this.level16Type = LEVEL16_TYPES.includes(options.level16Type) ? options.level16Type : 'velocity';
    this.bpm = options.bpm || 120;
    this.opened = false;
    this.matrix = null;
    this.activeRolls = new Map();

    this.shell = createModalDialog({
      className: 'abd-pad-dialog',
      badge: `P${String(this.currentPart + 1).padStart(2, '0')}`,
      title: this.locale === 'es' ? 'MATRIZ DE PADS MPC (4x4)' : 'MPC 16-PAD PERFORMANCE',
      subtitle: 'DRUM / CHROMATIC',
      size: 'md',
      mode: 'modeless',
      closeLabel: this.locale === 'es' ? 'Cerrar' : 'Close',
      onClose: () => {
        const wasOpen = this.opened;
        this.opened = false;
        this.stopAllRolls();
        if (wasOpen) this.opts.onClose?.();
      },
    });
    this.el = this.shell.dialog;
    this.shell.badgeEl.id = 'abd-pad-part-badge';
    this.shell.subEl.id = 'abd-pad-subtitle';
    this.render();
  }

  render() {
    const isEs = this.locale === 'es';
    const title = isEs ? 'MATRIZ DE PADS MPC (4x4)' : 'MPC 16-PAD PERFORMANCE';
    const tag = `P${String(this.currentPart + 1).padStart(2, '0')}`;
    const qOpts = ['off', '1/8', '1/8T', '1/16', '1/16T', '1/32', '1/64']
      .map((q) => `<option value="${q}"${this.inputQuantize === q ? ' selected' : ''}>${q === 'off' ? 'OFF' : q}</option>`).join('');
    const rollOpts = ROLL_DIVISIONS
      .map((r) => `<option value="${r}"${this.rollDiv === r ? ' selected' : ''}>${r === 'off' ? 'OFF' : r}</option>`).join('');
    const lvlOpts = LEVEL16_TYPES
      .map((t) => `<option value="${t}"${this.level16Type === t ? ' selected' : ''}>${level16Label(t)}</option>`).join('');

    this.stopAllRolls();
    this.matrix?.destroy();
    this.matrix = null;
    this.shell.setBadge(tag);
    this.shell.setTitle(title);
    this.shell.closeBtn.title = isEs ? 'Cerrar' : 'Close';
    this.shell.closeBtn.setAttribute('aria-label', isEs ? 'Cerrar' : 'Close');
    this.shell.setSubbar(`
      <div class="abd-pad-subbar-controls">
        <div class="abd-pad-quantize-box" title="16-Levels modulation">
          <span class="abd-pad-quantize-lbl">16L:</span>
          <select class="abd-pad-quantize-sel" id="abd-pad-16lvl-sel" aria-label="16 Levels mode">${lvlOpts}</select>
        </div>
        <div class="abd-pad-quantize-box" title="Note Repeat / Roll">
          <span class="abd-pad-quantize-lbl">ROLL:</span>
          <select class="abd-pad-quantize-sel" id="abd-pad-roll-sel" aria-label="Note Repeat Roll">${rollOpts}</select>
        </div>
        <div class="abd-pad-quantize-box" title="Cuantización al grabar en la pianola">
          <span class="abd-pad-quantize-lbl">REC Q:</span>
          <select class="abd-pad-quantize-sel" id="abd-pad-quantize-sel" aria-label="Input Quantize">${qOpts}</select>
        </div>
      </div>`);
    this.shell.setContent('<div class="abd-pad-matrix-slot" id="abd-pad-matrix-slot"></div>');

    const slot = this.el.querySelector('#abd-pad-matrix-slot');
    if (slot) {
      this.matrix = new MpcPadMatrix(slot, {
        mode: this.opts.mode || 'drum', fullLevel: this.opts.fullLevel ?? true,
        drumKit: this.opts.drumKit, scale: this.opts.scale, rootNote: this.opts.rootNote, baseOctave: this.opts.baseOctave,
        level16Type: this.level16Type, onLevel16TypeChange: (t) => this.syncLevel16Type(t),
        onPadTrigger: (idx, note, vel, meta) => this.handleMatrixTrigger(idx, note, vel, meta),
        onPadRelease: (idx, note, meta) => this.handleMatrixRelease(idx, note, meta),
      });
    }
    this.bindEvents();
  }

  handleMatrixTrigger(idx, note, vel, meta) {
    this.opts.onPadTrigger?.(this.currentPart, idx, note, vel, meta, this.inputQuantize);
    this.opts.onPadParamPreview?.(this.currentPart, { note, modKey: meta?.modKey ?? 'velocity', modNorm: meta?.modNorm ?? 0, vel });
    this.updateSubBadge(idx, note, meta?.name);
    const ms = resolveRollIntervalMs(this.rollDiv, this.bpm);
    const key = `${idx}:${note}`;
    this.stopRollKey(key);
    if (ms > 0) {
      const part = this.currentPart;
      const gateMs = Math.max(15, Math.floor(ms * 0.5));
      const offTimers = new Set();
      const iv = setInterval(() => {
        this.opts.onPadTrigger?.(part, idx, note, vel, meta, this.inputQuantize);
        const t = setTimeout(() => { offTimers.delete(t); this.opts.onPadRelease?.(part, idx, note, meta); }, gateMs);
        offTimers.add(t);
      }, ms);
      this.activeRolls.set(key, { iv, offTimers, part, idx, note, meta });
    }
  }

  handleMatrixRelease(idx, note, meta) {
    this.stopRollKey(`${idx}:${note}`);
    this.opts.onPadRelease?.(this.currentPart, idx, note, meta);
  }

  stopRollKey(key) {
    const r = this.activeRolls.get(key);
    if (!r) return;
    clearInterval(r.iv);
    r.offTimers.forEach((t) => clearTimeout(t));
    this.activeRolls.delete(key);
  }

  stopAllRolls() {
    for (const [key, r] of this.activeRolls.entries()) {
      clearInterval(r.iv);
      r.offTimers.forEach((t) => clearTimeout(t));
      this.opts.onPadRelease?.(r.part, r.idx, r.note, r.meta);
      this.activeRolls.delete(key);
    }
  }

  updateSubBadge(idx, note, name) {
    const sub = this.el.querySelector('#abd-pad-subtitle'); if (sub && name) sub.textContent = `PAD ${String(idx + 1).padStart(2, '0')}: ${name} (${note})`;
  }

  bindEvents() {
    this.el.querySelector('#abd-pad-quantize-sel')?.addEventListener('change', (e) => { this.inputQuantize = e.target.value; this.opts.onInputQuantizeChange?.(this.inputQuantize); });
    this.el.querySelector('#abd-pad-roll-sel')?.addEventListener('change', (e) => { this.rollDiv = e.target.value; if (this.rollDiv === 'off') this.stopAllRolls(); });
    this.el.querySelector('#abd-pad-16lvl-sel')?.addEventListener('change', (e) => this.setLevel16Type(e.target.value));
  }

  setBpm(bpm) { const next = Number(bpm); if (Number.isFinite(next) && next >= 20) this.bpm = Math.min(300, next); }
  getInputQuantize() { return this.inputQuantize; }
  setInputQuantize(q) { this.inputQuantize = q; const sel = this.el.querySelector('#abd-pad-quantize-sel'); if (sel) sel.value = q; }
  getLevel16Type() { return this.level16Type; }
  syncLevel16Type(t) { this.level16Type = t; const sel = this.el.querySelector('#abd-pad-16lvl-sel'); if (sel) sel.value = t; }
  setLevel16Type(t) {
    if (!LEVEL16_TYPES.includes(t)) return;
    this.level16Type = t; const sel = this.el.querySelector('#abd-pad-16lvl-sel'); if (sel) sel.value = t; this.matrix?.setLevel16Type(t);
  }

  open(partIdx = this.currentPart) {
    this.currentPart = partIdx; this.opened = true;
    this.shell.setBadge(`P${String(partIdx + 1).padStart(2, '0')}`);
    this.shell.open();
    this.syncTheme(); this.opts.onOpen?.(this.currentPart);
  }

  close() {
    this.stopAllRolls();
    if (!this.opened) return;
    this.shell.close();
  }

  toggle(partIdx = this.currentPart) { if (this.opened && this.currentPart === partIdx) this.close(); else this.open(partIdx); }
  isOpen() { return this.opened; }
  getPart() { return this.currentPart; }

  syncPart(partIdx, ps) {
    this.currentPart = partIdx;
    this.shell.setBadge(`P${String(partIdx + 1).padStart(2, '0')}`);
    const isDrum = ps?.kind === 'drum_map';
    this.shell.setSubtitle(ps?.name || (isDrum ? 'Drum Kit' : 'Chromatic'));
    const allowed = Array.isArray(ps?.allowedModes) && ps.allowedModes.length
      ? ps.allowedModes
      : (isDrum ? ['drum', '16_levels'] : ['chromatic', 'chords', '16_levels']);
    this.matrix?.setAllowedModes(allowed);
    if (isDrum) {
      const pads = Array.isArray(ps?.drumKitPads) && ps.drumKitPads.length > 0 ? ps.drumKitPads : DEFAULT_DRUM_KIT;
      this.matrix?.setDrumKit(pads);
    }
    this.matrix?.setWavePeaks({ byNote: ps?.wavePeaksByNote || {}, fallback: ps?.primaryWavePeaks || null });
    this.matrix?.setMode(isDrum ? 'drum' : 'chromatic');
  }

  highlightNote(midiNote, active) {
    if (!this.matrix) return;
    for (let i = 0; i < 16; i++) if (this.matrix.padData[i]?.note === midiNote) this.matrix.highlightPad(i, active);
  }
  syncTheme() { this.el.removeAttribute('data-theme'); }
  setLocale(locale) { this.locale = locale; this.render(); }
  destroy() { this.stopAllRolls(); this.matrix?.destroy(); this.shell.destroy(); }
}
