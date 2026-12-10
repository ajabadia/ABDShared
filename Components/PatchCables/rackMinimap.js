/**
 * @file rackMinimap.js
 * @brief Proyección de minimapa 2D y navegación por clic para racks modulares.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function computeWorldBounds(modules, viewportRect) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includeRect = (r) => {
    if (!r) return;
    const x = Number(r.x ?? 0);
    const y = Number(r.y ?? 0);
    const w = Math.max(0, Number(r.width ?? 0));
    const h = Math.max(0, Number(r.height ?? 0));
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  };

  for (const m of modules || []) includeRect(m);
  if (viewportRect) includeRect(viewportRect);

  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: 100, height: 100 };
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

/**
 * Calcula las coordenadas proyectadas de módulos y viewport dentro del minimapa.
 */
export function computeMinimapLayout(modules = [], viewportRect = null, minimapSize = { width: 180, height: 110 }, padding = 8) {
  const mw = Math.max(20, Number(minimapSize?.width ?? 180));
  const mh = Math.max(20, Number(minimapSize?.height ?? 110));
  const pad = Math.max(0, Number(padding));
  const bounds = computeWorldBounds(modules, viewportRect);

  const availW = Math.max(1, mw - pad * 2);
  const availH = Math.max(1, mh - pad * 2);
  const scale = Math.min(availW / bounds.width, availH / bounds.height);
  const offsetX = (mw - bounds.width * scale) * 0.5 - bounds.x * scale;
  const offsetY = (mh - bounds.height * scale) * 0.5 - bounds.y * scale;

  const projectRect = (r) => ({
    x: Number(r.x ?? 0) * scale + offsetX,
    y: Number(r.y ?? 0) * scale + offsetY,
    width: Math.max(1, Number(r.width ?? 0) * scale),
    height: Math.max(1, Number(r.height ?? 0) * scale),
  });

  const projectedModules = (modules || []).map((m, idx) => ({
    id: m.id ?? String(idx),
    ...projectRect(m),
  }));

  const projectedViewport = viewportRect ? projectRect(viewportRect) : null;

  const minimapToWorld = (mx, my) => ({
    worldX: (Number(mx) - offsetX) / scale,
    worldY: (Number(my) - offsetY) / scale,
  });

  return {
    bounds,
    scale,
    offsetX,
    offsetY,
    modules: projectedModules,
    viewport: projectedViewport,
    minimapToWorld,
  };
}

/**
 * Renderiza un minimapa SVG interactivo dentro de `container` (solo tokens CSS).
 */
export function createRackMinimap(container, options = {}) {
  const doc = options.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('createRackMinimap requires a Document context');

  const width = Math.max(40, Number(options.width ?? 180));
  const height = Math.max(30, Number(options.height ?? 110));
  const padding = Math.max(0, Number(options.padding ?? 8));
  const onNavigate = typeof options.onNavigate === 'function' ? options.onNavigate : null;

  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'abd-rack-minimap');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('role', 'region');
  svg.setAttribute('aria-label', String(options.ariaLabel ?? 'Rack overview minimap'));

  const bg = doc.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(width));
  bg.setAttribute('height', String(height));
  bg.setAttribute('fill', 'var(--surface-1, var(--bg-panel))');
  bg.setAttribute('stroke', 'var(--border, var(--border-subtle))');
  svg.appendChild(bg);

  const modulesLayer = doc.createElementNS(SVG_NS, 'g');
  modulesLayer.setAttribute('class', 'abd-rack-minimap__modules');
  svg.appendChild(modulesLayer);

  const viewportEl = doc.createElementNS(SVG_NS, 'rect');
  viewportEl.setAttribute('class', 'abd-rack-minimap__viewport');
  viewportEl.setAttribute('fill', 'none');
  viewportEl.setAttribute('stroke', 'var(--accent)');
  viewportEl.setAttribute('stroke-width', '1.5');
  svg.appendChild(viewportEl);

  container?.appendChild?.(svg);

  let latestLayout = computeMinimapLayout([], null, { width, height }, padding);

  const onPointerDown = (ev) => {
    const rect = svg.getBoundingClientRect?.() || { left: 0, top: 0, width, height };
    const scaleX = rect.width ? width / rect.width : 1;
    const scaleY = rect.height ? height / rect.height : 1;
    const mx = ((ev.clientX ?? 0) - rect.left) * scaleX;
    const my = ((ev.clientY ?? 0) - rect.top) * scaleY;
    onNavigate?.(latestLayout.minimapToWorld(mx, my));
  };

  svg.addEventListener('pointerdown', onPointerDown);

  return {
    element: svg,
    update(modules = [], viewportRect = null) {
      latestLayout = computeMinimapLayout(modules, viewportRect, { width, height }, padding);
      while (modulesLayer.firstChild) {
        modulesLayer.removeChild(modulesLayer.firstChild);
      }
      for (const mod of latestLayout.modules) {
        const el = doc.createElementNS(SVG_NS, 'rect');
        el.setAttribute('x', mod.x.toFixed(2));
        el.setAttribute('y', mod.y.toFixed(2));
        el.setAttribute('width', mod.width.toFixed(2));
        el.setAttribute('height', mod.height.toFixed(2));
        el.setAttribute('rx', '2');
        el.setAttribute('fill', 'var(--surface-2, var(--surface))');
        el.setAttribute('stroke', 'var(--border, var(--border-subtle))');
        el.setAttribute('data-module-id', String(mod.id));
        modulesLayer.appendChild(el);
      }
      if (latestLayout.viewport) {
        viewportEl.setAttribute('x', latestLayout.viewport.x.toFixed(2));
        viewportEl.setAttribute('y', latestLayout.viewport.y.toFixed(2));
        viewportEl.setAttribute('width', latestLayout.viewport.width.toFixed(2));
        viewportEl.setAttribute('height', latestLayout.viewport.height.toFixed(2));
        viewportEl.removeAttribute('visibility');
      } else {
        viewportEl.setAttribute('visibility', 'hidden');
      }
      return latestLayout;
    },
    destroy() {
      svg.removeEventListener('pointerdown', onPointerDown);
      svg.remove?.();
    },
  };
}
