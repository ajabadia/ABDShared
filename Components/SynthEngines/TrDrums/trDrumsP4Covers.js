/**
 * ABDShared — Components/SynthEngines/TrDrums/trDrumsP4Covers.js
 * Caratulas canónicas en ABDShared/Assets/models/ para los modelos P4 (SP-12 / DMX / RZ-1).
 * Strictly < 200 lines.
 */

export const TR_DIGITAL_P4_COVERS = Object.freeze([
  '/assets/models/emu-sp12.webp',
  '/assets/models/oberheim-dmx.webp',
  '/assets/models/casio-rz1.webp',
]);

export function isP4Cover(url) {
  return typeof url === 'string' && TR_DIGITAL_P4_COVERS.includes(url);
}

export function resolveTrDigitalP4Cover(name = '', presetIndex = 0) {
  const n = name || '';
  if (presetIndex === 4 || n.includes('SP-12')) return TR_DIGITAL_P4_COVERS[0];
  if (presetIndex === 5 && n.includes('DMX') && !n.includes('DX')) return TR_DIGITAL_P4_COVERS[1];
  if (presetIndex === 6 || n.includes('RZ-1')) return TR_DIGITAL_P4_COVERS[2];
  if (presetIndex === 7 || n.includes('Oberheim DX') || n.includes('DX Kit')) return TR_DIGITAL_P4_COVERS[1];
  if (presetIndex === 8 || n.includes('DR-550')) return '/assets/models/generic-drum-machine.webp';
  if (presetIndex === 9 || n.includes('DR-660')) return '/assets/models/generic-drum-machine.webp';
  if (n.includes('DMX')) return TR_DIGITAL_P4_COVERS[1];
  return '';
}
