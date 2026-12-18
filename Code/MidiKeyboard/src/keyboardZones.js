import { getAllKeyElements } from './keyboardAccessibility.js';

export function applyZoneVisuals(ctx) {
  const st = ctx.state;
  const keys = getAllKeyElements(ctx);
  if (!keys || keys.length === 0) return;

  keys.forEach((keyEl) => {
    keyEl.classList.remove(
      'kbd-in-zone',
      'kbd-in-active-zone',
      'kbd-zone-root',
      'kbd-zone-boundary-low',
      'kbd-zone-boundary-high'
    );
    keyEl.style.removeProperty('--kbd-zone-color');
  });

  if (!st.zones || st.zones.length === 0) return;

  keys.forEach((keyEl) => {
    const midi = parseInt(keyEl.dataset.note, 10);
    if (isNaN(midi)) return;

    for (let i = 0; i < st.zones.length; i++) {
      const zone = st.zones[i];
      if (!zone) continue;
      const low = zone.lowKey ?? zone.low ?? 0;
      const high = zone.highKey ?? zone.high ?? 127;
      const root = zone.rootKey ?? zone.root;
      const isActive = (i === st.activeZoneIndex) || (zone.id != null && zone.id === st.activeZoneIndex);

      if (midi >= low && midi <= high) {
        keyEl.classList.add('kbd-in-zone');
        if (isActive) {
          keyEl.classList.add('kbd-in-active-zone');
        }
        if (zone.color) {
          keyEl.style.setProperty('--kbd-zone-color', zone.color);
        }
        if (root != null && midi === root) {
          keyEl.classList.add('kbd-zone-root');
        }
        if (midi === low) {
          keyEl.classList.add('kbd-zone-boundary-low');
        }
        if (midi === high) {
          keyEl.classList.add('kbd-zone-boundary-high');
        }
      }
    }
  });
}

export function setZones(ctx, zones, activeIndex) {
  const st = ctx.state;
  st.zones = Array.isArray(zones) ? [...zones] : [];
  if (activeIndex !== undefined) {
    st.activeZoneIndex = activeIndex;
  }
  applyZoneVisuals(ctx);
}

export function setActiveZone(ctx, indexOrId) {
  ctx.state.activeZoneIndex = indexOrId;
  applyZoneVisuals(ctx);
}

export function getZones(ctx) {
  return [...ctx.state.zones];
}

export function getActiveZone(ctx) {
  return ctx.state.activeZoneIndex;
}
