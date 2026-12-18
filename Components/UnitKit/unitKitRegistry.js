/**
 * ABDShared — Components/UnitKit/unitKitRegistry.js
 * Global defaults & future per-unit override registry for Synth Engines & FX Faceplates.
 * Changing a default here (e.g. skin, knobSizes, showKnobValue) updates every consumer.
 * Strictly < 200 lines.
 */

import { Knob } from '../knob.js';
import { Toggle } from '../toggle.js';
import { Select } from '../select.js';
import { Segmented } from '../segmented.js';
import { Slider } from '../slider.js';
import { NumberBox } from '../Controls/NumberBox.js';
import { Switch } from '../Controls/Switch.js';
import { EffectLEDButton } from '../Controls/EffectLEDButton.js';

const CANONICAL_COMPONENTS = Object.freeze({
  knob: Knob,
  toggle: Toggle,
  select: Select,
  segmented: Segmented,
  slider: Slider,
  numberbox: NumberBox,
  hwSwitch: Switch,
  ledButton: EffectLEDButton,
});

const DEFAULT_CONTROL_MAP = Object.freeze({
  continuous: 'knob',
  boolean: 'toggle',
  toggle: 'toggle',
  choice: 'segmented',
  select: 'select',
  discrete: 'select',
  meter: 'status-pill',
  display: 'lcd',
  action: 'button',
});

const DEFAULT_STATE = {
  skin: 'ms2000',
  showKnobValue: true,
  showFaderValue: true,
  knobTicks: false,
  expandMode: 'inline',
  instanceLayout: 'switcher',
  controlMap: { ...DEFAULT_CONTROL_MAP },
  expandedControlMap: {},
  knobSizes: {
    xs: 28,
    sm: 34,
    md: 38,
    lg: 48,
  },
  faderSizes: {
    sm: 88,
    md: 120,
    lg: 156,
  },
};

const unitOverrides = new Map();

export function getUnitKitDefaults() {
  return {
    skin: DEFAULT_STATE.skin,
    showKnobValue: DEFAULT_STATE.showKnobValue,
    showFaderValue: DEFAULT_STATE.showFaderValue,
    knobTicks: DEFAULT_STATE.knobTicks,
    expandMode: DEFAULT_STATE.expandMode,
    instanceLayout: DEFAULT_STATE.instanceLayout,
    controlMap: { ...DEFAULT_STATE.controlMap },
    expandedControlMap: { ...DEFAULT_STATE.expandedControlMap },
    knobSizes: { ...DEFAULT_STATE.knobSizes },
    faderSizes: { ...DEFAULT_STATE.faderSizes },
  };
}

export function configureUnitKitDefaults(partial = {}) {
  if (typeof partial.skin === 'string' && partial.skin) DEFAULT_STATE.skin = partial.skin;
  if (typeof partial.showKnobValue === 'boolean') DEFAULT_STATE.showKnobValue = partial.showKnobValue;
  if (typeof partial.showFaderValue === 'boolean') DEFAULT_STATE.showFaderValue = partial.showFaderValue;
  if (partial.knobTicks !== undefined) DEFAULT_STATE.knobTicks = partial.knobTicks;
  if (typeof partial.expandMode === 'string' && partial.expandMode) DEFAULT_STATE.expandMode = partial.expandMode;
  if (typeof partial.instanceLayout === 'string' && partial.instanceLayout) DEFAULT_STATE.instanceLayout = partial.instanceLayout;
  if (partial.controlMap && typeof partial.controlMap === 'object') {
    DEFAULT_STATE.controlMap = { ...DEFAULT_STATE.controlMap, ...partial.controlMap };
  }
  if (partial.expandedControlMap && typeof partial.expandedControlMap === 'object') {
    DEFAULT_STATE.expandedControlMap = { ...DEFAULT_STATE.expandedControlMap, ...partial.expandedControlMap };
  }
  if (partial.knobSizes && typeof partial.knobSizes === 'object') {
    for (const k of ['xs', 'sm', 'md', 'lg']) {
      if (Number.isFinite(partial.knobSizes[k]) && partial.knobSizes[k] > 0) {
        DEFAULT_STATE.knobSizes[k] = partial.knobSizes[k];
      }
    }
  }
  if (partial.faderSizes && typeof partial.faderSizes === 'object') {
    for (const k of ['sm', 'md', 'lg']) {
      if (Number.isFinite(partial.faderSizes[k]) && partial.faderSizes[k] > 0) {
        DEFAULT_STATE.faderSizes[k] = partial.faderSizes[k];
      }
    }
  }
  return getUnitKitDefaults();
}

