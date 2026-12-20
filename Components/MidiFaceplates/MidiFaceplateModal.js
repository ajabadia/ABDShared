/**
 * ABDShared -- Components/MidiFaceplates/MidiFaceplateModal.js
 * Universal 19'' Detailed MIDI Effect Edit Modal Dialog (supports 6-tab FX Rack with per-tab LEDs).
 * Strictly < 200 lines. 100% tokenized. 0 <select> in fx_rack mode.
 */

import {
  MIDI_FX_CHAIN_IDS, getAllMidiDescriptors, getChainMidiDescriptors, getMidiDescriptor, mountMidiFaceplate,
} from './midiFaceplateRegistry.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

export class MidiFaceplateModal {
  constructor(options = {}) {
    this.options = options;
    this.shell = null;
    this.modalEl = null;
    this.activeInstance = null;
    this.activeBridge = null;
    this.unsubBridge = null;
    this.activePartIdx = options.partIndex ?? 0;
    this.activeAlgoId = options.algoId || 'chase';
  }

  isOpen() { return Boolean(this.modalEl && document.body.contains(this.modalEl)); }
  isRackMode() { return this.options.mode === 'fx_rack' || MIDI_FX_CHAIN_IDS.includes(this.activeAlgoId); }

  toggle(partIdx = this.activePartIdx, algoId = this.activeAlgoId, bridge = this.activeBridge) {
    if (this.isOpen() && (partIdx === undefined || partIdx === this.activePartIdx)) this.close();
    else this.open(partIdx, algoId, bridge);
  }

  open(partIdx, algoId = this.activeAlgoId, bridge = null) {
    this.close();
    this.activePartIdx = partIdx ?? this.activePartIdx;
    this.activeAlgoId = algoId || 'chase';
    this.activeBridge = bridge || this.options.bridge;
    this.activeBridge?.setPartIndex?.(this.activePartIdx);
    const desc = getMidiDescriptor(this.activeAlgoId);
    const showPart = (this.options.partCount ?? 16) > 1;
    const rackMode = this.isRackMode();
    const partHtml = showPart ? `<span class="abd-midi-toolbar-label">PARTE:</span>
      <div class="abd-midi-part-stepper">
        <button type="button" class="abd-midi-stepper-btn" id="midi-modal-part-dec">◀</button>
        <span id="midi-modal-part-val" class="abd-midi-part-val">P${String(this.activePartIdx + 1).padStart(2, '0')}</span>
        <button type="button" class="abd-midi-stepper-btn" id="midi-modal-part-inc">▶</button>
      </div>` : '';
    const actionsHtml = `${partHtml}
      <button type="button" class="abd-kit-btn abd-midi-modal-btn btn-bypass" id="midi-modal-bypass" title="Bypass">${this.activeBridge?.isBypassed?.() ? 'BYPASS' : 'POWER ON'}</button>`;

    const subbarHtml = rackMode ? this._buildRackSubbarHtml(desc) : this._buildLegacySubbarHtml(desc);
    const footerRight = showPart
      ? `<span id="midi-modal-part-foot">PARTE ${this.activePartIdx + 1}/${this.options.partCount ?? 16} · CANAL MIDI ${(this.activePartIdx % 16) + 1}</span>`
      : '<span>MIDI FX CHAIN · REAL-TIME</span>';
    const footerHtml = `<div class="abd-midi-modal-footer">
      <div class="abd-midi-status-indicator">
        <span class="abd-midi-status-led" id="midi-modal-status-led"></span>
        <span id="midi-modal-status-text">MIDI FX ACTIVO // RT-SAFE // CUANTEO FRAME-EXACTO</span>
      </div>${footerRight}</div>`;

    this.shell = createModalDialog({
      className: 'abd-midi-modal-backdrop abd-midi-dialog',
      badge: desc.badge, title: rackMode ? 'EFECTOS MIDI · CADENA EN TIEMPO REAL' : desc.name,
      size: 'lg', mode: 'modeless', closeLabel: 'Cerrar',
      actions: actionsHtml, subbar: subbarHtml,
      content: '<div class="abd-midi-faceplate-body" id="midi-faceplate-mount"></div>',
      footer: footerHtml, onClose: () => this._cleanup(),
    });
    this.modalEl = this.shell.dialog;
    this.shell.titleEl.id = 'midi-modal-title';
    this.modalEl.style.setProperty('--midi-accent-color', desc.accentColor);
    this.shell.open();
    this.bindEvents();
    this.mountFaceplate();
    this.sync();
  }

