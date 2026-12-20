/**
 * ABDShared — Components/UnitKit/unitBlockDrawer.js
 * Cajon lateral reutilizable (UnitKit v2) que monta simultaneamente controles
 * principales (basic), ajuste fino (expanded) y compartidos en sincronia con DSP.
 * Strictly < 200 lines. 0 #hex/rgb literals.
 */

import { createDrawer } from '../Drawer/Drawer.js';
import { UnitBindingScope } from './unitBindingScope.js';
import { evaluateWhen } from './unitKitBlocks.js';
import { mountKitSpecCell } from './unitKitControls.js';
import { resolveSpecKey } from './unitKitParamMath.js';
import { resolveUnitContext } from './unitKitRegistry.js';

const DEFAULT_TEXT = {
  en: { badge: 'PARAMETERS', close: 'Close (Esc)', defaultModule: 'Module', empty: 'No parameters.', primary: 'Primary', expanded: 'Expanded', shared: 'Shared' },
  es: { badge: 'PARÁMETROS', close: 'Cerrar (Esc)', defaultModule: 'Módulo', empty: 'Sin parámetros.', primary: 'Principales', expanded: 'Ajuste fino', shared: 'Comunes' },
};

function resolveLabel(key, loc, labels, t) {
  if (labels?.[key]) return typeof labels[key] === 'function' ? labels[key](loc) : String(labels[key]);
  if (typeof t === 'function') {
    const out = t(`drawer.${key}`);
    if (out && out !== `drawer.${key}`) return out;
  }
  return (DEFAULT_TEXT[loc] || DEFAULT_TEXT.en)[key] || key;
}

