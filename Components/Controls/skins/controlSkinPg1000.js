/**
 * @fileoverview 'pg1000' Roland PG-1000 programmer control skin.
 * Linear vertical faders with 11-tick silkscreen calibration scales, rectangular
 * cyan-striped caps, tactile LED push-buttons, and matte rotary encoders.
 */

let pg1000GradUid = 0;

function polar(cx, cy, r, degFromTop) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
}

function buildKnobTicksSvg(cx, cy, rInner, rOuter, rMajorInner, rMajorOuter) {
  const parts = [];
  const count = 11;
  for (let i = 0; i < count; i += 1) {
    const deg = -135 + (i / (count - 1)) * 270;
    const isMajor = i === 0 || i === 5 || i === count - 1;
    const [x1, y1] = polar(cx, cy, isMajor ? rMajorInner : rInner, deg);
    const [x2, y2] = polar(cx, cy, isMajor ? rMajorOuter : rOuter, deg);
    const cls = isMajor ? 'abd-pg1000-knob__tick abd-pg1000-knob__tick--major' : 'abd-pg1000-knob__tick';
    parts.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="${cls}"/>`);
  }
  return parts.join('');
}

function buildFaderScaleSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'abd-pg1000-fader__scale');
  svg.setAttribute('viewBox', '0 0 34 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (let i = 0; i <= 10; i += 1) {
    const y = (4 + (i / 10) * 92).toFixed(2);
    const major = i === 0 || i === 5 || i === 10;
    const cls = major ? 'abd-pg1000-fader__tick abd-pg1000-fader__tick--major' : 'abd-pg1000-fader__tick';
    for (const [x1, x2] of (major ? [[1, 10], [24, 33]] : [[3, 10], [24, 31]])) {
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', String(x1));
      line.setAttribute('y1', y);
      line.setAttribute('x2', String(x2));
      line.setAttribute('y2', y);
      line.setAttribute('class', cls);
      svg.appendChild(line);
    }
  }
  return svg;
}

export const pg1000Skin = {
  slider(host, control) {
    const vertical = control.options?.orientation === 'vertical';
    control.wrapper.classList.add('abd-skin--pg1000', 'abd-slider--pg1000');
    control.track.classList.add('abd-slider__track--pg1000');
    control.thumb.classList.add('abd-slider__thumb--pg1000');
    if (vertical && !control.track.querySelector('.abd-pg1000-fader__scale')) {
      control.track.insertBefore(buildFaderScaleSvg(), control.track.firstChild);
    }
    return { root: control.wrapper, update() {}, destroy() {} };
  },

  knob(host, control) {
    const root = document.createElement('div');
    root.className = 'abd-skin abd-skin--pg1000';
    const size = control.options?.size ?? 44;
    const uid = ++pg1000GradUid;
    const capGradId = `abd-pg1000-cap-${uid}`;
    const cx = 33;
    const cy = 33;
    const modR = 22.0;
    const ringCircumference = 2 * Math.PI * modR;
    const ticksMarkup = buildKnobTicksSvg(cx, cy, 24.4, 28.8, 23.8, 29.8);

    root.innerHTML = `
      <svg viewBox="0 0 66 66" class="abd-pg1000-knob" width="${size}" height="${size}" aria-hidden="true">
        <defs>
          <linearGradient id="${capGradId}" x1="0.2" y1="0.1" x2="0.82" y2="0.88">
            <stop offset="0%" class="abd-pg1000-knob__cap-top"/>
            <stop offset="100%" class="abd-pg1000-knob__cap-bot"/>
          </linearGradient>
        </defs>
        <g class="abd-pg1000-knob__ticks">${ticksMarkup}</g>
        <circle cx="${cx}" cy="${cy}" r="20.6" class="abd-pg1000-knob__rim"/>
        <circle cx="${cx}" cy="${cy}" r="18.0" class="abd-pg1000-knob__cap" fill="url(#${capGradId})"/>
        <circle cx="${cx}" cy="${cy}" r="${modR}" class="abd-pg1000-knob__mod-halo" transform="rotate(135 ${cx} ${cy})"/>
        <circle cx="${cx}" cy="${cy}" r="${modR}" class="abd-pg1000-knob__mod-ring" transform="rotate(135 ${cx} ${cy})"/>
        <g class="abd-pg1000-knob__indicator-group">
          <rect x="${(cx - 1.35).toFixed(2)}" y="${(cy - 18.0).toFixed(2)}" width="2.7" height="10.4" rx="1" class="abd-pg1000-knob__pointer"/>
        </g>
      </svg>`;

    const group = root.querySelector('.abd-pg1000-knob__indicator-group');
    const modHalo = root.querySelector('.abd-pg1000-knob__mod-halo');
    const modRing = root.querySelector('.abd-pg1000-knob__mod-ring');
    host.appendChild(root);

    return {
      root,
      update() {
        const v = typeof control.getValue === 'function' ? control.getValue() : 0;
        group.style.transform = `rotate(${-135 + v * 270}deg)`;
        group.style.transformOrigin = `${cx}px ${cy}px`;
        const mod = typeof control.getModulation === 'function' ? control.getModulation() : 0;
        const from = v * 270;
        const to = Math.min(1, Math.max(-1, mod)) * 270;
        if (Math.abs(to) < 1.0e-3) {
          modHalo.style.display = 'none';
          modRing.style.display = 'none';
        } else {
          const begin = Math.min(from, from + to);
          const span = Math.abs(to);
          for (const el of [modHalo, modRing]) {
            el.style.display = '';
            el.style.strokeDasharray = `${(span / 360) * ringCircumference} ${ringCircumference}`;
            el.style.strokeDashoffset = `${ringCircumference - (begin / 360) * ringCircumference}`;
          }
        }
      },
      destroy() {},
    };
  },

  toggle(host, control) {
    control.button.classList.add('abd-skin--pg1000', 'abd-toggle--pg1000');
    return { root: control.button, update() {}, destroy() {} };
  },

  segmented(host, control) {
    control.wrapper.classList.add('abd-skin--pg1000', 'abd-segmented--pg1000');
    return { root: control.wrapper, update() {}, destroy() {} };
  },

  select(host, control) {
    control.field.classList.add('abd-skin--pg1000', 'abd-select__field--pg1000');
    return { root: control.wrapper, update() {}, destroy() {} };
  },

  numberbox(host, control) {
    control.wrapper.classList.add('abd-skin--pg1000', 'abd-numberbox--pg1000');
    return { root: control.wrapper, update() {}, destroy() {} };
  },
};
