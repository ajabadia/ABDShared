/**
 * ABDShared — Components/UnitKit/unitKitBlockLayout.js
 * Group & sub-tab layout helpers for UnitKit v2 declarative blocks (`switcher` vs `split`).
 * Strictly < 90 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { createKitSubTabs } from './unitKitCards.js';
import { mountKitBlock } from './unitKitBlocks.js';
import { resolveUnitContext } from './unitKitRegistry.js';

export function resolveBlocksForLayout(blocks = [], instanceLayout = 'switcher') {
  if (instanceLayout !== 'split') return blocks;
  const out = [];
  for (const b of blocks) {
    if (!Array.isArray(b.instances) || b.instances.length <= 1) {
      out.push(b);
      continue;
    }
    b.instances.forEach((inst, idx) => {
      out.push({
        id: inst.id,
        title: inst.fullTitle || inst.label,
        titleEs: inst.fullTitleEs || inst.labelEs || inst.label,
        graphicType: inst.graphicType || b.graphicType,
        basic: [
          ...(inst.basic || []),
          ...(idx === 0 ? (b.sharedBasic || []) : []),
        ],
        expanded: [
          ...(inst.expanded || []),
          ...(idx === 0 ? (b.sharedExpanded || []) : []),
        ],
      });
    });
  }
  return out;
}

export function mountKitBlockGroup(host, scope, bridge, blocks = [], options = {}) {
  const ctx = options.context || resolveUnitContext(options.unitId, options);
  const resolved = resolveBlocksForLayout(blocks, options.instanceLayout || ctx.instanceLayout);
  const mounted = [];
  for (const sec of resolved) {
    const api = mountKitBlock(host, scope, bridge, sec, {
      ...options,
      context: ctx,
      cardId: options.cardIdPrefix ? `${options.cardIdPrefix}${sec.id}` : sec.id,
    });
    mounted.push(api);
  }
  return {
    blocks: mounted,
    evaluateConditions(state = {}) {
      for (const api of mounted) api.evaluateConditions(state);
    },
    destroy() {
      for (const api of mounted) api.destroy();
    },
  };
}

export function mountKitBlockSubTabs(host, scope, bridge, tabDefs = [], options = {}) {
  const locale = options.locale === 'es' ? 'es' : 'en';
  const tabs = tabDefs.map((t) => ({ id: t.id, label: locale === 'es' ? (t.labelEs || t.label) : t.label }));
  const panes = new Map();
  const groups = [];

  const subTabs = createKitSubTabs(host, {
    tabs,
    activeId: options.activeTabId || tabs[0]?.id,
    ariaLabel: options.ariaLabel || 'Engine Sections',
    onChange: (nextId) => {
      for (const [id, pane] of panes.entries()) pane.hidden = id !== nextId;
      options.onTabChange?.(nextId);
    },
  });

  const active = subTabs.getActiveId();
  for (const t of tabDefs) {
    const pane = document.createElement('div');
    pane.className = options.paneClass || 'abd-kit-subtab-pane';
    pane.dataset.subtabPane = String(t.id);
    pane.hidden = t.id !== active;
    const grp = mountKitBlockGroup(pane, scope, bridge, t.blocks || [], options);
    groups.push(grp);
    panes.set(t.id, pane);
    host.appendChild(pane);
  }

  return {
    subTabs,
    groups,
    selectTab: (id) => subTabs.select(id),
    evaluateConditions(state = {}) {
      for (const g of groups) g.evaluateConditions(state);
    },
    destroy() {
      for (const g of groups) g.destroy();
      subTabs.barEl.remove();
      for (const pane of panes.values()) pane.remove();
    },
  };
}
