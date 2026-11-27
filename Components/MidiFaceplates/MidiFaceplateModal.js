/**
 * ABDShared -- Components/MidiFaceplates/MidiFaceplateModal.js
 * Universal 19'' Detailed MIDI Effect Edit Modal Dialog.
 * Strict line limit: < 200 lines. 100% tokenized.
 */

import { mountMidiFaceplate, getMidiDescriptor, getAllMidiDescriptors } from './midiFaceplateRegistry.js';
import { attachDialogDrag, bringToFront } from '../../Code/DiagnosticProbe/WebUI/DiagnosticProbeI18n.js';

export class MidiFaceplateModal {
  constructor(options = {}) {
    this.options = options;
    this.modalEl = null;
    this.activeInstance = null;
    this.activeBridge = null;
    this.activePartIdx = options.partIndex ?? 0;
    this.activeAlgoId = options.algoId || 'arp';
    this._onKeyDown = (ev) => { if (ev.key === 'Escape' && this.isOpen()) this.close(); };
  }

  isOpen() {
    return Boolean(this.modalEl && document.body.contains(this.modalEl));
  }

  open(partIdx, algoId = 'arp', bridge = null) {
    this.close();
    this.activePartIdx = partIdx ?? this.activePartIdx;
    this.activeAlgoId = algoId;
    this.activeBridge = bridge || this.options.bridge;
    const desc = getMidiDescriptor(this.activeAlgoId);
    const allAlgos = getAllMidiDescriptors();

    this.modalEl = document.createElement('dialog');
    this.modalEl.className = 'abd-midi-modal-backdrop abd-midi-dialog';
    this.modalEl.setAttribute('aria-labelledby', 'midi-modal-title');
    this.modalEl.style.setProperty('--midi-accent-color', desc.accentColor);

    const presets = desc.presets || [];
    this.modalEl.innerHTML = `
      <div class="abd-midi-modal-window">
        <header class="abd-midi-modal-header">
          <div class="abd-midi-modal-title-wrap">
            <span class="abd-midi-modal-badge">${desc.badge}</span>
            <span class="abd-midi-modal-title" id="midi-modal-title">${desc.name}</span>
            <span class="abd-midi-toolbar-label" style="margin-left:8px">PARTE:</span>
            <div style="display:flex;align-items:center;gap:3px">
              <button type="button" class="abd-midi-stepper-btn" id="midi-modal-part-dec">◀</button>
              <span id="midi-modal-part-val" style="font-size:10px;font-weight:800;min-width:24px;text-align:center">P${String(this.activePartIdx + 1).padStart(2, '0')}</span>
              <button type="button" class="abd-midi-stepper-btn" id="midi-modal-part-inc">▶</button>
            </div>
          </div>
          <div class="abd-midi-modal-header-actions">
            <button type="button" class="abd-midi-modal-btn btn-bypass" id="midi-modal-bypass" title="Bypass Effect">
              ${this.activeBridge?.isBypassed?.() ? 'BYPASS' : 'POWER ON'}
            </button>
            <button type="button" class="abd-midi-modal-btn btn-close" id="midi-modal-close" title="Cerrar" aria-label="Cerrar">✕</button>
          </div>
        </header>
        <div class="abd-midi-modal-toolbar">
          <div class="abd-midi-toolbar-group">
            <span class="abd-midi-toolbar-label">MÓDULO:</span>
            <select class="abd-midi-preset-select" id="midi-modal-module-sel">
              ${allAlgos.map((a) => `<option value="${a.id}"${a.id === desc.id ? ' selected' : ''}>${a.badge} — ${a.name}</option>`).join('')}
            </select>
            <span class="abd-midi-toolbar-label" style="margin-left:6px">PRESET:</span>
            <select class="abd-midi-preset-select" id="midi-modal-preset-sel">
              ${presets.map((p, i) => `<option value="${i}">${p}</option>`).join('')}
            </select>
          </div>
          <div class="abd-midi-toolbar-group">
            ${desc.canPrintToSeq ? '<button type="button" class="abd-midi-modal-btn" id="midi-modal-print-btn" title="Imprimir notas a la secuencia">PRINT ➔ SEQ</button>' : ''}
          </div>
        </div>
        <div class="abd-midi-faceplate-body" id="midi-faceplate-mount"></div>
        <footer class="abd-midi-modal-footer">
          <div class="abd-midi-status-indicator">
            <span class="abd-midi-status-led" id="midi-modal-status-led"></span>
            <span id="midi-modal-status-text">MIDI FX ACTIVO // RT-SAFE // CUANTEO FRAME-EXACTO</span>
          </div>
          <span>PARTE ${this.activePartIdx + 1}/16 · CANAL MIDI ${(this.activePartIdx % 16) + 1}</span>
        </footer>
      </div>
    `;

    document.body.appendChild(this.modalEl);
    if (typeof this.modalEl.show === 'function') this.modalEl.show();
    else this.modalEl.setAttribute('open', '');
    bringToFront(this.modalEl);

    const header = this.modalEl.querySelector('.abd-midi-modal-header');
    if (header) attachDialogDrag(this.modalEl, header);
    window.addEventListener('keydown', this._onKeyDown);
    this.bindEvents();
    this.mountFaceplate();
  }

