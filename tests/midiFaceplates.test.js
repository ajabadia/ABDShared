/**
 * ABDShared -- tests/midiFaceplates.test.js
 * Unit tests for MidiFaceplateRegistry, faceplates and MidiFaceplateModal.
 * Strict line limit: < 200 lines.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  MidiFaceplateModal,
  getMidiDescriptor,
  getAllMidiDescriptors,
  mountMidiFaceplate,
  ArpMidiFaceplate,
  PadsMidiFaceplate,
  ChordMidiFaceplate,
  GrooveMidiFaceplate,
} from '../Components/MidiFaceplates/index.js';

describe('MidiFaceplates & MidiFaceplateModal', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('retrieves descriptor and pre-configured metadata for canonical MIDI algorithms', () => {
    const arp = getMidiDescriptor('arp');
    expect(arp.name).toBe('Groove Arpeggiator');
    expect(arp.badge).toBe('ARP');
    expect(arp.category).toBe('arpeggio');
    expect(arp.canPrintToSeq).toBe(true);

    const pads = getMidiDescriptor('pads');
    expect(pads.name).toBe('MPC 16-Pads Matrix');
    expect(pads.badge).toBe('PADS');
    expect(pads.category).toBe('performance');

    const chords = getMidiDescriptor('chords');
    expect(chords.name).toBe('Chord Performer & Memory');
    expect(chords.badge).toBe('CHORD');
    expect(chords.category).toBe('harmony');

    const groove = getMidiDescriptor('groove');
    expect(groove.name).toBe('Groove & Swing Engine');
    expect(groove.badge).toBe('GROOVE');
    expect(groove.category).toBe('groove');

    const chase = getMidiDescriptor('chase');
    expect(chase.badge).toBe('CHASE');
    expect(chase.category).toBe('echo');

    const all = getAllMidiDescriptors();
    expect(all.length).toBe(10);
  });

  it('mounts bespoke MIDI faceplates based on algoId', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const mockBridge = {
      getPartIndex: () => 0,
      setPartIndex: () => {},
      getParam: (key) => (key === 'arpEnabled' ? 1 : 0),
      setParam: () => {},
      noteOn: () => {},
      noteOff: () => {},
      triggerChord: () => {},
      printToSequence: () => {},
    };

    const fpArp = mountMidiFaceplate(container, mockBridge, { midiFxId: 'arp', partIndex: 0 });
    expect(fpArp).toBeInstanceOf(ArpMidiFaceplate);
    expect(container.querySelector('.abd-arp-embedded-wrap')).toBeTruthy();
    fpArp.destroy();

    const fpPads = mountMidiFaceplate(container, mockBridge, { midiFxId: 'pads', partIndex: 1 });
    expect(fpPads).toBeInstanceOf(PadsMidiFaceplate);
    expect(container.querySelector('.abd-pads-faceplate-wrap')).toBeTruthy();
    fpPads.destroy();

    const fpChord = mountMidiFaceplate(container, mockBridge, { midiFxId: 'chords', partIndex: 2 });
    expect(fpChord).toBeInstanceOf(ChordMidiFaceplate);
    expect(container.querySelector('.abd-chord-faceplate-wrap')).toBeTruthy();
    fpChord.destroy();

    const fpGroove = mountMidiFaceplate(container, mockBridge, { midiFxId: 'groove', partIndex: 3 });
    expect(fpGroove).toBeInstanceOf(GrooveMidiFaceplate);
    expect(container.querySelector('.abd-groove-faceplate-wrap')).toBeTruthy();
    fpGroove.destroy();
  });

  it('opens universal 19-inch modal dialog, changes part and closes cleanly', () => {
    let bypassed = false;
    let currentPart = 2;
    const mockBridge = {
      getPartIndex: () => currentPart,
      setPartIndex: (idx) => { currentPart = idx; },
      isBypassed: () => bypassed,
      setBypass: (b) => { bypassed = b; },
      getParam: () => 0.5,
      setParam: () => {},
      noteOn: () => {},
      noteOff: () => {},
    };

    const modal = new MidiFaceplateModal({ bridge: mockBridge });
    expect(modal.isOpen()).toBe(false);

    modal.open(currentPart, 'arp', mockBridge);
    expect(modal.isOpen()).toBe(true);
    expect(document.querySelector('.abd-midi-dialog')).toBeTruthy();
    expect(document.querySelector('#midi-modal-part-val')?.textContent).toBe('P03');

    // Test part stepper
    modal.changePart(1);
    expect(currentPart).toBe(3);
    expect(document.querySelector('#midi-modal-part-val')?.textContent).toBe('P04');

    // Test close
    modal.close();
    expect(modal.isOpen()).toBe(false);
    expect(document.querySelector('.abd-midi-dialog')).toBeFalsy();
  });
});
