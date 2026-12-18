/**
 * ABDShared — Components/UnitKit/unitEngineShellTabs.js
 * Tab set construction and keyboard navigation for UnitEngineShell.
 */

export function buildShellTabs(config = {}) {
  const synthTabs = config.tabs?.length
    ? config.tabs
    : [{ id: 'synth', label: config.synthTabLabel || 'Synth', labelEs: config.synthTabLabelEs || 'Síntesis' }];
  const tabs = config.showPresetsTab === false
    ? [...synthTabs]
    : [{ id: 'presets', label: config.browseTabLabel || 'Presets', labelEs: config.browseTabLabelEs || 'Presets' }, ...synthTabs];
  const presetsIndex = tabs.findIndex((t) => t.id === 'presets');
  const synthIndex = Math.max(0, tabs.findIndex((t) => t.id !== 'presets'));
  const initTab = config.initialTab;
  const initial = typeof initTab === 'string'
    ? Math.max(0, tabs.findIndex((t) => t.id === initTab))
    : Number.isInteger(initTab) ? Math.max(0, Math.min(tabs.length - 1, initTab)) : synthIndex;
  return { tabs, presetsIndex, synthIndex, activeTabIndex: Math.max(0, Math.min(tabs.length - 1, initial)) };
}

export function bindShellTabKeys(el, selectTab) {
  const tabBtns = [...el.querySelectorAll('[role="tab"]')];
  tabBtns.forEach((btn, idx) => btn.addEventListener('click', () => selectTab(idx, false)));
  el.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
    const visible = tabBtns.filter((b) => !b.hidden);
    const cur = visible.indexOf(document.activeElement);
    if (cur < 0 || !visible.length) return;
    const map = { ArrowRight: (cur + 1) % visible.length, ArrowLeft: (cur - 1 + visible.length) % visible.length, Home: 0, End: visible.length - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    const targetIdx = tabBtns.indexOf(visible[map[e.key]]);
    if (targetIdx >= 0) selectTab(targetIdx, true);
  });
}
