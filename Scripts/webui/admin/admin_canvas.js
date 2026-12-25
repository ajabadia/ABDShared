/**
 * @file admin_canvas.js
 * @brief Visor interactivo para archivos Obsidian .canvas (pan/zoom, aristas SVG, clic en nodos) (< 170 líneas).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function anchorPoint(node, side) {
  const x = Number(node.x || 0);
  const y = Number(node.y || 0);
  const w = Number(node.width || 220);
  const h = Number(node.height || 80);
  if (side === 'left') return { x, y: y + h / 2, dx: -70, dy: 0 };
  if (side === 'right') return { x: x + w, y: y + h / 2, dx: 70, dy: 0 };
  if (side === 'top') return { x: x + w / 2, y, dx: 0, dy: -70 };
  return { x: x + w / 2, y: y + h, dx: 0, dy: 70 };
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

export function mountCanvasViewer(container, jsonText, { onOpenDoc } = {}) {
  container.textContent = '';
  let data;
  try { data = JSON.parse(jsonText); }
  catch { container.appendChild(el('p', 'adm-muted', 'Error al parsear JSON del archivo .canvas')); return; }

  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const edges = Array.isArray(data.edges) ? data.edges : [];
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const wrap = el('div', 'canvas-wrap');
  const bar = el('div', 'canvas-toolbar');
  const btnIn = el('button', 'adm-btn', '+');
  const btnOut = el('button', 'adm-btn', '−');
  const btnFit = el('button', 'adm-btn', 'Ajustar vista');
  bar.append(btnIn, btnOut, btnFit);

  const stage = el('div', 'canvas-stage');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'canvas-svg');
  const defs = document.createElementNS(SVG_NS, 'defs');
  const marker = document.createElementNS(SVG_NS, 'marker');
  marker.setAttribute('id', 'cv-arrow');
  marker.setAttribute('markerWidth', '8');
  marker.setAttribute('markerHeight', '8');
  marker.setAttribute('refX', '7');
  marker.setAttribute('refY', '3');
  marker.setAttribute('orient', 'auto');
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', '0 0, 8 3, 0 6');
  poly.setAttribute('fill', 'currentColor');
  marker.appendChild(poly);
  defs.appendChild(marker);
  svg.appendChild(defs);

  for (const e of edges) {
    const fn = byId.get(e.fromNode);
    const tn = byId.get(e.toNode);
    if (!fn || !tn) continue;
    const p1 = anchorPoint(fn, e.fromSide || 'right');
    const p2 = anchorPoint(tn, e.toSide || 'left');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', 'canvas-edge');
    path.setAttribute('d', `M ${p1.x} ${p1.y} C ${p1.x + p1.dx} ${p1.y + p1.dy}, ${p2.x + p2.dx} ${p2.y + p2.dy}, ${p2.x} ${p2.y}`);
    path.setAttribute('marker-end', 'url(#cv-arrow)');
    svg.appendChild(path);
  }
  stage.appendChild(svg);

  const ordered = [...nodes.filter((n) => n.type === 'group'), ...nodes.filter((n) => n.type !== 'group')];
  for (const n of ordered) {
    const cCls = n.color ? ` canvas-c${n.color}` : '';
    const box = el('div', `canvas-node canvas-node--${n.type || 'text'}${cCls}`);
    box.style.left = `${Number(n.x || 0)}px`;
    box.style.top = `${Number(n.y || 0)}px`;
    box.style.width = `${Number(n.width || 220)}px`;
    box.style.height = `${Number(n.height || 80)}px`;
    if (n.type === 'group') {
      box.textContent = n.label || '';
    } else if (n.type === 'file') {
      const fPath = String(n.file || '');
      const title = fPath.split('/').pop() || fPath;
      box.append(el('strong', '', title), el('div', 'adm-muted', fPath));
      box.title = `Abrir ${fPath}`;
      box.onclick = (ev) => { ev.stopPropagation(); if (onOpenDoc) onOpenDoc(fPath); };
    } else {
      box.textContent = n.text || n.url || n.label || '';
    }
    stage.appendChild(box);
  }

  wrap.append(bar, stage);
  container.appendChild(wrap);

  const state = { x: 40, y: 40, s: 0.65, drag: false, lx: 0, ly: 0 };
  const apply = () => { stage.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.s})`; };
  const fit = () => {
    if (!nodes.length) return apply();
    const minX = Math.min(...nodes.map((n) => Number(n.x || 0)));
    const minY = Math.min(...nodes.map((n) => Number(n.y || 0)));
    const maxX = Math.max(...nodes.map((n) => Number(n.x || 0) + Number(n.width || 220)));
    const maxY = Math.max(...nodes.map((n) => Number(n.y || 0) + Number(n.height || 80)));
    const vw = wrap.clientWidth || 900;
    const vh = wrap.clientHeight || 520;
    state.s = Math.max(0.18, Math.min(1.1, Math.min((vw - 60) / Math.max(1, maxX - minX), (vh - 60) / Math.max(1, maxY - minY))));
    state.x = (vw - (maxX - minX) * state.s) / 2 - minX * state.s;
    state.y = (vh - (maxY - minY) * state.s) / 2 - minY * state.s;
    apply();
  };

  btnIn.onclick = () => { state.s = Math.min(2.2, state.s * 1.2); apply(); };
  btnOut.onclick = () => { state.s = Math.max(0.15, state.s / 1.2); apply(); };
  btnFit.onclick = fit;
  wrap.onwheel = (ev) => {
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.12 : 0.89;
    state.s = Math.max(0.15, Math.min(2.2, state.s * factor));
    apply();
  };
  wrap.onmousedown = (ev) => { state.drag = true; state.lx = ev.clientX; state.ly = ev.clientY; };
  window.addEventListener('mousemove', (ev) => {
    if (!state.drag) return;
    state.x += ev.clientX - state.lx;
    state.y += ev.clientY - state.ly;
    state.lx = ev.clientX;
    state.ly = ev.clientY;
    apply();
  });
  window.addEventListener('mouseup', () => { state.drag = false; });
  requestAnimationFrame(fit);
}
