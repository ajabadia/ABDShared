/**
 * ABDShared — Components/SynthEngines/MikroVius/mikroViusMasterBlock.js
 * Standalone-only dedicated rightmost MASTER column: Balance on top + RotaryLedKnob Master Volume.
 * Hidden automatically when MikroViusEnginePanel runs embedded inside ABDMCX0X. < 75 lines.
 */

import { mountKitKnob, safeSetBridgeParam } from '../../UnitKit/index.js';
import { RotaryLedKnob } from '../../rotaryLedKnob.js';
import { MIKROVIUS_MASTER_SPECS } from './mikroViusBlocks.js';

export function mountMikroViusMasterBlock(host, scope, bridge, options = {}) {
  const es = options.locale === 'es';
  const card = document.createElement('section');
  card.className = 'abd-kit-card mviu-master-card';
  card.dataset.blockId = 'master';

  const head = document.createElement('div');
  head.className = 'abd-kit-card-head';
  const title = document.createElement('h3');
  title.className = 'abd-kit-card-title';
  title.textContent = 'MASTER';
  head.appendChild(title);

  const body = document.createElement('div');
  body.className = 'mviu-master-body';

  const balHost = document.createElement('div');
  balHost.className = 'mviu-master-balance-cell';
  const balMounted = mountKitKnob(balHost, scope, bridge, MIKROVIUS_MASTER_SPECS.balance, {
    locale: options.locale, context: options.context, showValue: true, onParamInput: options.onParamInput,
  });

  const volWrap = document.createElement('div');
  volWrap.className = 'abd-kit-cell mviu-master-vol-cell';
  const volLbl = document.createElement('span');
  volLbl.className = 'abd-kit-label';
  volLbl.textContent = es ? MIKROVIUS_MASTER_SPECS.volume.labelEs : MIKROVIUS_MASTER_SPECS.volume.label;
  const volMount = document.createElement('div');
  const volVal = document.createElement('span');
  volVal.className = 'abd-kit-val';

  const rawInit = Number(bridge?.getParam?.('patch_volume') ?? MIKROVIUS_MASTER_SPECS.volume.defaultValue ?? 100);
  const clampedInit = Math.max(0, Math.min(127, Math.round(Number.isFinite(rawInit) ? rawInit : 100)));
  volVal.textContent = String(clampedInit);

  const rotary = new RotaryLedKnob(volMount, {
    size: 56,
    value: clampedInit / 127,
    numLeds: 15,
    ariaLabel: volLbl.textContent,
    onChange: (normVal) => {
      const raw = Math.max(0, Math.min(127, Math.round(normVal * 127)));
      volVal.textContent = String(raw);
      safeSetBridgeParam(bridge, 'patch_volume', raw);
      options.onParamInput?.('patch_volume', raw, MIKROVIUS_MASTER_SPECS.volume);
    },
  });

  scope?.register('patch_volume', rotary, (ev) => {
    const raw = Math.max(0, Math.min(127, Math.round(Number(ev ?? 100))));
    rotary.setValue(raw / 127, false);
    volVal.textContent = String(raw);
  });

  volWrap.append(volLbl, volMount, volVal);
  body.append(balHost, volWrap);
  card.append(head, body);
  host.appendChild(card);

  return {
    el: card,
    destroy() {
      rotary.destroy();
      balMounted?.knob?.destroy?.();
      card.remove();
    },
  };
}
