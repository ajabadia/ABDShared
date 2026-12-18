/**
 * ABDShared — Components/UnitKit/unitKitBitmask.js
 * Bitmask mounters for declarative UnitKit specs. Strictly < 200 lines.
 */

import { Bitmask } from "../Controls/Bitmask.js";
import { getSpecDefault, resolveSpecKey, resolveSpecLabel, safeSetBridgeParam } from "./unitKitParamMath.js";

export function mountKitBitmask(host, scope, bridge, spec, options = {}) {
  const locale = options.locale === "es" ? "es" : "en";
  const key = resolveSpecKey(spec);
  const labelText = resolveSpecLabel(spec, locale, options.t);
  const cell = document.createElement("div");
  cell.className = `abd-kit-cell abd-kit-cell--wide${spec.disabled ? " is-disabled" : ""}`;
  if (key && cell.dataset) cell.dataset.paramId = key;
  if (spec.disabled) cell.setAttribute("aria-disabled", "true");
  const lbl = document.createElement("span");
  lbl.className = "abd-kit-label";
  lbl.textContent = labelText;
  lbl.title = labelText;
  cell.appendChild(lbl);
  const slot = document.createElement("div");
  slot.className = "abd-kit-ctrl-slot";
  cell.appendChild(slot);
  if (host) host.appendChild(cell);

  const ctrl = new Bitmask(slot, {
    bits: spec.bits || [],
    locale,
    value: getSpecDefault(spec),
    disabled: Boolean(spec.disabled),
    ariaLabel: labelText,
    onChange: (mask) => {
      if (spec.disabled) return;
      safeSetBridgeParam(bridge, key, mask);
      options.onParamInput?.(key, mask, spec);
    },
  });
  const spacer = document.createElement("span");
  spacer.className = "abd-kit-val-spacer";
  spacer.setAttribute("aria-hidden", "true");
  spacer.textContent = "\u00A0";
  cell.appendChild(spacer);
  scope?.register(key, ctrl, (raw) => ctrl.setValue?.(raw));
  return { cell, control: ctrl };
}
