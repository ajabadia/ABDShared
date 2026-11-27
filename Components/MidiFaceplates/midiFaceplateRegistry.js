/**
 * ABDShared -- Components/MidiFaceplates/midiFaceplateRegistry.js
 * Universal registry mapping midiFxId -> dedicated WebUI MIDI faceplate factory & metadata.
 * Strict line limit: < 200 lines. 100% CSS token colors.
 */

import { createArpMidiFaceplate } from './faceplates/ArpMidiFaceplate.js';
import { createPadsMidiFaceplate } from './faceplates/PadsMidiFaceplate.js';
import { createChordMidiFaceplate } from './faceplates/ChordMidiFaceplate.js';
import { createGrooveMidiFaceplate } from './faceplates/GrooveMidiFaceplate.js';

export const MIDI_DESCRIPTORS = {
  arp: {
    id: 'arp',
    name: 'Groove Arpeggiator',
    badge: 'ARP',
    category: 'arpeggio',
    baseColor: 'var(--color-bg-secondary)',
    accentColor: 'var(--color-accent)',
    description: 'Arpegiador rítmico avanzado con 12 patrones de motivo, divisiones métricas, swing y latch.',
    presets: ['Up 1/16', 'Down 1/16', 'Up/Down 1/8T', 'Random Glitch', 'Chord Strum', 'Acid 303 Walk'],
    canPrintToSeq: true,
  },
  pads: {
    id: 'pads',
    name: 'MPC 16-Pads Matrix',
    badge: 'PADS',
    category: 'performance',
    baseColor: 'var(--color-bg-secondary)',
    accentColor: 'var(--color-accent-gold, var(--color-accent))',
    description: 'Matriz táctil 4x4 estilo MPC con respuesta de velocidad, mapeo cromático, kits de percusión y 16 niveles.',
    presets: ['Drum Kit 808/909', 'Chromatic C2..D#3', 'Scale In-Key', 'Velocity 16-Levels'],
    canPrintToSeq: true,
  },
  chords: {
    id: 'chords',
    name: 'Chord Performer & Memory',
    badge: 'CHORD',
    category: 'harmony',
    baseColor: 'var(--color-bg-secondary)',
    accentColor: 'var(--color-accent)',
    description: 'Módulo generador de armonías tonales, voicings y rasgueo dinámico con banco de memoria de 8 acordes.',
    presets: ['Pop Triads', 'Neo-Soul 7ths', 'Minor Jazz Voicings', 'Deep House Stabs', 'Ambient Suspended'],
    canPrintToSeq: true,
  },
  groove: {
    id: 'groove',
    name: 'Groove & Swing Engine',
    badge: 'GROOVE',
    category: 'groove',
    baseColor: 'var(--color-bg-secondary)',
    accentColor: 'var(--color-accent)',
    description: 'Motor de cuanteo micro-rítmico y plantillas de swing de cajas de ritmos clásicas (MPC3000, SP1200, Roger Linn).',
    presets: ['MPC3000 54%', 'MPC3000 66%', 'SP1200 Heavy Swing', 'Roger Linn 9000 Shuffle', 'Straight Tight 50%'],
    canPrintToSeq: false,
  },
};

const faceplateFactories = new Map([
  ['arp', createArpMidiFaceplate],
  ['arpeggiator', createArpMidiFaceplate],
  ['pads', createPadsMidiFaceplate],
  ['mpc_pads', createPadsMidiFaceplate],
  ['chords', createChordMidiFaceplate],
  ['chord_performer', createChordMidiFaceplate],
  ['groove', createGrooveMidiFaceplate],
  ['groove_shuffle', createGrooveMidiFaceplate],
]);

export function getMidiDescriptor(algoId) {
  const norm = String(algoId || '').toLowerCase().trim();
  if (MIDI_DESCRIPTORS[norm]) return MIDI_DESCRIPTORS[norm];
  if (norm.includes('arp')) return MIDI_DESCRIPTORS.arp;
  if (norm.includes('pad')) return MIDI_DESCRIPTORS.pads;
  if (norm.includes('chord')) return MIDI_DESCRIPTORS.chords;
  if (norm.includes('groove')) return MIDI_DESCRIPTORS.groove;
  return MIDI_DESCRIPTORS.arp;
}

export function getAllMidiDescriptors() {
  return Object.values(MIDI_DESCRIPTORS);
}

export function mountMidiFaceplate(mountContainer, bridge, options = {}) {
  const algoId = options.midiFxId || 'arp';
  const factory = faceplateFactories.get(algoId) || createArpMidiFaceplate;
  return factory(mountContainer, bridge, options);
}

export function registerMidiFaceplate(algoId, factory, descriptor) {
  faceplateFactories.set(algoId, factory);
  if (descriptor) MIDI_DESCRIPTORS[algoId] = descriptor;
}
