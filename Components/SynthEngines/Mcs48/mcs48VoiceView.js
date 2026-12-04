/**
 * ABDShared — Components/SynthEngines/Mcs48/mcs48VoiceView.js
 * Fila superior UnitKit de MCS-48: Panel de Voz y Salida Master (Scope + VU + Telemetría LCD).
 * Strictly < 200 lines. 0 overrides (hereda contexto 'ms2000'), 0 #hex/rgb.
 */

import { MiniWaveScope } from '../../Scope/miniWaveScope.js';
import { VuMeter } from '../../vuMeter.js';
import {
  UnitBindingScope,
  createKitCard,
  createKitStatusPill,
  mountKitKnob,
  mountKitSegmented,
  mountKitToggle,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import { MCS48_VOICE_PARAMS } from './mcs48ParamSpecs.js';

const CURVES = ['LIN', 'EXP', 'LOG', 'STEP'];
const hex = (v, pad) => `0x${Number(v || 0).toString(16).padStart(pad, '0').toUpperCase()}`;

export class Mcs48VoiceView {
  constructor(container, bridge, options = {}) {
    this.container = container;
    this.bridge = bridge;
    this.options = options;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.context = options.context || resolveUnitContext('mcs48_synth', options);
    this.scope = new UnitBindingScope();
    this.miniScope = null;
    this.vuMeter = null;
    this.gatePill = null;
    this.notePill = null;
    this.freqPill = null;

    this.el = document.createElement('div');
    this.el.className = 'abd-kit-grid-2';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  render() {
    this.destroyChildren();
    this.el.replaceChildren();
    const isEs = this.locale === 'es';
    const opts = { locale: this.locale, context: this.context, onParamInput: this.options.onParamInput };

    const voiceCard = createKitCard(this.el, {
      id: 'mcs48-voice',
      title: isEs ? 'Voz & Motor MCS-48' : 'Voice & MCS-48 Engine',
      hasHeaderActions: true,
    });
    this.gatePill = createKitStatusPill(voiceCard.actionsEl, { label: 'GATE', hasLed: true, lit: false });
    this.notePill = createKitStatusPill(voiceCard.actionsEl, { label: isEs ? 'NOTA' : 'NOTE', value: '–', hasLed: false });
    this.freqPill = createKitStatusPill(voiceCard.actionsEl, { label: 'FREQ', value: '–', hasLed: false });

    const knobRow = document.createElement('div');
    knobRow.className = 'abd-kit-controls';
    const actionRow = document.createElement('div');
    actionRow.className = 'abd-kit-row';
    voiceCard.bodyEl.append(knobRow, actionRow);

    for (const spec of MCS48_VOICE_PARAMS) {
      mountKitKnob(knobRow, this.scope, this.bridge, {
        key: spec.id, label: spec.name, labelEs: spec.nameEs,
        min: spec.min, max: spec.max, defaultValue: spec.default,
        bipolar: Boolean(spec.bipolar), format: spec.format,
      }, { ...opts, size: 'sm' });
    }

    mountKitSegmented(actionRow, this.scope, this.bridge, { key: 'velocityCurve', label: isEs ? 'Curva Vel.' : 'Vel Curve', choices: CURVES, default: 0 }, opts);
    mountKitToggle(actionRow, this.scope, this.bridge, { key: 'diagnosticTone', label: 'DIAG 440Hz', default: 0 }, opts);
    mountKitToggle(actionRow, this.scope, this.bridge, { key: 'freeze', label: 'FREEZE', default: 0 }, opts);

    const masterCard = createKitCard(this.el, {
      id: 'mcs48-master',
      title: isEs ? 'Salida Master & Telemetría' : 'Master Output & Telemetry',
      hasHeaderActions: true,
    });
    createKitStatusPill(masterCard.actionsEl, { label: '8-BIT R2R DAC', lit: true });
    const cpuPill = createKitStatusPill(masterCard.actionsEl, { label: 'CPU', value: 'RUNNING', lit: true });
    cpuPill.pillEl.dataset.el = 'cpu-status';

    const masterRow = document.createElement('div');
    masterRow.className = 'abd-kit-row abd-kit-row--between';
    const canvas = document.createElement('canvas');
    canvas.className = 'mcs48-scope-canvas';
    canvas.width = 180;
    canvas.height = 84;
    const vuMount = document.createElement('div');
    vuMount.dataset.mount = 'vu';
    masterRow.append(canvas, vuMount);

    const lcd = document.createElement('div');
    lcd.className = 'abd-kit-lcd';
    lcd.innerHTML = `
      <div class="abd-kit-lcd-line abd-kit-lcd-line--sub">INTEL 8048 / 8049 MICROCONTROLLER DIAGNOSTICS</div>
      <div class="abd-kit-lcd-line">PC <span data-tel="pc">0x000</span> · A <span data-tel="a">0x00</span> · PSW <span data-tel="psw">0x00</span> · <span data-tel="bank">BANK 0</span></div>
      <div class="abd-kit-lcd-line">CYCLES <span data-tel="cycles">0</span> · NOTE <span data-tel="note">–</span> · LVL <span data-tel="level">0 %</span></div>
      <div class="abd-kit-lcd-line abd-kit-lcd-line--sub">CMD <span data-tel="command">–</span> · OVR <span data-tel="overruns">0</span> · UND <span data-tel="underruns">0</span></div>
      <div class="abd-kit-lcd-line abd-kit-lcd-line--sub" data-el="fault" hidden></div>`;
    masterCard.bodyEl.append(masterRow, lcd);

    this._mountScopeAndMeter(canvas, vuMount);
  }

  _mountScopeAndMeter(canvas, vuMount) {
    try {
      const comp = typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : null;
      this.miniScope = new MiniWaveScope(canvas, {
        lineColor: comp?.getPropertyValue('--color-accent')?.trim() || 'currentColor',
        gridColor: comp?.getPropertyValue('--color-border-subtle')?.trim() || 'currentColor',
        stepped: true, bits: 8,
      });
      this.miniScope.start();
    } catch { /* JSDOM fallback */ }
    try {
      this.vuMeter = new VuMeter(vuMount, { channels: 2, orientation: 'vertical' });
    } catch { /* JSDOM fallback */ }
  }

  sync(state = {}) {
    this.scope.sync(state, this.bridge);
    const sounding = Boolean(state.sounding || state.gate || state.diagnosticTone || (state.level && state.level > 0.01));
    this.gatePill?.setLit(sounding);

    const rawNote = state.activeNote ?? state.note;
    const note = Number.isFinite(rawNote) && rawNote >= 0 ? rawNote : null;
    this.notePill?.setValue(note !== null ? `#${note}` : '–');

    const a4 = state.tuningA4 || 440.0;
    const hasFreq = note !== null || Boolean(state.frequency);
    const freq = state.frequency || (hasFreq ? a4 * Math.pow(2.0, ((note || 69) - 69) / 12.0) : 0);
    this.freqPill?.setValue(hasFreq ? `${freq.toFixed(1)} Hz` : '–');

    const sFreq = state.frequency || (note !== null ? a4 * Math.pow(2.0, (note - 69) / 12.0) : 440.0);
    this.miniScope?.updateFromEngine({ level: state.level ? Number(state.level) : (sounding ? 0.75 : 0), frequency: sFreq, sounding });
    const lvl = state.level || (sounding ? 0.7 : 0);
    this.vuMeter?.setLevels({ left: lvl * 0.95, right: lvl });

    const setTel = (id, text) => {
      const node = this.el.querySelector(`[data-tel="${id}"]`);
      if (node) node.textContent = text;
    };
    setTel('pc', hex(state.pc, 3));
    setTel('a', hex(state.acc ?? state.a, 2));
    setTel('psw', hex(state.psw, 2));
    setTel('bank', state.bank !== undefined ? `BANK ${state.bank}` : 'BANK 0');
    setTel('cycles', Number(state.cycles || 0).toLocaleString());
    setTel('note', note !== null ? `#${note}` : '–');
    setTel('level', `${Math.round(100 * Number(state.level || 0))} %`);
    setTel('command', state.lastCommand ? String(state.lastCommand) : '–');
    setTel('overruns', String(state.overruns || state.droppedCommands || 0));
    setTel('underruns', String(state.underruns || 0));
  }

  setParamVisual(key, value) { this.scope.setParamVisual(key, value); }
  setModulation(key, normDelta) { this.scope.setModulation(key, normDelta); }
  setLocale(locale) { this.locale = locale === 'es' ? 'es' : 'en'; this.render(); }

  destroyChildren() {
    this.miniScope?.stop?.(); this.miniScope = null;
    this.vuMeter?.destroy?.(); this.vuMeter = null;
    this.scope.destroy();
  }

  destroy() {
    this.destroyChildren();
    this.el.remove();
  }
}
