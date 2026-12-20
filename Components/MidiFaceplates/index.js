/**
 * ABDShared -- Components/MidiFaceplates/index.js
 * Universal Modular MidiFaceplates barrel export.
 * Strict line limit: < 200 lines.
 */

export { MidiFaceplateModal, createMidiFaceplateModal } from './MidiFaceplateModal.js';
export { createStandaloneMidiFxChain } from './StandaloneMidiFxChain.js';
export {
  MIDI_DESCRIPTORS,
  MIDI_FX_CHAIN_IDS,
  getMidiDescriptor,
  getAllMidiDescriptors,
  getChainMidiDescriptors,
  mountMidiFaceplate,
  registerMidiFaceplate,
} from './midiFaceplateRegistry.js';

export { ArpMidiFaceplate, createArpMidiFaceplate } from './faceplates/ArpMidiFaceplate.js';
export { PadsMidiFaceplate, createPadsMidiFaceplate } from './faceplates/PadsMidiFaceplate.js';
export { ChordMidiFaceplate, createChordMidiFaceplate } from './faceplates/ChordMidiFaceplate.js';
export { GrooveMidiFaceplate, createGrooveMidiFaceplate } from './faceplates/GrooveMidiFaceplate.js';
export { ChaseMidiFaceplate, createChaseMidiFaceplate } from './faceplates/ChaseMidiFaceplate.js';
export { StrummerMidiFaceplate, createStrummerMidiFaceplate } from './faceplates/StrummerMidiFaceplate.js';
export { HumanizerMidiFaceplate, createHumanizerMidiFaceplate } from './faceplates/HumanizerMidiFaceplate.js';
export { VelocityMidiFaceplate, createVelocityMidiFaceplate } from './faceplates/VelocityMidiFaceplate.js';
export { ScaleHarmMidiFaceplate, createScaleHarmMidiFaceplate } from './faceplates/ScaleHarmMidiFaceplate.js';
export { NoteRepeatMidiFaceplate, createNoteRepeatMidiFaceplate } from './faceplates/NoteRepeatMidiFaceplate.js';
