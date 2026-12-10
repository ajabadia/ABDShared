/**
 * @file msegEditor.js
 * @brief Editor SVG interactivo para envolventes multietapa (MSEG), aséptico y con tokens CSS.
 */

import {
  normalizeMsegNodes,
  sampleMsegPolyline,
} from './msegCurve.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Crea un editor SVG interactivo de nodos MSEG dentro de `container`.
 */
export function createMsegEditor(container, options = {}) {
  const doc = options.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('createMsegEditor requires a Document context');

  const width = Math.max(120, Number(options.width ?? 320));
  const height = Math.max(60, Number(options.height ?? 120));
  const maxNodes = Math.max(2, Number(options.maxNodes ?? 32));
  const onChange = typeof options.onChange === 'function' ? options.onChange : null;
  const onCommit = typeof options.onCommit === 'function' ? options.onCommit : null;

  let nodes = normalizeMsegNodes(options.nodes);
  let dragIndex = -1;

  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'abd-mseg-editor');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('role', 'application');
  svg.setAttribute('aria-label', String(options.ariaLabel ?? 'MSEG envelope editor'));

  const bg = doc.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(width));
  bg.setAttribute('height', String(height));
  bg.setAttribute('fill', 'var(--surface-1, var(--bg-panel))');
  bg.setAttribute('stroke', 'var(--border, var(--border-subtle))');
  svg.appendChild(bg);

  const pathEl = doc.createElementNS(SVG_NS, 'path');
  pathEl.setAttribute('fill', 'none');
  pathEl.setAttribute('stroke', 'var(--accent)');
  pathEl.setAttribute('stroke-width', '2');
  svg.appendChild(pathEl);

  const handlesLayer = doc.createElementNS(SVG_NS, 'g');
  svg.appendChild(handlesLayer);

  container?.appendChild?.(svg);

  const toPx = (pt) => ({
    px: pt.x * width,
    py: (1 - pt.y) * height,
  });

  const render = () => {
    const samples = sampleMsegPolyline(nodes, 64);
    const d = samples
      .map((pt, i) => {
        const { px, py } = toPx(pt);
        return `${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${py.toFixed(2)}`;
      })
      .join(' ');
    pathEl.setAttribute('d', d);

    while (handlesLayer.firstChild) {
      handlesLayer.removeChild(handlesLayer.firstChild);
    }
    nodes.forEach((node, idx) => {
      const { px, py } = toPx(node);
      const circle = doc.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', px.toFixed(2));
      circle.setAttribute('cy', py.toFixed(2));
      circle.setAttribute('r', '4');
      circle.setAttribute('fill', 'var(--accent)');
      circle.setAttribute('stroke', 'var(--surface-1, var(--bg-panel))');
      circle.setAttribute('stroke-width', '1.5');
      circle.setAttribute('data-node-index', String(idx));
      handlesLayer.appendChild(circle);
    });
  };

  const getNodes = () => nodes.map((n) => ({ ...n }));

  const setNodes = (nextNodes, notify = true) => {
    nodes = normalizeMsegNodes(nextNodes);
    render();
    if (notify) onChange?.(getNodes());
    return getNodes();
  };

  const addNode = (node) => {
    if (nodes.length >= maxNodes) return getNodes();
    const out = setNodes([...nodes, node]);
    onCommit?.(out);
    return out;
  };

  const removeNode = (index) => {
    const idx = Math.round(Number(index));
    if (idx <= 0 || idx >= nodes.length - 1 || nodes.length <= 2) return getNodes();
    const next = nodes.filter((_, i) => i !== idx);
    const out = setNodes(next);
    onCommit?.(out);
    return out;
  };

  const setCurve = (segmentIndex, curve) => {
    const idx = Math.round(Number(segmentIndex));
    if (idx < 0 || idx >= nodes.length - 1) return getNodes();
    const next = getNodes();
    next[idx].curve = Math.max(-1, Math.min(1, Number(curve) || 0));
    const out = setNodes(next);
    onCommit?.(out);
    return out;
  };

  const onPointerDown = (ev) => {
    const idxAttr = ev.target?.getAttribute?.('data-node-index');
    if (idxAttr !== null && idxAttr !== undefined) {
      dragIndex = Number(idxAttr);
    }
  };

  const onPointerMove = (ev) => {
    if (dragIndex < 0) return;
    const rect = svg.getBoundingClientRect?.() || { left: 0, top: 0, width, height };
    const nx = rect.width ? ((ev.clientX ?? 0) - rect.left) / rect.width : 0;
    const ny = rect.height ? 1 - ((ev.clientY ?? 0) - rect.top) / rect.height : 0;
    const next = getNodes();
    if (dragIndex > 0 && dragIndex < next.length - 1) {
      const minX = next[dragIndex - 1].x;
      const maxX = next[dragIndex + 1].x;
      next[dragIndex].x = Math.max(minX, Math.min(maxX, nx));
    }
    next[dragIndex].y = Math.max(0, Math.min(1, ny));
    setNodes(next);
  };

  const onPointerUp = () => {
    if (dragIndex >= 0) {
      dragIndex = -1;
      onCommit?.(getNodes());
    }
  };

  svg.addEventListener('pointerdown', onPointerDown);
  svg.addEventListener('pointermove', onPointerMove);
  svg.addEventListener('pointerup', onPointerUp);

  render();

  return {
    element: svg,
    getNodes,
    setNodes,
    addNode,
    removeNode,
    setCurve,
    destroy() {
      svg.removeEventListener('pointerdown', onPointerDown);
      svg.removeEventListener('pointermove', onPointerMove);
      svg.removeEventListener('pointerup', onPointerUp);
      svg.remove?.();
    },
  };
}
