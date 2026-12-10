/**
 * ABDShared -- Components/FxFaceplates/faceplates/Re201Faceplate.js
 * Space Echo RE-201 19'' Rack Faceplate sobre UnitFxShell + UnitKit (`0` overrides, TapeEchoVisual).
 * Strictly < 150 lines. 0 #hex/rgb.
 */

import { TapeEchoVisual } from '../../Controls/TapeEchoVisual.js';
import { UnitFxShell, mountKitKnob } from '../../UnitKit/index.js';
import { RE201_MODES, RE201_SYNC_DIVISIONS, RE201_ALL_KNOBS } from './re201Config.js';

export class Re201Faceplate {
  constructor(container, bridge, options = {}) {
    this.bridge = bridge;
    this.algoId = 'space_echo';
    this.tapeVisual = null;
    this.isSync = false;
    this.syncDiv = 2;

    this.shell = new UnitFxShell(container, bridge, {
      algoId: 'space_echo',
      className: 'abd-fx-chassis-shell abd-re201-faceplate',
      title: 'ROLAND RE-201 SPACE ECHO CHASSIS',
      subtitle: 'VINTAGE 3-HEAD TAPE TRANSPORT',
      knobSize: 'sm',
      params: RE201_ALL_KNOBS.map((p) => ({
        key: p.key, label: p.label, min: 0, max: 1, defaultValue: p.defaultVal, format: p.fmt, size: 'sm',
      })),
      mountVisual: (visHost, sh) => this._mountVisual(visHost, sh),
      onParamInput: (k, v) => {
        if (k === 'rate') this.tapeVisual?.setBpm?.(Math.round(60 + v * 120));
      },
      onSync: (st) => this._syncVisual(st),
    }, options);

    this.el = this.shell.el;
    for (const p of RE201_ALL_KNOBS) {
      const cell = this.el.querySelector(`[data-param-id="${p.key}"]`);
      if (cell) {
        cell.id = `mount-${p.key}`;
        const vEl = cell.querySelector('.abd-kit-val');
        if (vEl) vEl.id = `val-${p.key}`;
      }
    }
  }

  getModeNames() { return RE201_MODES.map((m) => m.label); }

