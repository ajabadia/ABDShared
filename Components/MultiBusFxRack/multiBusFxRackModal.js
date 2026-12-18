/**
 * ABDShared -- MultiBusFxRack/multiBusFxRackModal.js
 * 3-Level Polymorphic Master Multi-Bus Effects Processor Rack Modeless Dialog.
 * Strict line limit: < 200 lines.
 */

import { attachCoverPopup, closeAllCoverPopups } from '../CoverPopup/coverPopup.js';
import { MultiBusFxRackLcd } from './multiBusFxRackLcd.js';
import { buildRackModalBodyHtml, buildRackTopologyBarHtml, getFxStrings } from './multiBusFxViews.js';
import { buildFxCoverPopupData, findAlgorithm, findAlgorithmById, getAlgorithmsForCategory } from './multiBusFxRegistry.js';
import { bindRackExtraControls } from './multiBusFxControls.js';
import { DEFAULT_SC_CONFIG, renderSidechainConfigBar, bindSidechainConfigEvents } from './multiBusFxSidechainBar.js';
import { createModalDialog } from '../WebFrame/ModalDialog.js';

export class MultiBusFxRackModal {
  constructor(options = {}) {
    this.bridge = options.bridge; this.onSendLabelsChange = options.onSendLabelsChange;
    this.getRackSlots = options.getRackSlots; this.getSendTargets = options.getSendTargets;
    this.onSendSlotTargetChange = options.onSendSlotTargetChange; this.onOpenFaceplate = options.onOpenFaceplate;
    this.onSidechainChange = options.onSidechainChange; this.onDuckModeChange = options.onDuckModeChange;
    this.inputMode = options.inputMode === 'single' ? 'single' : 'multibus';
    this.enableSidechainConfig = Boolean(options.enableSidechainConfig) && this.inputMode !== 'single';
    this.partCount = options.partCount || 16;
    this.audioDuckEnabled = options.audioDuckEnabled ?? true; this.midiDuckEnabled = options.midiDuckEnabled ?? true;
    this.sidechainConfig = { ...DEFAULT_SC_CONFIG, ...(options.initialSidechainConfig || {}) };
    this.onClose = options.onClose; this.topology = options.initialTopology ?? 1;
    this.sendTargets = options.initialSendTargets || [0, 1, -1, -1];
    this.bpm = options.bpm ?? 120; this.tempoSync = true; this.locale = options.locale || 'es';
    this.busMutes = [false, false, false, false]; this.gates = [0, 0, 0, 0];
    this.slots = [
      { catId: 'reverb', algoId: 'zita', presetIdx: 0 }, { catId: 'modulation', algoId: 'stereo_chorus', presetIdx: 0 },
      { catId: 'delay', algoId: 'stereo_delay', presetIdx: 0 }, { catId: 'distortion', algoId: 'saturation', presetIdx: 0 },
    ];
    this.limiterEnabled = true; this.limiterCeilingDb = -0.3; this.limKnob = null;
    const str = getFxStrings(this.locale);
    this.shell = createModalDialog({
      className: 'fx-rack-floating-dialog', badge: 'DSP', title: str.title,
      size: 'xl', mode: 'modeless', closeLabel: str.closeTitle,
      onClose: () => { closeAllCoverPopups(); this.onClose?.(); },
    });
    this.el = this.shell.dialog;
    this.shell.titleEl.classList.add('fx-rack-title');
    this.render(); this.emitLabels();
  }

  render() {
    const rackSlots = this.getRackSlots?.() || null;
    if (this.getSendTargets) this.sendTargets = this.getSendTargets();
    const str = getFxStrings(this.locale);
    const sidechainBarHtml = this.enableSidechainConfig ? renderSidechainConfigBar(this) : '';
    this.shell.setTitle(str.title);
    this.shell.closeBtn.title = str.closeTitle;
    this.shell.closeBtn.setAttribute('aria-label', str.closeTitle);
    this.shell.setSubbar(buildRackTopologyBarHtml(this.topology, this.locale));
    this.shell.setContent(buildRackModalBodyHtml(
      this.topology, this.bpm, this.tempoSync, this.locale, this.slots, rackSlots, this.sendTargets,
      { busMutes: this.busMutes, gates: this.gates, limiterEnabled: this.limiterEnabled, limiterCeilingDb: this.limiterCeilingDb, sidechainBarHtml, inputMode: this.inputMode }
    ));
    const lcdMount = this.el.querySelector('#fx-lcd-mount-point');
    this.lcd = new MultiBusFxRackLcd(lcdMount, { inputMode: this.inputMode }); this.lcd.setTopology(this.topology); this.lcd.setLimiterCeiling?.(this.limiterCeilingDb);
    this.bindEvents(); this.syncLcd();
  }

