/**
 * ABDShared -- Components/MidiFaceplates/midiFaceplateRegistry.js
 * Universal registry mapping midiFxId -> dedicated WebUI MIDI faceplate factory & metadata.
 * Strictly < 200 lines. 100% CSS token colors.
 */

import { createArpMidiFaceplate } from './faceplates/ArpMidiFaceplate.js';
import { createPadsMidiFaceplate } from './faceplates/PadsMidiFaceplate.js';
import { createChordMidiFaceplate } from './faceplates/ChordMidiFaceplate.js';
import { createGrooveMidiFaceplate } from './faceplates/GrooveMidiFaceplate.js';
import { createChaseMidiFaceplate } from './faceplates/ChaseMidiFaceplate.js';
import { createStrummerMidiFaceplate } from './faceplates/StrummerMidiFaceplate.js';
import { createHumanizerMidiFaceplate } from './faceplates/HumanizerMidiFaceplate.js';
import { createVelocityMidiFaceplate } from './faceplates/VelocityMidiFaceplate.js';
import { createScaleHarmMidiFaceplate } from './faceplates/ScaleHarmMidiFaceplate.js';
import { createNoteRepeatMidiFaceplate } from './faceplates/NoteRepeatMidiFaceplate.js';

export const MIDI_FX_CHAIN_IDS = ['chase', 'strummer', 'humanizer', 'velocity', 'scale_harm', 'note_repeat'];

export const MIDI_DESCRIPTORS = {
  arp: {
    id: 'arp', name: 'Groove Arpeggiator', badge: 'ARP', category: 'arpeggio',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Arpegiador rítmico avanzado con 12 patrones de motivo, divisiones métricas, swing y latch.',
    presets: ['Up 1/16', 'Down 1/16', 'Up/Down 1/8T', 'Random Glitch', 'Chord Strum', 'Acid 303 Walk'],
    canPrintToSeq: true,
  },
  pads: {
    id: 'pads', name: 'MPC 16-Pads Matrix', badge: 'PADS', category: 'performance',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent-gold, var(--color-accent))',
    description: 'Matriz táctil 4x4 estilo MPC con respuesta de velocidad, mapeo cromático, kits de percusión y 16 niveles.',
    presets: ['Drum Kit 808/909', 'Chromatic C2..D#3', 'Scale In-Key', 'Velocity 16-Levels'],
    canPrintToSeq: true,
  },
  chords: {
    id: 'chords', name: 'Chord Performer & Memory', badge: 'CHORD', category: 'harmony',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Módulo generador de armonías tonales, voicings y rasgueo dinámico con banco de memoria de 8 acordes.',
    presets: ['Pop Triads', 'Neo-Soul 7ths', 'Minor Jazz Voicings', 'Deep House Stabs', 'Ambient Suspended'],
    canPrintToSeq: true,
  },
  groove: {
    id: 'groove', name: 'Groove & Swing Engine', badge: 'GROOVE', category: 'groove',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Motor de cuanteo micro-rítmico y plantillas de swing de cajas de ritmos clásicas.',
    presets: ['MPC3000 54%', 'MPC3000 66%', 'SP1200 Heavy Swing', 'Roger Linn 9000 Shuffle', 'Straight Tight 50%'],
    canPrintToSeq: false,
  },
  chase: {
    id: 'chase', name: 'Chase Play · MIDI Note Echo', badge: 'CHASE', category: 'echo', switchKey: 'chaseSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Eco MIDI por capas Upper/Lower (U-U, U-L, U-L-U) con retardo en ms y atenuación de velocidad.',
    presets: ['Off', 'Fast U-L', 'Classic U-L-U', 'Ambient U-U'], canPrintToSeq: false,
  },
  strummer: {
    id: 'strummer', name: 'Chord Strummer · Guitar & Harp', badge: 'STRUM', category: 'fx_chain', switchKey: 'strumSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Desgrana notas simultáneas en rasgueo ascendente, descendente o alterno con pendiente dinámica.',
    presets: ['Off', 'Guitar Down', 'Harp Up', 'Slow Alt'], canPrintToSeq: false,
  },
  humanizer: {
    id: 'humanizer', name: 'Micro Humanizer · Timing & Vel', badge: 'HUMAN', category: 'fx_chain', switchKey: 'humanSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Añade micro-desplazamiento temporal (0-25 ms) y variación orgánica de velocidad.',
    presets: ['Off', 'Subtle', 'Natural', 'Loose'], canPrintToSeq: false,
  },
  velocity: {
    id: 'velocity', name: 'Velocity Shaper · Curve & Range', badge: 'VELO', category: 'fx_chain', switchKey: 'velSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Remapea la velocidad entrante con curvas Soft, Hard, S-Curve o nivel fijo y ventana Min/Max.',
    presets: ['Linear', 'Soft Pad', 'S-Curve', 'Fixed 110'], canPrintToSeq: false,
  },
  scale_harm: {
    id: 'scale_harm', name: 'Scale Quantizer & Harmonizer', badge: 'SCALE', category: 'fx_chain', switchKey: 'scaleSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Cuantiza notas a escala y añade voz armónica diatónica (+3ª, +5ª, ±8ª).',
    presets: ['Chromatic', 'C Maj +3rd', 'A Min +5th', 'C Pent +8va'], canPrintToSeq: false,
  },
  note_repeat: {
    id: 'note_repeat', name: 'Note Repeat · Ratchet', badge: 'REPEAT', category: 'fx_chain', switchKey: 'repeatSwitch',
    baseColor: 'var(--color-bg-secondary)', accentColor: 'var(--color-accent)',
    description: 'Redisparo sincronizado al tempo (1/8 a 1/32) mientras se mantiene pulsada la tecla.',
    presets: ['Off', '1/8 Groove', '1/16 Tight', '1/32 Roll'], canPrintToSeq: false,
  },
};

