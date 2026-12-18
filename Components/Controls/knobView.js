import { applySkin } from './skins/index.js';

const NS = 'http://www.w3.org/2000/svg';

function createTicksSvg(size, ticksOpt, bipolar) {
  const cfg = typeof ticksOpt === 'object' && ticksOpt !== null ? ticksOpt : {};
  const count = Math.max(2, Number.isFinite(Number(ticksOpt)) ? Math.round(Number(ticksOpt)) : (cfg.count ?? 11));
  const box = size + 16;
  const rMinor = size / 2 + 5.5;
  const rMajor = size / 2 + 7.5;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'abd-knob__ticks');
  svg.setAttribute('width', String(box));
  svg.setAttribute('height', String(box));
  svg.setAttribute('viewBox', `${-box / 2} ${-box / 2} ${box} ${box}`);
  svg.setAttribute('aria-hidden', 'true');
  const mid = (count - 1) / 2;
  for (let i = 0; i < count; i += 1) {
    const deg = -135 + (i / (count - 1)) * 270;
    const rad = ((deg - 90) * Math.PI) / 180;
    const isEnd = i === 0 || i === count - 1;
    const isMid = Number.isInteger(mid) && i === mid;
    const r = (isEnd || isMid) ? rMajor : rMinor;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', '0');
    line.setAttribute('y1', '0');
    line.setAttribute('x2', (Math.cos(rad) * r).toFixed(2));
    line.setAttribute('y2', (Math.sin(rad) * r).toFixed(2));
    let cls = 'abd-knob__tick';
    if (isEnd || isMid) cls += ' abd-knob__tick--major';
    if (bipolar && isMid) cls += ' abd-knob__tick--center';
    line.setAttribute('class', cls);
    svg.appendChild(line);
  }
  return svg;
}

export function buildKnobDom(ctrl) {
  ctrl.wrapper = document.createElement('div');
  ctrl.wrapper.className = 'abd-knob';
  ctrl.wrapper.style.setProperty('--abd-knob-size', `${ctrl.options.size}px`);
  ctrl.wrapper.dataset.bipolar = ctrl.options.bipolar ? 'true' : 'false';

  if (ctrl.options.paramIndex !== undefined && ctrl.options.paramIndex !== null) {
    ctrl.wrapper.dataset.paramIndex = String(ctrl.options.paramIndex);
  }
  if (ctrl.options.label) {
    ctrl.labelEl = document.createElement('span');
    ctrl.labelEl.className = 'abd-knob__label';
    ctrl.labelEl.textContent = ctrl.options.label;
    ctrl.wrapper.appendChild(ctrl.labelEl);
  }

  ctrl.dial = document.createElement('div');
  ctrl.dial.className = 'abd-knob__dial';
  ctrl.dial.tabIndex = 0;
  ctrl.dial.setAttribute('role', 'slider');
  ctrl.dial.setAttribute('aria-valuemin', '0');
  ctrl.dial.setAttribute('aria-valuemax', '1');
  const accessibleName = ctrl.options.ariaLabel ?? ctrl.options.label;
  if (accessibleName) ctrl.dial.setAttribute('aria-label', accessibleName);

  ctrl.skin = applySkin(ctrl.options.skin, ctrl.dial, ctrl);
  if (ctrl.options.ticks) {
    ctrl.wrapper.classList.add('abd-knob--ticked');
    const wrap = document.createElement('div');
    wrap.className = 'abd-knob__dial-wrap';
    wrap.append(createTicksSvg(ctrl.options.size, ctrl.options.ticks, Boolean(ctrl.options.bipolar)), ctrl.dial);
    ctrl.wrapper.appendChild(wrap);
  } else {
    ctrl.wrapper.appendChild(ctrl.dial);
  }
  ctrl.container.appendChild(ctrl.wrapper);
}