  _buildRackSubbarHtml(desc) {
    const chain = getChainMidiDescriptors();
    const presets = (desc.presets || []).slice(0, 4);
    return `<div class="abd-midi-modal-toolbar abd-midi-rack-toolbar">
      <div class="abd-midi-tablist" role="tablist" aria-label="Efectos MIDI">
        ${chain.map((a) => `<button type="button" role="tab" class="abd-midi-tab${a.id === desc.id ? ' is-active' : ''}" aria-selected="${a.id === desc.id}" data-midi-tab="${a.id}">
          <span class="abd-midi-tab-led" data-midi-led="${a.id}"></span><span>${a.badge}</span>
        </button>`).join('')}
      </div>
      <div class="abd-midi-toolbar-group" id="midi-modal-presets-row">
        ${presets.map((p, i) => `<button type="button" class="abd-kit-btn abd-midi-preset-btn" data-midi-preset="${i}" title="${p}">P${i + 1}</button>`).join('')}
      </div>
    </div>`;
  }

  _buildLegacySubbarHtml(desc) {
    const allAlgos = getAllMidiDescriptors();
    const presets = desc.presets || [];
    return `<div class="abd-midi-modal-toolbar">
      <div class="abd-midi-toolbar-group">
        <span class="abd-midi-toolbar-label">MÓDULO:</span>
        <select class="abd-midi-preset-select" id="midi-modal-module-sel">
          ${allAlgos.map((a) => `<option value="${a.id}"${a.id === desc.id ? ' selected' : ''}>${a.badge} — ${a.name}</option>`).join('')}
        </select>
        <span class="abd-midi-toolbar-label">PRESET:</span>
        <select class="abd-midi-preset-select" id="midi-modal-preset-sel">
          ${presets.map((p, i) => `<option value="${i}">${p}</option>`).join('')}
        </select>
      </div>
      <div class="abd-midi-toolbar-group">
        ${desc.canPrintToSeq ? '<button type="button" class="abd-kit-btn abd-midi-modal-btn" id="midi-modal-print-btn">PRINT ➔ SEQ</button>' : ''}
      </div>
    </div>`;
  }

  mountFaceplate() {
    if (this.activeInstance) { this.activeInstance.destroy(); this.activeInstance = null; }
    const mount = this.modalEl?.querySelector('#midi-faceplate-mount');
    if (mount) {
      this.activeInstance = mountMidiFaceplate(mount, this.activeBridge, {
        partIndex: this.activePartIdx, midiFxId: this.activeAlgoId, locale: this.options.locale,
      });
    }
  }