export function createBlockDrawer({
  id = 'abd-block-drawer', unitId = 'standalone_synth', side = 'right',
  bridge = null, getLocale = () => 'en', getState = null, t = null,
  labels = null, surfaceClass = '', onParamChange = null, onClose = null,
} = {}) {
  const scope = new UnitBindingScope();
  let drawer = null;
  let cells = [];
  let activeTitle = { en: '', es: '' };
  let activeBlock = null;

  const readState = () => (typeof getState === 'function' ? getState() : bridge?.getState?.()) || {};
  const evalConditions = () => {
    const st = readState();
    for (const c of cells) {
      const ok = evaluateWhen(c.spec.when, st);
      if (c.spec.whenMode === 'disable') c.cell.classList.toggle('is-disabled', !ok);
      else c.cell.hidden = !ok;
    }
  };

  const ensureDrawer = () => {
    if (drawer) return drawer;
    const loc = getLocale() === 'es' ? 'es' : 'en';
    drawer = createDrawer({
      id,
      side,
      title: resolveLabel('badge', loc, labels, t),
      badge: resolveLabel('badge', loc, labels, t),
      closeLabel: labels?.close || (typeof t === 'function' ? t('common.close') : resolveLabel('close', loc, labels, t)),
      onClose: () => {
        scope.destroy();
        cells = [];
        activeBlock = null;
        drawer?.body?.replaceChildren();
        onClose?.();
      },
    });
    if (surfaceClass) {
      const cls = String(surfaceClass).split(/\s+/).filter(Boolean);
      if (cls.length) { drawer.panel?.classList.add(...cls); drawer.body?.classList.add(...cls); }
    }
    return drawer;
  };

  const mountSection = (parent, kind, headingText, specs, ctx, loc) => {
    if (!specs.length) return;
    const sec = document.createElement('section');
    sec.className = 'abd-kit-subcard';
    sec.dataset.drawerSection = kind;
    const h = document.createElement('h4');
    h.className = 'abd-kit-subcard-title';
    h.textContent = headingText;
    const grid = document.createElement('div');
    grid.className = 'abd-kit-controls';
    sec.append(h, grid);
    parent.appendChild(sec);
    const zone = kind === 'primary' ? 'basic' : 'expanded';
    const faderMode = ctx.controlMap?.continuous === 'fader';
    const isBtn = (s) => !['fader', 'knob', 'slider'].includes(ctx.resolveControlKind(s, zone));
    const sliders = faderMode ? specs.filter((s) => !isBtn(s)) : specs;
    const buttons = faderMode ? specs.filter(isBtn) : [];
    const mountOne = (spec) => {
      const res = mountKitSpecCell(grid, scope, bridge, spec, {
        locale: loc, context: ctx, zone,
        onParamInput: (k, v, s) => { evalConditions(); onParamChange?.(k, v, s); },
      });
      if (spec.when && res?.cell) cells.push({ spec, cell: res.cell, key: resolveSpecKey(spec) });
    };
    sliders.forEach(mountOne);
    if (sliders.length && buttons.length) {
      const br = document.createElement('span');
      br.className = 'abd-kit-row-break'; br.setAttribute('aria-hidden', 'true');
      grid.appendChild(br);
    }
    buttons.forEach(mountOne);
  };

  function openBlock(blockSpec = {}, blockApiOrOpts = null, activeInstArg = null) {
    const loc = getLocale() === 'es' ? 'es' : 'en';
    const d = ensureDrawer();
    scope.destroy();
    cells = [];
    d.body.replaceChildren();
    activeBlock = blockSpec;

    const activeInstance = activeInstArg ?? blockApiOrOpts?.activeInstance ?? null;
    const instName = activeInstance ? (loc === 'es' ? (activeInstance.labelEs || activeInstance.label) : activeInstance.label) : '';
    const instTitle = instName ? ` · ${instName}` : '';
    const fallbackTitle = blockSpec.id || resolveLabel('defaultModule', loc, labels, t);
    activeTitle = {
      en: `${blockSpec.title || fallbackTitle}${instTitle}`,
      es: `${blockSpec.titleEs || blockSpec.title || fallbackTitle}${instTitle}`,
    };
    const badge = resolveLabel('badge', loc, labels, t);
    d.setHeader({ title: loc === 'es' ? activeTitle.es : activeTitle.en, badge });

    const hasShared = Boolean(activeInstance && (blockSpec.sharedBasic?.length || blockSpec.sharedExpanded?.length));
    const primarySpecs = hasShared ? [...(activeInstance.basic || [])] : [...(activeInstance?.basic || blockSpec.basic || blockSpec.params || [])];
    const expandedSpecs = hasShared ? [...(activeInstance.expanded || [])] : [...(activeInstance?.expanded || blockSpec.expanded || [])];
    const dedupShared = hasShared ? [...(blockSpec.sharedBasic || []), ...(blockSpec.sharedExpanded || [])] : [];

    if (!primarySpecs.length && !expandedSpecs.length && !dedupShared.length) {
      const empty = document.createElement('p');
      empty.className = 'abd-kit-label';
      empty.textContent = resolveLabel('empty', loc, labels, t);
      d.body.appendChild(empty);
      d.open();
      return;
    }

    const ctx = resolveUnitContext(unitId, { unitId });
    const pLbl = hasShared ? `${resolveLabel('primary', loc, labels, t)} · ${instName}` : resolveLabel('primary', loc, labels, t);
    const eBase = resolveLabel('expanded', loc, labels, t);
    const eLbl = hasShared && expandedSpecs.length ? `${eBase} · ${instName}` : eBase;
    const sLbl = loc === 'es'
      ? (blockSpec.sharedLabelEs || resolveLabel('shared', loc, labels, t))
      : (blockSpec.sharedLabel || resolveLabel('shared', loc, labels, t));

    mountSection(d.body, 'primary', pLbl, primarySpecs, ctx, loc);
    mountSection(d.body, 'expanded', eLbl, expandedSpecs, ctx, loc);
    mountSection(d.body, 'shared', sLbl, dedupShared, ctx, loc);
    scope.sync(readState(), bridge);
    evalConditions();
    d.open();
  }

  function sync() {
    if (!drawer?.isOpen?.()) return;
    scope.sync(readState(), bridge);
    evalConditions();
  }

  function setLocale(loc) {
    if (!drawer) return;
    const norm = loc === 'es' ? 'es' : 'en';
    drawer.setHeader({
      title: norm === 'es' ? activeTitle.es : activeTitle.en,
      badge: resolveLabel('badge', norm, labels, t),
    });
  }

  function destroy() {
    scope.destroy();
    cells = [];
    activeBlock = null;
    drawer?.destroy();
    drawer = null;
  }

  return {
    openBlock, sync, refresh: sync, setLocale, destroy,
    close: () => drawer?.close?.(), isOpen: () => Boolean(drawer?.isOpen?.()),
    getCurrentBlock: () => activeBlock, getDrawer: () => drawer,
  };
}
