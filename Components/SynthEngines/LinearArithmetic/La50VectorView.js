/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/La50VectorView.js
 * Joystick Vectorial 2D Nuke (TrajectoryStick2D 'nuke-orb') + Knobs sincronizados para Roland D-50 / LA-50.
 * Strictly < 165 lines.
 */

import { TrajectoryStick2D } from '../../trajectoryStick2D.js';
import {
  UnitBindingScope,
  createKitCard,
  createKitSubCard,
  mountKitSpecCell,
  resolveUnitContext,
} from '../../UnitKit/index.js';
import { LA50_PARAM_SPECS } from './la50ParamSpecs.js';

const VECTOR_GROUPS = [
  {
    titleEn: '1 · LA BALANCE',
    titleEs: '1 · BALANCE LA',
    items: [
      ['upperBalance', 'upperBalance'],
      ['u.balance', 'balance', 'U P1/P2', 'U P1/P2'],
      ['l.balance', 'balance', 'L P1/P2', 'L P1/P2'],
    ],
  },
  {
    titleEn: '2 · TVF MORPH',
    titleEs: '2 · MORPH TVF',
    items: [
      ['u.p1.tvfCutoff', 'tvfCutoff', 'P1 Cut', 'P1 Corte'],
      ['u.p2.tvfCutoff', 'tvfCutoff', 'P2 Cut', 'P2 Corte'],
      ['u.p1.tvfResonance', 'tvfResonance', 'P1 Reso', 'P1 Reso'],
      ['u.p2.tvfResonance', 'tvfResonance', 'P2 Reso', 'P2 Reso'],
    ],
  },
  {
    titleEn: '3 · FX SPACE',
    titleEs: '3 · ESPACIO FX',
    items: [
      ['u.chorusBalance', 'chorusBalance'],
      ['reverbBalance', 'reverbBalance'],
    ],
  },
];

const LAYER_KEYS = [
  ['upperBalance', 'u.balance', 'l.balance'],
  ['u.p1.tvfCutoff', 'u.p2.tvfCutoff', 'u.p1.tvfResonance', 'u.p2.tvfResonance'],
  ['u.chorusBalance', 'reverbBalance'],
];

export class La50VectorView {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.locale = options.locale === 'es' ? 'es' : 'en';
    this.engineTypeId = options.engineTypeId || 'la50_synth';
    this.context = options.context || resolveUnitContext(this.engineTypeId, options);
    this.onParamInput = typeof options.onParamInput === 'function' ? options.onParamInput : null;
    this.scope = new UnitBindingScope();
    this.stick = null;
    this._lastState = {};

