/**
 * ABDShared -- Components/MidiFaceplates/index.js
 * Universal Modular MidiFaceplates barrel export.
 * Strict line limit: < 200 lines.
 */

export { MidiFaceplateModal, createMidiFaceplateModal } from './MidiFaceplateModal.js';
export {
  MIDI_DESCRIPTORS,
  getMidiDescriptor,
  getAllMidiDescriptors,
  mountMidiFaceplate,
  registerMidiFaceplate,
} from './midiFaceplateRegistry.js';

export { ArpMidiFaceplate, createArpMidiFaceplate } from './faceplates/ArpMidiFaceplate.js';
export { PadsMidiFaceplate, createPadsMidiFaceplate } from './faceplates/PadsMidiFaceplate.js';
export { ChordMidiFaceplate, createChordMidiFaceplate } from './faceplates/ChordMidiFaceplate.js';
export { GrooveMidiFaceplate, createGrooveMidiFaceplate } from './faceplates/GrooveMidiFaceplate.js';