  open() {
    this.render();
    this.shell.open();
    this.syncLcd();
  }
  close() {
    closeAllCoverPopups();
    if (this.isOpen()) this.shell.close();
  }
  toggle() { this.isOpen() ? this.close() : this.open(); }
  isOpen() { return this.shell.isOpen(); }
  setLocale(locale) { if (this.locale === locale) return; this.locale = locale; const w = this.isOpen(); this.render(); this.emitLabels(); if (w) this.open(); }

  emitLabels() {
    const rackSlots = this.getRackSlots?.();
    let labels;
    if (Array.isArray(rackSlots)) {
      const getBay = (i) => { const t = this.sendTargets[i]; return (t >= 0 && rackSlots[t] && rackSlots[t].engine !== 0) ? (rackSlots[t].name || rackSlots[t].algoId) : 'OFF'; };
      labels = { sendA: getBay(0), sendB: getBay(1), sendC: getBay(2), sendD: getBay(3) };
    } else {
      labels = {
        sendA: findAlgorithm(this.slots[0].catId, this.slots[0].algoId).name, sendB: findAlgorithm(this.slots[1].catId, this.slots[1].algoId).name,
        sendC: findAlgorithm(this.slots[2].catId, this.slots[2].algoId).name, sendD: findAlgorithm(this.slots[3].catId, this.slots[3].algoId).name,
      };
    }
    this.lcd?.setLabels(labels); this.onSendLabelsChange?.(labels); return labels;
  }

  syncLcd() {
    this.lcd.setTopology(this.topology);
    this.lcd.setBusMutes(this.busMutes);
    const rackSlots = this.getRackSlots?.();
    if (Array.isArray(rackSlots)) {
      this.lcd.setSlotActivity?.([0, 1, 2, 3].map((i) => {
        const b = this.sendTargets[i];
        return b >= 0 && rackSlots[b] && rackSlots[b].engine !== 0 && !rackSlots[b].bypass;
      }));
      this.lcd.setSeriesChains?.(rackSlots
        .map((s, from) => (s && s.engine !== 0 && s.chainTarget >= 0 ? { from, to: s.chainTarget } : null))
        .filter(Boolean));
    }
    this.emitLabels();
  }

