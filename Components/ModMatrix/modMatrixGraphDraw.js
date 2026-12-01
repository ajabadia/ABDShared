/**
 * ABDShared — Components/ModMatrix/modMatrixGraphDraw.js
 * Canvas palette resolver and lane renderer for ModMatrixGraphCanvas.
 * Strictly < 100 lines. 0 hardcoded hex/rgb/rgba colors.
 */

import { CATEGORY_TOKEN, formatModAmount, isRouteLive, normalizeRoute, resolveEntryCategory } from './modMatrixHelpers.js';

const cssVar = (s, n, fb = 'currentColor') => s?.getPropertyValue?.(n)?.trim() || fb;

function resolveCatColor(cs, cat, fb) {
  const m = (CATEGORY_TOKEN[cat] || '').match(/--[a-z0-9-]+/g) || [];
  for (const v of m) {
    const val = cs?.getPropertyValue?.(v)?.trim();
    if (val) return val;
  }
  return fb;
}

function drawPill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export function resolveGraphPalette(canvas) {
  const cs = typeof getComputedStyle === 'function' ? getComputedStyle(canvas) : null;
  const posCol = cssVar(cs, '--accent-green', cssVar(cs, '--color-success', cssVar(cs, '--color-accent', 'currentColor')));
  return {
    cs,
    posCol,
    negCol: cssVar(cs, '--accent-pink', cssVar(cs, '--color-danger', posCol)),
    textCol: cssVar(cs, '--color-text-primary', 'currentColor'),
    dimCol: cssVar(cs, '--color-text-dim', 'currentColor'),
    surfaceCol: cssVar(cs, '--bg-elevated', cssVar(cs, '--color-surface-sunken', 'transparent')),
    borderCol: cssVar(cs, '--color-border-subtle', 'currentColor'),
  };
}

export function drawGraphHeader(ctx, pal, w, cx, snapshot) {
  ctx.font = '10px monospace';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = pal.dimCol;
  ctx.textAlign = 'left';
  ctx.fillText('SOURCE', 10, 9);
  ctx.textAlign = 'center';
  ctx.fillText(`ACTIVE: ${snapshot.activeCount}/${snapshot.totalSlots}`, cx, 9);
  ctx.textAlign = 'right';
  ctx.fillText('DESTINATION', w - 10, 9);
}

export function drawGraphLane(ctx, pal, metrics, state, i) {
  const { slotH, topPad, cx, srcX, dstX, pillW, pillH, cpOff } = metrics;
  const slotIndex = state.snapshot.pageOffset + i;
  const route = normalizeRoute(state.snapshot.routes[slotIndex], state.depthMode, state.depthRange);
  const live = isRouteLive(route, state.sources, state.destinations);
  const isHover = state.hoverLane === i;
  const y = topPad + i * slotH + slotH * 0.5;
  const srcCol = route.source > 0 ? resolveCatColor(pal.cs, resolveEntryCategory(state.sources[route.source]), pal.textCol) : pal.dimCol;
  const dstCol = route.destination > 0 ? resolveCatColor(pal.cs, resolveEntryCategory(state.destinations[route.destination]), pal.textCol) : pal.dimCol;

  ctx.globalAlpha = isHover ? 0.35 : 0.14;
  ctx.strokeStyle = pal.borderCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(srcX, y);
  ctx.lineTo(dstX, y);
  ctx.stroke();

  ctx.globalAlpha = !live ? (isHover ? 0.58 : 0.35) : (isHover ? 1 : 0.88);
  for (const [bx, label, col, active] of [
    [8, state.sources[route.source]?.label ?? `Src ${route.source}`, srcCol, route.source > 0],
    [dstX + 8, state.destinations[route.destination]?.label ?? `Dst ${route.destination}`, dstCol, route.destination > 0],
  ]) {
    ctx.fillStyle = pal.surfaceCol;
    ctx.strokeStyle = active ? col : pal.borderCol;
    ctx.lineWidth = isHover && active ? 1.5 : 1;
    drawPill(ctx, bx, y - pillH * 0.5, pillW, pillH, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? col : pal.dimCol;
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + pillW * 0.5, y);
  }

  if (live) {
    const col = route.amount < 0 ? pal.negCol : pal.posCol;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, Math.min(1, Math.abs(route.amount)) * 3.5 + 1);
    ctx.lineCap = 'round';
    ctx.shadowColor = isHover ? col : 'transparent';
    ctx.shadowBlur = isHover ? 8 : 0;
    ctx.beginPath();
    ctx.moveTo(srcX, y);
    ctx.bezierCurveTo(srcX + cpOff, y - 5, cx - cpOff, y + 5, cx, y);
    ctx.bezierCurveTo(cx + cpOff, y + 5, dstX - cpOff, y - 5, dstX, y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (isHover) {
      const pulse = Math.sin(state.animPhase) * 0.25 + 0.75;
      ctx.beginPath();
      ctx.arc(cx, y, 5 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }
    drawPill(ctx, cx - 28, y - 8, 56, 16, 4);
    ctx.fillStyle = pal.surfaceCol;
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = col;
    ctx.fillText(`#${slotIndex + 1} ${formatModAmount(route, state.depthMode, state.depthRange)}`, cx, y);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.dimCol;
    ctx.fillText(`#${slotIndex + 1}`, cx, y);
  }
}