export function registerUnitOverride(unitId, overrideSpec = {}) {
  if (!unitId || typeof unitId !== 'string') return;
  unitOverrides.set(unitId, { ...overrideSpec });
}

export function unregisterUnitOverride(unitId) {
  return unitOverrides.delete(unitId);
}

export function getUnitOverride(unitId) {
  return unitOverrides.get(unitId) || null;
}

export function clearUnitOverrides() {
  unitOverrides.clear();
}

export function resolveUnitContext(unitId = '', callOptions = {}) {
  const reg = (unitId && unitOverrides.get(unitId)) || {};
  const skin = callOptions.skin || reg.skin || DEFAULT_STATE.skin;
  const showKnobValue = callOptions.showKnobValue ?? reg.showKnobValue ?? DEFAULT_STATE.showKnobValue;
  const showFaderValue = callOptions.showFaderValue ?? reg.showFaderValue ?? DEFAULT_STATE.showFaderValue;
  const knobTicks = callOptions.knobTicks ?? reg.knobTicks ?? DEFAULT_STATE.knobTicks;
  const expandMode = callOptions.expandMode || reg.expandMode || DEFAULT_STATE.expandMode;
  const instanceLayout = callOptions.instanceLayout || reg.instanceLayout || DEFAULT_STATE.instanceLayout;
  const controlMap = {
    ...DEFAULT_STATE.controlMap,
    ...(reg.controlMap || {}),
    ...(callOptions.controlMap || {}),
  };
  const expandedControlMap = {
    ...DEFAULT_STATE.expandedControlMap,
    ...(reg.expandedControlMap || {}),
    ...(callOptions.expandedControlMap || {}),
  };
  const knobSizes = {
    ...DEFAULT_STATE.knobSizes,
    ...(reg.knobSizes || {}),
    ...(callOptions.knobSizes || {}),
  };
  const faderSizes = {
    ...DEFAULT_STATE.faderSizes,
    ...(reg.faderSizes || {}),
    ...(callOptions.faderSizes || {}),
  };
  const customComponents = {
    ...(reg.components || {}),
    ...(callOptions.components || {}),
  };

  return {
    unitId, skin, showKnobValue, showFaderValue, knobTicks, expandMode, instanceLayout,
    controlMap, expandedControlMap, knobSizes, faderSizes,
    resolveControlKind(spec = {}, zone = 'basic') {
      if (spec.kind) return spec.kind;
      const inferredRole = spec.isSwitch
        ? 'toggle'
        : (spec.choices ? (spec.choices.length <= 4 && (spec.segmented || spec.role === 'choice') ? 'choice' : 'discrete') : 'continuous');
      const role = spec.role || inferredRole;
      const alias = role === 'boolean' ? 'toggle' : (role === 'select' ? 'discrete' : role);
      const map = zone === 'expanded' ? { ...controlMap, ...expandedControlMap } : controlMap;
      const resolved = map[role] || map[alias] || map[inferredRole] || 'knob';
      if (resolved === 'segmented' && Array.isArray(spec.choices) && spec.choices.length > 4) return 'select';
      return resolved;
    },
    resolveKnobSize(sizeOrVariant = 'md') {
      if (typeof sizeOrVariant === 'number' && Number.isFinite(sizeOrVariant) && sizeOrVariant > 0) {
        return sizeOrVariant;
      }
      return knobSizes[sizeOrVariant] ?? knobSizes.md;
    },
    resolveFaderSize(sizeOrVariant = 'md') {
      if (typeof sizeOrVariant === 'number' && Number.isFinite(sizeOrVariant) && sizeOrVariant > 0) {
        return sizeOrVariant;
      }
      return faderSizes[sizeOrVariant] ?? faderSizes.md;
    },
    resolveComponent(kind) {
      return customComponents[kind] || CANONICAL_COMPONENTS[kind] || null;
    },
  };
}