const faceplateFactories = new Map([
  ['arp', createArpMidiFaceplate], ['arpeggiator', createArpMidiFaceplate],
  ['pads', createPadsMidiFaceplate], ['mpc_pads', createPadsMidiFaceplate],
  ['chords', createChordMidiFaceplate], ['chord_performer', createChordMidiFaceplate],
  ['groove', createGrooveMidiFaceplate], ['groove_shuffle', createGrooveMidiFaceplate],
  ['chase', createChaseMidiFaceplate], ['chase_play', createChaseMidiFaceplate], ['midi_chase', createChaseMidiFaceplate],
  ['strummer', createStrummerMidiFaceplate], ['strum', createStrummerMidiFaceplate],
  ['humanizer', createHumanizerMidiFaceplate], ['human', createHumanizerMidiFaceplate],
  ['velocity', createVelocityMidiFaceplate], ['velo', createVelocityMidiFaceplate],
  ['scale_harm', createScaleHarmMidiFaceplate], ['scale', createScaleHarmMidiFaceplate],
  ['note_repeat', createNoteRepeatMidiFaceplate], ['repeat', createNoteRepeatMidiFaceplate],
]);

export function getMidiDescriptor(algoId) {
  const norm = String(algoId || '').toLowerCase().trim();
  if (MIDI_DESCRIPTORS[norm]) return MIDI_DESCRIPTORS[norm];
  if (norm.includes('chase')) return MIDI_DESCRIPTORS.chase;
  if (norm.includes('strum')) return MIDI_DESCRIPTORS.strummer;
  if (norm.includes('human')) return MIDI_DESCRIPTORS.humanizer;
  if (norm.includes('vel')) return MIDI_DESCRIPTORS.velocity;
  if (norm.includes('scale') || norm.includes('harm')) return MIDI_DESCRIPTORS.scale_harm;
  if (norm.includes('repeat')) return MIDI_DESCRIPTORS.note_repeat;
  if (norm.includes('pad')) return MIDI_DESCRIPTORS.pads;
  if (norm.includes('chord')) return MIDI_DESCRIPTORS.chords;
  if (norm.includes('groove')) return MIDI_DESCRIPTORS.groove;
  return MIDI_DESCRIPTORS.arp;
}

export function getAllMidiDescriptors() { return Object.values(MIDI_DESCRIPTORS); }
export function getChainMidiDescriptors() { return MIDI_FX_CHAIN_IDS.map((id) => MIDI_DESCRIPTORS[id]); }

export function mountMidiFaceplate(mountContainer, bridge, options = {}) {
  const algoId = options.midiFxId || 'arp';
  const factory = faceplateFactories.get(algoId) || createArpMidiFaceplate;
  return factory(mountContainer, bridge, options);
}

export function registerMidiFaceplate(algoId, factory, descriptor) {
  faceplateFactories.set(algoId, factory);
  if (descriptor) MIDI_DESCRIPTORS[algoId] = descriptor;
}