  switchTab(algoId) {
    if (!algoId || algoId === this.activeAlgoId) return;
    this.activeAlgoId = algoId;
    const desc = getMidiDescriptor(algoId);
    if (this.shell?.badgeEl) this.shell.badgeEl.textContent = desc.badge;
    this.modalEl?.querySelectorAll('[data-midi-tab]').forEach((b) => {
      const on = b.dataset.midiTab === algoId;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const pRow = this.modalEl?.querySelector('#midi-modal-presets-row');
    if (pRow) {
      pRow.innerHTML = (desc.presets || []).slice(0, 4).map((p, i) =>
        `<button type="button" class="abd-kit-btn abd-midi-preset-btn" data-midi-preset="${i}" title="${p}">P${i + 1}</button>`
      ).join('');
    }
    this.mountFaceplate();
    this.sync();
  }

  sync() {
    if (!this.isOpen()) return;
    const bypassed = Boolean(this.activeBridge?.isBypassed?.());
    const btn = this.modalEl?.querySelector('#midi-modal-bypass');
    const led = this.modalEl?.querySelector('#midi-modal-status-led');
    const txt = this.modalEl?.querySelector('#midi-modal-status-text');
    if (btn) { btn.textContent = bypassed ? 'BYPASS' : 'POWER ON'; btn.classList.toggle('is-bypassed', bypassed); }
    if (led) led.classList.toggle('is-bypassed', bypassed);
    if (txt) txt.textContent = bypassed ? 'BYPASS (DESACTIVADO)' : 'MIDI FX ACTIVO // RT-SAFE // CUANTEO FRAME-EXACTO';
    getChainMidiDescriptors().forEach((d) => {
      const on = Boolean(d.switchKey && Number(this.activeBridge?.getParam?.(d.switchKey)) > 0);
      this.modalEl?.querySelector(`[data-midi-led="${d.id}"]`)?.classList.toggle('is-on', on);
    });
    this.activeInstance?.syncFromBridge?.();
  }

  bindEvents() {
    this.unsubBridge?.();
    this.unsubBridge = this.activeBridge?.subscribe?.(() => this.sync()) || null;
    this.modalEl?.querySelector('#midi-modal-bypass')?.addEventListener('click', () => {
      this.activeBridge?.setBypass?.(!this.activeBridge?.isBypassed?.());
      this.sync();
    });
    this.modalEl?.querySelector('#midi-modal-part-dec')?.addEventListener('click', () => this.changePart(-1));
    this.modalEl?.querySelector('#midi-modal-part-inc')?.addEventListener('click', () => this.changePart(1));
    this.modalEl?.querySelectorAll('[data-midi-tab]').forEach((b) => {
      b.addEventListener('click', () => this.switchTab(b.dataset.midiTab));
    });
    this.modalEl?.querySelector('#midi-modal-presets-row')?.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-midi-preset]');
      if (!btn) return;
      this.activeBridge?.loadPreset?.(parseInt(btn.dataset.midiPreset, 10), this.activeAlgoId);
      this.sync();
    });
    this.modalEl?.querySelector('#midi-faceplate-mount')?.addEventListener('click', () => setTimeout(() => this.sync(), 0));
    this.modalEl?.querySelector('#midi-modal-module-sel')?.addEventListener('change', (e) => this.open(this.activePartIdx, e.target.value, this.activeBridge));
    this.modalEl?.querySelector('#midi-modal-preset-sel')?.addEventListener('change', (e) => {
      this.activeBridge?.loadPreset?.(parseInt(e.target.value, 10), this.activeAlgoId);
      this.sync();
    });
    this.modalEl?.querySelector('#midi-modal-print-btn')?.addEventListener('click', () => this.activeBridge?.printToSequence?.(this.activePartIdx, {}));
  }

  changePart(delta) {
    const maxPart = Math.max(0, (this.options.partCount ?? 16) - 1);
    const next = Math.max(0, Math.min(maxPart, this.activePartIdx + delta));
    if (next === this.activePartIdx) return;
    this.activePartIdx = next;
    this.activeBridge?.setPartIndex?.(next);
    const pVal = this.modalEl?.querySelector('#midi-modal-part-val');
    if (pVal) pVal.textContent = `P${String(next + 1).padStart(2, '0')}`;
    const pFoot = this.modalEl?.querySelector('#midi-modal-part-foot');
    if (pFoot) pFoot.textContent = `PARTE ${next + 1}/${maxPart + 1} · CANAL MIDI ${(next % 16) + 1}`;
    this.sync();
  }

  _cleanup() {
    this.unsubBridge?.(); this.unsubBridge = null;
    if (!this.shell && !this.modalEl) return;
    const sh = this.shell;
    this.shell = null; this.modalEl = null;
    if (this.activeInstance) { this.activeInstance.destroy(); this.activeInstance = null; }
    sh?.destroy();
  }

  close() { if (this.shell) this.shell.close(); this._cleanup(); }
  destroy() { this.close(); }
}

export function createMidiFaceplateModal(options) { return new MidiFaceplateModal(options); }
