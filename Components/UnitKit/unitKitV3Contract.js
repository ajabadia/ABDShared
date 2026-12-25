/**
 * ABDShared — Components/UnitKit/unitKitV3Contract.js
 * UnitKit v3 declarative hierarchy: Capas > Bloques > Elementos > Variaciones
 * with pure paramId -> CDD v2.0 contract resolution.
 * Strictly < 200 lines. 0 #hex/rgb literals.
 */

import { mountKitBlock } from './unitKitBlocks.js';
import { resolveUnitContext } from './unitKitRegistry.js';

export const CHASSIS_SURFACES = Object.freeze(['metal-brushed', 'anodized-dark', 'powder-coated', 'polycarbonate']);
export const CHASSIS_CHEEKS = Object.freeze(['wood-walnut', 'wood-rosewood', 'rack-ears', 'none']);
export const CONTROL_VARIANTS = Object.freeze([
  'ms2000', 'junio', 'roland-alpha', 'moog-fluted', 'chicken-head',
  'encoder-endless', 'fader-led', 'rocker-switch',
]);

export function indexCddParameters(cddSpec) {
  if (cddSpec instanceof Map) return cddSpec;
  const map = new Map();
  const list = Array.isArray(cddSpec?.parameters) ? cddSpec.parameters : (Array.isArray(cddSpec) ? cddSpec : []);
  for (const p of list) {
    if (!p?.id) continue;
    map.set(p.id, p);
    if (p.key && p.key !== p.id) map.set(p.key, p);
  }
  return map;
}

export function resolveCddControlSpec(controlDef = {}, cddIndexOrSpec = null) {
  const paramId = controlDef.paramId || controlDef.id || controlDef.key || '';
  const idx = cddIndexOrSpec ? indexCddParameters(cddIndexOrSpec) : null;
  const cdd = (paramId && idx?.get(paramId)) || null;
  if (!cdd) return { ...controlDef, id: paramId, key: controlDef.key || paramId };

  const choices = Array.isArray(cdd.choices) ? cdd.choices : (Array.isArray(cdd.options) ? cdd.options : controlDef.choices);
  const type = cdd.type || 'continuous';
  const defaultKind = controlDef.kind || (type === 'boolean' ? 'toggle' : (choices?.length ? (choices.length <= 4 ? 'segmented' : 'select') : 'knob'));
  return {
    ...controlDef,
    id: cdd.id,
    key: controlDef.key || cdd.key || cdd.id,
    paramId: cdd.id,
    kind: defaultKind,
    label: controlDef.label || cdd.name || cdd.label || cdd.id,
    labelEs: controlDef.labelEs || cdd.nameEs || cdd.labelEs || cdd.name || cdd.id,
    min: controlDef.min ?? cdd.hostMin ?? cdd.min ?? 0,
    max: controlDef.max ?? cdd.hostMax ?? cdd.max ?? 1,
    defaultValue: controlDef.defaultValue ?? cdd.hostDefault ?? cdd.default ?? 0,
    unit: controlDef.unit ?? cdd.unit ?? '',
    bipolar: controlDef.bipolar ?? (type === 'bipolar' || cdd.curve === 'SymBipolar'),
    log: controlDef.log ?? (cdd.curve === 'Exponential' || cdd.curve === 'Log'),
    intStep: controlDef.intStep ?? (type === 'choice' || type === 'discrete' || type === 'boolean'),
    choices,
    tooltip: controlDef.tooltip || cdd.description || cdd.tooltip || '',
  };
}

export function resolveVariationCascade({ suiteDefaults = {}, uiDefaults = {}, blockSkin = {}, controlSpec = {} } = {}) {
  const variant = controlSpec.variant || blockSkin.variant || uiDefaults.variant || suiteDefaults.variant || 'ms2000';
  const size = controlSpec.size || blockSkin.size || uiDefaults.size || suiteDefaults.size || 'md';
  const accent = controlSpec.accent || blockSkin.accent || uiDefaults.accent || suiteDefaults.accent || '';
  return { variant, size, accent, skin: variant };
}

function hydrateBlockV3(block, cddIndex, uiDefaults) {
  const blockSkin = block.skin || {};
  const hydrate = (list = []) => list.map((ctrl) => {
    const base = resolveCddControlSpec(ctrl, cddIndex);
    const v = resolveVariationCascade({ uiDefaults, blockSkin, controlSpec: base });
    return { ...base, variant: v.variant, size: v.size, accent: v.accent };
  });
  const subgroups = Array.isArray(block.subgroups) ? block.subgroups : null;
  const subgroupBasic = subgroups ? subgroups.flatMap((sg) => sg.controls || []) : [];
  return {
    ...block,
    basic: hydrate(block.basic || (subgroupBasic.length ? subgroupBasic : block.params || [])),
    expanded: hydrate(block.expanded || []),
  };
}

export function mountUnitKitV3Surface(host, scope, bridge, layoutSpec = {}, options = {}) {
  if (!host) return null;
  const locale = options.locale === 'es' ? 'es' : 'en';
  const cddIndex = indexCddParameters(options.cddSpec || layoutSpec.cddSpec || null);
  const uiDefaults = layoutSpec.uiDefaults || {};
  const chassisCfg = layoutSpec.chassis || {};
  const surface = CHASSIS_SURFACES.includes(chassisCfg.surface) ? chassisCfg.surface : 'anodized-dark';
  const cheeks = CHASSIS_CHEEKS.includes(chassisCfg.cheeks) ? chassisCfg.cheeks : 'none';

  const root = document.createElement('div');
  root.className = 'abd-kit-surface abd-kit-v3-chassis';
  root.dataset.chassisSurface = surface;
  root.dataset.chassisCheeks = cheeks;
  if (chassisCfg.screws !== false) root.dataset.chassisScrews = 'true';

  const grid = document.createElement('div');
  grid.className = 'abd-kit-grid abd-kit-grid--blocks abd-kit-v3-grid';
  root.appendChild(grid);
  host.appendChild(root);

  const sortedBlocks = [...(layoutSpec.blocks || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const mounted = [];
  for (const rawBlock of sortedBlocks) {
    const block = hydrateBlockV3(rawBlock, cddIndex, uiDefaults);
    const skin = block.skin?.variant || uiDefaults.variant || options.skin || 'ms2000';
    const ctx = resolveUnitContext(options.unitId || layoutSpec.productId || '', { ...options, skin });
    const api = mountKitBlock(grid, scope, bridge, block, {
      ...options, locale, context: ctx, onOpenDrawer: options.onOpenDrawer,
    });
    if (Array.isArray(rawBlock.subgroups) && rawBlock.subgroups.length > 0 && api?.card?.cardEl) {
      api.card.cardEl.dataset.subgroups = rawBlock.subgroups.map((s) => `${s.id}:${s.frame || 'silkscreen'}`).join(',');
    }
    mounted.push(api);
  }

  return {
    root,
    grid,
    blocks: mounted,
    setChassis(next = {}) {
      if (next.surface && CHASSIS_SURFACES.includes(next.surface)) root.dataset.chassisSurface = next.surface;
      if (next.cheeks && CHASSIS_CHEEKS.includes(next.cheeks)) root.dataset.chassisCheeks = next.cheeks;
    },
    destroy() {
      for (const b of mounted) b?.destroy?.();
      root.remove();
    },
  };
}