  _mountVisual(visHost, sh) {
    const divsHtml = RE201_SYNC_DIVISIONS.map((d, i) => `<button type="button" class="btn btn-xs btn-outline abd-re201-div-btn${i === this.syncDiv ? ' is-active' : ''}" data-div="${i}">${d}</button>`).join('');
    visHost.innerHTML = `
      <div class="abd-kit-pane-body">
        <div class="abd-kit-row abd-kit-row--between">
          <div id="re201-tape-box"></div>
          <div class="abd-kit-cell abd-kit-cell--wide">
            <div id="mount-mode-selector"></div>
            <span class="abd-kit-val" id="val-mode-selector">${RE201_MODES[0].label}</span>
          </div>
        </div>
        <div class="abd-kit-row">
          <button type="button" class="abd-kit-btn abd-re201-sync-btn" id="btn-re201-sync">SYNC</button>
          <div class="abd-kit-row" id="re201-divs">${divsHtml}</div>
        </div>
      </div>`;

    const tb = visHost.querySelector('#re201-tape-box');
    if (tb) { try { this.tapeVisual = new TapeEchoVisual(tb, { width: 340, height: 74 }); } catch {} }

    const modeMount = visHost.querySelector('#mount-mode-selector');
    if (modeMount) {
      mountKitKnob(modeMount, sh.scope, this.bridge, {
        key: 'mode', label: 'MODE SELECTOR', min: 0, max: 11, intStep: true, defaultValue: 0, showValue: false, size: 'lg',
      }, {
        locale: sh.locale, context: sh.context,
        onParamInput: (_k, v) => this.onModeChange(Math.min(11, Math.max(0, Math.round(v)))),
      });
      const cycle = (dir) => {
        const cur = Math.round(this.bridge?.getParam?.('mode') ?? 0);
        const next = (cur + dir + 12) % 12;
        sh.scope.setParamVisual('mode', next);
        this.onModeChange(next);
      };
      modeMount.addEventListener('click', (e) => cycle(e.shiftKey ? -1 : 1));
      modeMount.addEventListener('contextmenu', (e) => { e.preventDefault(); cycle(-1); });
    }

    const syncBtn = visHost.querySelector('#btn-re201-sync');
    syncBtn?.addEventListener('click', () => {
      this.isSync = !this.isSync;
      this.bridge?.setParam?.('syncEnabled', this.isSync ? 1 : 0);
      syncBtn.classList.toggle('is-active', this.isSync);
      this.tapeVisual?.setSyncEnabled?.(this.isSync);
    });
    visHost.querySelectorAll('.abd-re201-div-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        this.syncDiv = parseInt(e.currentTarget.dataset.div || '2', 10);
        this.bridge?.setParam?.('syncDivision', this.syncDiv);
        visHost.querySelectorAll('.abd-re201-div-btn').forEach((b) => b.classList.toggle('is-active', b === e.currentTarget));
        this.tapeVisual?.setSyncDivision?.(this.syncDiv);
      });
    });

    return () => { this.tapeVisual?.destroy?.(); this.tapeVisual = null; };
  }

  onModeChange(idx) {
    const safe = Math.min(11, Math.max(0, Math.round(idx)));
    this.bridge?.setParam?.('mode', safe);
    const root = this.el || this.shell?.el;
    const lbl = root?.querySelector('#val-mode-selector');
    if (lbl && RE201_MODES[safe]) lbl.textContent = RE201_MODES[safe].label;
    this.tapeVisual?.setMode?.(safe);
    const modalPresets = document.querySelector('#fx-modal-presets');
    if (modalPresets?.querySelector(`option[value="${safe}"]`)) modalPresets.value = String(safe);
  }

  _syncVisual(st = {}) {
    const root = this.el || this.shell?.el;
    if (!root) return;
    const curMode = Math.min(11, Math.max(0, Math.round(st.mode ?? 0)));
    const lbl = root.querySelector('#val-mode-selector');
    if (lbl && RE201_MODES[curMode]) lbl.textContent = RE201_MODES[curMode].label;
    this.tapeVisual?.setMode?.(curMode);
    this.isSync = Boolean(st.syncEnabled ?? st.sync ?? false);
    root.querySelector('#btn-re201-sync')?.classList.toggle('is-active', this.isSync);
    this.tapeVisual?.setSyncEnabled?.(this.isSync);
    this.syncDiv = Number(st.syncDivision ?? 2);
    root.querySelectorAll('.abd-re201-div-btn').forEach((b) => b.classList.toggle('is-active', parseInt(b.dataset.div || '2', 10) === this.syncDiv));
    this.tapeVisual?.setSyncDivision?.(this.syncDiv);
    if (st.bpm) this.tapeVisual?.setBPM?.(st.bpm);
  }

  syncFromBridge() { this.shell.syncFromBridge(); }

  setParamVisual(key, value) {
    this.shell.setParamVisual(key, value);
    const root = this.el || this.shell?.el;
    if (key === 'mode') this.onModeChange(value);
    else if (key === 'syncEnabled' || key === 'sync') {
      this.isSync = Boolean(value);
      root?.querySelector('#btn-re201-sync')?.classList.toggle('is-active', this.isSync);
      this.tapeVisual?.setSyncEnabled?.(this.isSync);
    } else if (key === 'syncDivision') {
      this.syncDiv = Number(value);
      root?.querySelectorAll('.abd-re201-div-btn').forEach((b) => b.classList.toggle('is-active', parseInt(b.dataset.div || '2', 10) === this.syncDiv));
      this.tapeVisual?.setSyncDivision?.(this.syncDiv);
    }
  }

  setModulation(key, normDelta) { this.shell.setModulation(key, normDelta); }
  setLocale(locale) { this.shell.setLocale(locale); }
  destroy() { this.shell.destroy(); }
}

export function createRe201Faceplate(container, bridge, options) {
  return new Re201Faceplate(container, bridge, options);
}
