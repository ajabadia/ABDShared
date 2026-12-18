/**
 * @fileoverview 'mc303' Roland MC-303 groovebox vector control skin.
 * Dark fluted knob body with light/ivory center cap and white pointer indicator,
 * backed by a 270-degree open crown with 11 position ticks (dark crown + white
 * ticks in light mode; inverted light crown + dark ticks in dark mode).
 */

import { ms2000Skin } from './controlSkinMs2000.js';

let mc303GradUid = 0;

function polar(cx, cy, r, degFromTop) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
}

function buildCrownTicksSvg(cx, cy, rInner, rOuter, rMajorInner, rMajorOuter) {
  const parts = [];
  const count = 11;
  for (let i = 0; i < count; i += 1) {
    const deg = -135 + (i / (count - 1)) * 270;
    const isMajor = i === 0 || i === 5 || i === count - 1;
    const [x1, y1] = polar(cx, cy, isMajor ? rMajorInner : rInner, deg);
    const [x2, y2] = polar(cx, cy, isMajor ? rMajorOuter : rOuter, deg);
    const cls = isMajor ? 'abd-mc303-knob__crown-tick abd-mc303-knob__crown-tick--major' : 'abd-mc303-knob__crown-tick';
    parts.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="${cls}"/>`);
  }
  return parts.join('');
}

export const mc303Skin = {
  ...ms2000Skin,

  knob(host, control) {
    const root = document.createElement('div');
    root.className = 'abd-skin abd-skin--mc303';

    const size = control.options?.size ?? 48;
    const uid = ++mc303GradUid;
    const bodyGradId = `abd-mc303-body-${uid}`;
    const capGradId = `abd-mc303-cap-${uid}`;

    const cx = 33;
    const cy = 33;
    const crownR = 26.8;
    const [ax1, ay1] = polar(cx, cy, crownR, -135);
    const [ax2, ay2] = polar(cx, cy, crownR, 135);
    const crownArcD = `M ${ax1.toFixed(2)} ${ay1.toFixed(2)} A ${crownR} ${crownR} 0 1 1 ${ax2.toFixed(2)} ${ay2.toFixed(2)}`;
    const ticksMarkup = buildCrownTicksSvg(cx, cy, 24.4, 29.0, 23.8, 29.6);

    const modR = 22.2;
    const ringCircumference = 2 * Math.PI * modR;

    root.innerHTML = `
      <svg viewBox="0 0 66 66" class="abd-mc303-knob" width="${size}" height="${size}" aria-hidden="true">
        <defs>
          <radialGradient id="${bodyGradId}" cx="35%" cy="28%" r="72%">
            <stop offset="0%" class="abd-mc303-knob__body-top"/>
            <stop offset="100%" class="abd-mc303-knob__body-bot"/>
          </radialGradient>
          <linearGradient id="${capGradId}" x1="0.2" y1="0.12" x2="0.82" y2="0.88">
            <stop offset="0%" class="abd-mc303-knob__cap-top"/>
            <stop offset="100%" class="abd-mc303-knob__cap-bot"/>
          </linearGradient>
        </defs>
        <path d="${crownArcD}" class="abd-mc303-knob__crown"/>
        <g class="abd-mc303-knob__crown-ticks">${ticksMarkup}</g>
        <circle cx="${cx}" cy="${cy}" r="21.0" class="abd-mc303-knob__rim" fill="url(#${bodyGradId})"/>
        <circle cx="${cx}" cy="${cy}" r="18.6" class="abd-mc303-knob__knurl"/>
        <circle cx="${cx}" cy="${cy}" r="12.2" class="abd-mc303-knob__cap" fill="url(#${capGradId})"/>
        <circle cx="${cx}" cy="${cy}" r="${modR}" class="abd-mc303-knob__mod-halo" transform="rotate(135 ${cx} ${cy})"/>
        <circle cx="${cx}" cy="${cy}" r="${modR}" class="abd-mc303-knob__mod-ring" transform="rotate(135 ${cx} ${cy})"/>
        <g class="abd-mc303-knob__indicator-group">
          <rect x="${(cx - 1.45).toFixed(2)}" y="${(cy - 19.6).toFixed(2)}" width="2.9" height="11.2" rx="1.2" class="abd-mc303-knob__pointer"/>
        </g>
      </svg>`;

    const group = root.querySelector('.abd-mc303-knob__indicator-group');
    const modHalo = root.querySelector('.abd-mc303-knob__mod-halo');
    const modRing = root.querySelector('.abd-mc303-knob__mod-ring');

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
};