  mountFaceplate() {
    if (this.activeInstance) { this.activeInstance.destroy(); this.activeInstance = null; }
    const mount = this.modalEl?.querySelector('#midi-faceplate-mount');
    if (mount) {
      this.activeInstance = mountMidiFaceplate(mount, this.activeBridge, {
        partIndex: this.activePartIdx,
        midiFxId: this.activeAlgoId,
      });
    }
  }

  bindEvents() {
    this.modalEl?.querySelector('#midi-modal-close')?.addEventListener('click', () => this.close());
    this.modalEl?.addEventListener('close', () => { if (this.modalEl) this.close(); });

    this.modalEl?.querySelector('#midi-modal-bypass')?.addEventListener('click', () => {
      const cur = Boolean(this.activeBridge?.isBypassed?.());
      this.activeBridge?.setBypass?.(!cur);
      const btn = this.modalEl?.querySelector('#midi-modal-bypass');
      const led = this.modalEl?.querySelector('#midi-modal-status-led');
      const txt = this.modalEl?.querySelector('#midi-modal-status-text');
      if (btn) { btn.textContent = !cur ? 'BYPASS' : 'POWER ON'; btn.classList.toggle('is-bypassed', !cur); }
      if (led) led.classList.toggle('is-bypassed', !cur);
      if (txt) txt.textContent = !cur ? 'BYPASS (DESACTIVADO)' : 'MIDI FX ACTIVO // RT-SAFE // CUANTEO FRAME-EXACTO';
    });

    this.modalEl?.querySelector('#midi-modal-part-dec')?.addEventListener('click', () => this.changePart(-1));
    this.modalEl?.querySelector('#midi-modal-part-inc')?.addEventListener('click', () => this.changePart(1));

    this.modalEl?.querySelector('#midi-modal-module-sel')?.addEventListener('change', (e) => {
      this.open(this.activePartIdx, e.target.value, this.activeBridge);
    });

    this.modalEl?.querySelector('#midi-modal-preset-sel')?.addEventListener('change', (e) => {
      const idx = parseInt(e.target.value, 10);
      this.activeBridge?.loadPreset?.(idx);
      this.activeInstance?.syncFromBridge?.();
    });

    this.modalEl?.querySelector('#midi-modal-print-btn')?.addEventListener('click', () => {
      this.activeBridge?.printToSequence?.(this.activePartIdx, {});
    });
  }

  changePart(delta) {
    const next = Math.max(0, Math.min(15, this.activePartIdx + delta));
    if (next === this.activePartIdx) return;
    this.activePartIdx = next;
    this.activeBridge?.setPartIndex?.(next);
    const pVal = this.modalEl?.querySelector('#midi-modal-part-val');
    if (pVal) pVal.textContent = `P${String(next + 1).padStart(2, '0')}`;
    this.activeInstance?.syncFromBridge?.();
  }

  close() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.activeInstance) { this.activeInstance.destroy(); this.activeInstance = null; }
    if (this.modalEl) {
      const el = this.modalEl;
      this.modalEl = null;
      if (el.open && typeof el.close === 'function') el.close();
      el.remove();
    }
  }

  destroy() { this.close(); }
}

export function createMidiFaceplateModal(options) { return new MidiFaceplateModal(options); }
