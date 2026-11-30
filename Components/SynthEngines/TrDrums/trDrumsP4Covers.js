/**
 * ABDShared — Components/SynthEngines/TrDrums/trDrumsP4Covers.js
 * Caratulas vectoriales propias para los modelos P4 (SP-12 / DMX / RZ-1).
 * No se copia arte de las ROM ni se usan imagenes de terceros.
 * Strictly < 200 lines.
 */

const cover = (title, body, accent) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 128">`
    + `<rect width="256" height="128" rx="8" fill="#1b1c20"/>`
    + `<rect x="8" y="8" width="240" height="112" rx="6" fill="#26282e" stroke="${accent}" stroke-width="3"/>`
    + `<text x="20" y="36" fill="${accent}" font-family="monospace" font-size="20">${title}</text>`
    + `<text x="20" y="60" fill="#d8d8dc" font-family="monospace" font-size="11">ABD SYNTHS / P4</text>`
    + `${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const pads = (accent) => Array.from({ length: 8 }, (_, i) =>
  `<rect x="${22 + i * 27}" y="82" width="18" height="16" rx="2" fill="${accent}" opacity="${0.35 + (i % 4) * 0.15}"/>`).join('');

export const TR_DIGITAL_P4_COVERS = Object.freeze([
  cover('SP-12', pads('#f0a64c'), '#f0a64c'),
  cover('DMX', pads('#8ecae6'), '#8ecae6'),
  cover('RZ-1', pads('#b5e48c'), '#b5e48c'),
]);

export function isP4Cover(url) {
  return typeof url === 'string' && TR_DIGITAL_P4_COVERS.includes(url);
}

export function resolveTrDigitalP4Cover(name = '', presetIndex = 0) {
  const n = name || '';
  if (presetIndex === 4 || n.includes('SP-12')) return TR_DIGITAL_P4_COVERS[0];
  if (presetIndex === 5 || n.includes('DMX')) return TR_DIGITAL_P4_COVERS[1];
  if (presetIndex === 6 || n.includes('RZ-1')) return TR_DIGITAL_P4_COVERS[2];
  return '';
}
