import { announce } from './keyboardAccessibility.js';

export function setCollapsed(ctx, collapsed) {
  const { cfg, container, state: st } = ctx;
  if (!cfg.enableCollapse) return;
  const val = !!collapsed;
  if (val === st.collapsed) return;
  st.collapsed = val;
  const chevron = container.querySelector('.kbd-collapse-btn');
  if (chevron) {
    const label = chevron.querySelector('.kbd-collapse-chevron');
    if (label) label.textContent = st.collapsed ? '▴' : '▾';
    chevron.setAttribute('aria-label', st.collapsed ? 'Expand keyboard' : 'Collapse keyboard');
  }
  if (st.collapsed) {
    container.classList.add('kbd-collapsed');
    if (st.keysWrapper) st.keysWrapper.classList.add('kbd-collapsed');
  } else {
    container.classList.remove('kbd-collapsed');
    if (st.keysWrapper) st.keysWrapper.classList.remove('kbd-collapsed');
  }
  if (cfg.enableAccessibility) announce(ctx, st.collapsed ? 'Keyboard collapsed' : 'Keyboard expanded');
  if (ctx.onCollapseChange) ctx.onCollapseChange(st.collapsed);
}

export function toggleCollapse(ctx) { setCollapsed(ctx, !ctx.state.collapsed); }
