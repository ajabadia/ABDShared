/**
 * ABDShared — Components/UnitKit/unitEngineShellLcd.js
 * DRY Universal LCD attachment helper (`DisplayStateBus` + `mountUniversalLcd`) for `UnitEngineShell`.
 * Strictly < 90 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createDisplayStateBus } from '../LcdDisplay/displayStateBus.js';
import { mountUniversalLcd } from '../LcdDisplay/universalLcd.js';
import { formatKitValue, resolveSpecLabel } from './unitKitParamMath.js';

export function attachShellUniversalLcd(shell, options = {}) {
  const idleTitle = options.idleTitle
    || shell.bridge?.getPresetName?.()
    || shell.config?.defaultPresetName
    || 'Init';
  const ownsBus = !options.bus;
  const bus = options.bus || createDisplayStateBus({ idleTitle });

  const el = document.createElement('div');
  el.className = options.className || 'abd-kit-shell-lcd';
  el.dataset.el = options.dataEl || 'engine-lcd';

  const host = options.host || shell.auxEl;
  if (host) {
    if (options.prepend === false) host.appendChild(el);
    else host.prepend(el);
  }

  const lcd = mountUniversalLcd(el, {
    variant: options.variant || 'strip',
    inPlace: true,
    lines: options.lines || 1,
    bus,
  });

  const onParamInput = (key, wire, spec) => {
    const lbl = spec ? resolveSpecLabel(spec, shell.locale) : String(key || '');
    const fmt = spec ? formatKitValue(spec, wire, shell.locale) : String(wire);
    bus.showParam(options.sectionTag || 'SYNTH', lbl, fmt);
  };

  const syncFromState = (state) => {
    const name = shell.bridge?.getPresetName?.() || state?.presetName || shell.config?.defaultPresetName;
    if (name) bus.setIdle(name);
  };

  const destroy = () => {
    lcd?.destroy?.();
    el.remove();
    if (ownsBus) bus.destroy();
  };

  return { bus, lcd, el, onParamInput, syncFromState, destroy };
}