  bindEvents() {
    this.el.querySelector('.fx-topo-select')?.addEventListener('change', (e) => {
      this.topology = Number(e.target.value); this.bridge?.setTopology?.(this.topology); this.syncLcd();
    });
    this.el.querySelectorAll('.fx-slot-mute-btn').forEach((btn) => btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.slot); this.busMutes[slot] = !this.busMutes[slot];
      btn.classList.toggle('is-muted', this.busMutes[slot]); (this.bridge?.muteSendBus ?? this.bridge?.setMute)?.(slot, this.busMutes[slot]); this.syncLcd();
    }));
    this.el.querySelectorAll('.fx-rack-bay-select').forEach((sel) => sel.addEventListener('change', (e) => {
      const slot = Number(e.target.dataset.slot), bay = Number(e.target.value);
      this.sendTargets[slot] = bay; this.onSendSlotTargetChange?.(slot, bay); this.render();
    }));
    this.el.querySelectorAll('.fx-slot-mix-range').forEach((inp) => inp.addEventListener('input', (e) => {
      const slot = Number(e.target.dataset.slot), v = Math.max(0, Math.min(1, Number(e.target.value) / 100));
      const val = this.el.querySelector(`.fx-mix-val[data-slot="${slot}"]`); if (val) val.textContent = `${Math.round(v * 100)}%`;
      this.bridge?.setSlotParam?.(slot, 'mix', v); this.onMixChange?.(slot, v);
    }));
    this.el.querySelectorAll('.fx-open-faceplate-btn').forEach((btn) => btn.addEventListener('click', () => this.onOpenFaceplate?.(Number(btn.dataset.bay))));
    this.el.querySelectorAll('.fx-bay-thumb-wrap[data-algo-id]').forEach((wrap) => {
      const bayIdx = Number(wrap.dataset.bay);
      attachCoverPopup(wrap, () => {
        const baySlot = this.getRackSlots?.()?.[bayIdx];
        const algoId = wrap.dataset.algoId || baySlot?.algoId;
        return buildFxCoverPopupData(findAlgorithmById(algoId), {
          customName: baySlot?.name, locale: this.locale, extraPills: [`Bahía B${bayIdx + 1}`],
          primaryAction: this.onOpenFaceplate ? { label: this.locale === 'es' ? "Abrir Faceplate 19''" : "Open 19'' Faceplate", onClick: () => this.onOpenFaceplate(bayIdx) } : undefined,
        });
      }, { stopPropagation: true });
    });
    this.el.querySelectorAll('.fx-cat-select').forEach((sel) => sel.addEventListener('change', (e) => {
      const slot = Number(e.target.dataset.slot), algos = getAlgorithmsForCategory(e.target.value);
      this.slots[slot] = { catId: e.target.value, algoId: algos[0].id, presetIdx: 0 }; this.bridge?.setSlotEngine?.(slot, algos[0].id); this.render();
    }));
    this.el.querySelectorAll('.fx-algo-select').forEach((sel) => sel.addEventListener('change', (e) => {
      const slot = Number(e.target.dataset.slot); this.slots[slot].algoId = e.target.value; this.slots[slot].presetIdx = 0;
      this.bridge?.setSlotEngine?.(slot, e.target.value); this.render();
    }));
    this.el.querySelectorAll('.fx-preset-select').forEach((sel) => sel.addEventListener('change', (e) => {
      const slot = Number(e.target.dataset.slot); this.slots[slot].presetIdx = Number(e.target.value); this.bridge?.applyFxPreset?.(slot, Number(e.target.value));
    }));
    this.bindBpmAndGates();
    if (this.enableSidechainConfig) bindSidechainConfigEvents(this);
  }

  bindBpmAndGates() { bindRackExtraControls(this); }
  setBpm(bpm) { this.bpm = Math.max(30, Math.min(300, Number(bpm) || 120)); const d = this.el.querySelector('#fx-bpm-display'); if (d) d.textContent = String(Math.round(this.bpm)); }
  setLimiterEnabled(enabled) {
    this.limiterEnabled = Boolean(enabled); const b = this.el.querySelector('[data-act="lim-toggle"]');
    if (b) { b.classList.toggle('is-active', this.limiterEnabled); b.textContent = this.limiterEnabled ? 'ON' : 'OFF'; }
  }
  hydrateFromHost(dto = {}) {
    if (typeof dto.fxTopology === 'number') this.topology = dto.fxTopology;
    if (typeof dto.limiterEnabled === 'boolean') this.limiterEnabled = dto.limiterEnabled;
    if (typeof dto.limiterCeilingDb === 'number') this.limiterCeilingDb = dto.limiterCeilingDb;
    if (typeof dto.audioDuckEnabled === 'boolean') this.audioDuckEnabled = dto.audioDuckEnabled;
    if (typeof dto.midiDuckEnabled === 'boolean') this.midiDuckEnabled = dto.midiDuckEnabled;
    if (dto.sidechainConfig && typeof dto.sidechainConfig === 'object') this.sidechainConfig = { ...this.sidechainConfig, ...dto.sidechainConfig };
    if (Array.isArray(dto.sendTargets)) this.sendTargets = [...dto.sendTargets];
    if (Array.isArray(dto.busMutes)) this.busMutes = dto.busMutes.map(Boolean);
    this.render();
  }
  updateTelemetry(dto = {}) {
    if (!dto) return;
    if (typeof dto.limiterGainReductionDb === 'number') {
      const grVal = this.el.querySelector('#fx-gr-val'); if (grVal) grVal.textContent = `${dto.limiterGainReductionDb.toFixed(1)} dB`;
      const grFill = this.el.querySelector('#fx-gr-bar .fx-gr-fill'); if (grFill) grFill.style.width = `${Math.min(100, Math.max(0, Math.abs(dto.limiterGainReductionDb) * 10))}%`;
    }
    if (Array.isArray(dto.lfoMod)) {
      dto.lfoMod.forEach((val, idx) => { const fill = this.el.querySelector(`.fx-lfo-cell[data-lfo="${idx}"] .fx-lfo-fill`); if (fill) fill.style.width = `${Math.round(((val + 1) / 2) * 100)}%`; });
    }
  }
  destroy() { closeAllCoverPopups(); this.limKnob?.destroy?.(); this.shell.destroy(); }
}

export { FxPickerModal, openFxPicker } from './FxPickerModal.js';
export { FxTopologyDiagram, renderTopologySvg } from './FxTopologyDiagram.js';
export { buildFxCoverPopupData } from './multiBusFxRegistry.js';