    this.el = document.createElement('div');
    this.el.className = 'la50-vector-view';
    this.render();
    if (this.container) this.container.appendChild(this.el);
  }

  _beginLayerGesture(layerIdx) {
    for (const k of (LAYER_KEYS[layerIdx] || [])) this.bridge?.beginGesture?.(k);
  }

  _endLayerGesture(layerIdx) {
    for (const k of (LAYER_KEYS[layerIdx] || [])) this.bridge?.endGesture?.(k);
  }

  _applyStickChange(layerIdx, { x, y }) {
    const p100 = (v) => Math.max(0, Math.min(100, Math.round(v * 100)));
    const p30 = (v) => Math.max(0, Math.min(30, Math.round(v * 30)));
    if (layerIdx === 0) {
      this.bridge?.setParam?.('upperBalance', p100(x));
      const bal = p100(y);
      this.bridge?.setParam?.('u.balance', bal);
      this.bridge?.setParam?.('l.balance', bal);
      this.onParamInput?.('VECTOR BAL', `U/L:${p100(x)} P:${bal}`);
    } else if (layerIdx === 1) {
      const cut = p100(x);
      const res = p30(y);
      this.bridge?.setParam?.('u.p1.tvfCutoff', cut);
      this.bridge?.setParam?.('u.p2.tvfCutoff', cut);
      this.bridge?.setParam?.('u.p1.tvfResonance', res);
      this.bridge?.setParam?.('u.p2.tvfResonance', res);
      this.onParamInput?.('VECTOR TVF', `CUT:${cut} RES:${res}`);
    } else {
      const cho = p100(x);
      const rev = p100(y);
      this.bridge?.setParam?.('u.chorusBalance', cho);
      this.bridge?.setParam?.('reverbBalance', rev);
      this.onParamInput?.('VECTOR FX', `CHO:${cho} REV:${rev}`);
    }
    this.scope.sync(this.bridge?.getState?.() || {}, this.bridge);
  }

  render() {
    this.stick?.destroy?.();
    this.scope.destroy();
    this.el.replaceChildren();
    const es = this.locale === 'es';
    const tag = this.engineTypeId === 'cm32_synth' ? 'MT-32' : 'D-50';
    const card = createKitCard(this.el, {
      id: 'la50-vector-card',
      bodyClassName: 'abd-kit-block-body la50-vector-card-body',
      title: es ? `Joystick Vectorial 2D ${tag} (Nuke Orb) · Mezcla & Morph en Vivo` : `${tag} 2D Vector Joystick (Nuke Orb) · Live Balance & Morph`,
    });
    const grid = document.createElement('div');
    grid.className = 'abd-kit-grid-2 la50-vector-grid';
    card.bodyEl.appendChild(grid);

    const subStick = createKitSubCard(grid, {
      id: 'la50-stick-box',
      className: 'la50-stick-subcard',
      bodyClassName: 'abd-kit-controls la50-stick-body',
      title: es ? 'Control Vectorial 3 Capas' : '3-Layer Vector Stick',
    });
    const stickHost = document.createElement('div');
    stickHost.className = 'la50-stick-host';
    subStick.bodyEl.appendChild(stickHost);
    this.stick = new TrajectoryStick2D(stickHost, {
      label: `${tag} VECTOR JOYSTICK`,
      variant: 'nuke-orb',
      size: 168,
      numLayers: 3,
      layerNames: ['BALANCE', 'TVF', 'SPACE'],
      labelsPerLayer: [
        { north: 'PART 1', south: 'PART 2', west: 'LOWER', east: 'UPPER' },
        { north: 'RESO', south: 'FLAT', west: 'DARK', east: 'BRIGHT' },
        { north: 'HALL', south: 'NEAR', west: 'DRY', east: 'CHORUS' },
      ],
      hasRecorder: true,
      formatReadout: (layer, { x, y }) => {
        if (layer === 0) return `U/L:${Math.round(x * 100)}% | P1/2:${Math.round(y * 100)}%`;
        if (layer === 1) return `CUT:${Math.round(x * 100)} | RES:${Math.round(y * 30)}`;
        return `CHO:${Math.round(x * 100)}% | REV:${Math.round(y * 100)}%`;
      },
      onDragStart: () => this._beginLayerGesture(this.stick?.activeLayer ?? 0),
      onChange: (layerIdx, coord) => this._applyStickChange(layerIdx, coord),
      onDragEnd: () => this._endLayerGesture(this.stick?.activeLayer ?? 0),
    });

    const subKnobs = createKitSubCard(grid, {
      id: 'la50-vector-knobs',
      className: 'la50-targets-subcard',
      bodyClassName: 'abd-kit-controls la50-targets-body',
      title: es ? 'Destinos Vectoriales Sincronizados' : 'Synchronized Vector Targets',
    });
    const ctrlSize = this.context?.controlMap?.continuous === 'fader' ? 'md' : 'sm';
    const opts = { locale: this.locale, context: this.context, size: ctrlSize, onParamInput: this.onParamInput };
    for (const grp of VECTOR_GROUPS) {
      const box = document.createElement('div');
      box.className = 'la50-vector-group';
      const hdr = document.createElement('span');
      hdr.className = 'abd-kit-shared-label';
      hdr.textContent = es ? grp.titleEs : grp.titleEn;
      const ctrls = document.createElement('div');
      ctrls.className = 'abd-kit-controls la50-vector-group-ctrls';
      box.append(hdr, ctrls);
      subKnobs.bodyEl.appendChild(box);
      for (const [key, specId, customEn, customEs] of grp.items) {
        const sp = LA50_PARAM_SPECS[specId] || LA50_PARAM_SPECS.upperBalance;
        mountKitSpecCell(ctrls, this.scope, this.bridge, {
          ...sp,
          label: customEn || sp.label,
          labelEs: customEs || sp.labelEs,
          key,
        }, opts);
      }
    }
  }

  sync(state = {}) {
    const base = typeof this.bridge?.getState === 'function' ? (this.bridge.getState() || {}) : {};
    this._lastState = { ...base, ...this._lastState, ...state };
    this.scope.sync(this._lastState, this.bridge);
    if (this.stick && !this.stick.isDragging && !this.stick.isPlaying) {
      const num = (k, def) => (Number.isFinite(Number(this._lastState[k])) ? Number(this._lastState[k]) : def);
      this.stick.setValue(0, { x: num('upperBalance', 50) / 100, y: num('u.balance', 50) / 100 }, false);
      this.stick.setValue(1, { x: num('u.p1.tvfCutoff', 60) / 100, y: num('u.p1.tvfResonance', 6) / 30 }, false);
      this.stick.setValue(2, { x: num('u.chorusBalance', 40) / 100, y: num('reverbBalance', 35) / 100 }, false);
    }
  }

  destroy() {
    this.stick?.destroy?.();
    this.stick = null;
    this.scope.destroy();
    this.el.remove();
  }
}
