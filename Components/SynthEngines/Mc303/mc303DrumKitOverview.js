/**
 * ABDShared — Components/SynthEngines/Mc303/mc303DrumKitOverview.js
 * Compact Kit Mixer Overview table with content-visibility: auto, Edited/All toggle & Reset.
 * Strictly < 160 lines. 0 #hex/rgb literals.
 */

import { createKitCard } from '../../UnitKit/index.js';
import { escHtml } from '../Common/engineUserPresetsStore.js';
import { MC303_DRUM_PAD_DEFAULTS, MC303_DRUM_QUICK_NOTES } from './mc303ParamSpecs.js';

const PAD_FIELDS = Object.keys(MC303_DRUM_PAD_DEFAULTS);

export class Mc303DrumKitOverview {
  constructor(paneEl, bridge, options = {}) {
    this.paneEl = paneEl;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.onSelectNote = options.onSelectNote;
    this.onResetPad = options.onResetPad;
    this.onResetKit = options.onResetKit;
    this.editedOnly = false;
    this.render();
  }

  _readPad(note) {
    const st = this.bridge?.getState?.() || {};
    const val = (f) => {
      const v = st[`drum.${note}.${f}`] ?? this.bridge?.getParam?.(`drum.${note}.${f}`);
      return Number.isFinite(Number(v)) ? Number(v) : MC303_DRUM_PAD_DEFAULTS[f];
    };
    const edited = PAD_FIELDS.some((f) => Math.abs(val(f) - MC303_DRUM_PAD_DEFAULTS[f]) > 0.01);
    return {
      pitch: Math.round(val('pitch')),
      level: Math.round(val('level') * 127),
      pan: Math.round(val('pan') * 63),
      reverb: Math.round(val('reverb') * 127),
      chorus: Math.round(val('chorus') * 127),
      edited,
    };
  }

  render() {
    if (!this.paneEl) return;
    const es = this.locale === 'es';
    const kitName = this.bridge?.getActiveDrumKitName?.() || '';
    const title = kitName
      ? `${es ? 'Resumen Mezcla Kit' : 'Kit Mixer Overview'} · ${kitName}`
      : (es ? 'Resumen Mezcla Kit' : 'Kit Mixer Overview');
    const card = createKitCard(null, {
      id: 'mc303-kit-overview',
      title,
      hasHeaderActions: true,
    });
    this.paneEl.replaceChildren(card.cardEl);

    const toggleLbl = this.editedOnly
      ? (es ? 'Solo editados' : 'Edited only')
      : (es ? 'Todos los del Kit' : 'All Kit Pads');
    card.actionsEl.innerHTML = `
      <button type="button" class="btn btn-xs btn-outline" data-act="toggle-edited-only" aria-pressed="${this.editedOnly}">${escHtml(toggleLbl)}</button>
      <button type="button" class="btn btn-xs btn-outline" data-act="reset-kit">Reset Kit</button>`;

    const dynNotes = this.bridge?.getDrumKitNotes?.();
    const baseList = Array.isArray(dynNotes) && dynNotes.length
      ? dynNotes.map((note) => {
          const lbl = this.bridge?.getDrumPadLabel?.(note) || `#${note}`;
          return { note, en: lbl, es: lbl };
        })
      : MC303_DRUM_QUICK_NOTES;
    const rows = baseList
      .map((item) => ({ ...item, vals: this._readPad(item.note) }))
      .filter((r) => !this.editedOnly || r.vals.edited);

    const wrap = document.createElement('div');
    wrap.className = 'abd-kit-overview-table-wrap';
    wrap.style.contentVisibility = 'auto';
    wrap.innerHTML = `
      <table class="abd-kit-overview-table tabular-nums">
        <thead>
          <tr><th>#Note</th><th>${es ? 'Nombre / Onda' : 'Name / Wave'}</th><th>Pitch</th><th>Level</th><th>Pan</th><th>Rev</th><th>Cho</th><th></th></tr>
        </thead>
        <tbody>
          ${rows.length === 0 ? `<tr><td colspan="8">${es ? 'Sin pads editados' : 'No edited pads'}</td></tr>` : rows.map((r) => `
            <tr data-overview-note="${r.note}" data-edited="${r.vals.edited ? 'true' : 'false'}">
              <td>#${r.note}</td>
              <td>${escHtml(r[this.locale])}</td>
              <td>${r.vals.pitch > 0 ? `+${r.vals.pitch}` : r.vals.pitch}</td>
              <td>${r.vals.level}</td>
              <td>${r.vals.pan === 0 ? 'C' : (r.vals.pan > 0 ? `R${r.vals.pan}` : `L${Math.abs(r.vals.pan)}`)}</td>
              <td>${r.vals.reverb}</td>
              <td>${r.vals.chorus}</td>
              <td><button type="button" class="btn btn-xs btn-outline" data-reset-note="${r.note}">Reset</button></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    card.bodyEl.appendChild(wrap);

    card.actionsEl.querySelector('[data-act="toggle-edited-only"]')?.addEventListener('click', () => {
      this.editedOnly = !this.editedOnly;
      this.render();
    });
    card.actionsEl.querySelector('[data-act="reset-kit"]')?.addEventListener('click', () => {
      this.onResetKit?.();
      this.render();
    });
    wrap.querySelector('tbody')?.addEventListener('click', (e) => {
      const resetBtn = e.target.closest('[data-reset-note]');
      if (resetBtn) {
        e.stopPropagation();
        this.onResetPad?.(Number(resetBtn.dataset.resetNote));
        this.render();
        return;
      }
      const tr = e.target.closest('[data-overview-note]');
      if (tr) this.onSelectNote?.(Number(tr.dataset.overviewNote));
    });
  }

  sync() { this.render(); }
  destroy() { if (this.paneEl) this.paneEl.innerHTML = ''; }
}
