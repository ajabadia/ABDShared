/**
 * ABDShared -- Tests/midiFxChainAndModal.test.js
 * Unit tests for StandaloneMidiFxChain (6 MIDI FX) and MidiFaceplateModal (6-tab LEDs, 0 <select>).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MidiFaceplateModal,
  createStandaloneMidiFxChain,
  getChainMidiDescriptors,
} from '../Components/MidiFaceplates/index.js';

function installDialogPolyfill() {
  if (!HTMLDialogElement.prototype.show) {
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
  }
}

describe('StandaloneMidiFxChain + MidiFaceplateModal (6-tab FX Rack)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    installDialogPolyfill();
  });

  it('procesa Velocity Shaper y Scale/Harmonizer con Note-Off pareado', () => {
    const on = vi.fn();
    const off = vi.fn();
    const chain = createStandaloneMidiFxChain({
      partCount: 1,
      emitNoteOn: on,
      emitNoteOff: off,
    });

    chain.setParam(0, 'velSwitch', 1);
    chain.setParam(0, 'velCurve', 4); // Fixed
    chain.setParam(0, 'velFixed', 100);
    chain.setParam(0, 'scaleSwitch', 1);
    chain.setParam(0, 'scaleRoot', 0);
    chain.setParam(0, 'scaleType', 1); // C Major
    chain.setParam(0, 'harmInterval', 1); // +3rd

    chain.noteOn(0, 61, 0.3); // C#4 -> snaps to C4 (60) or D4 (62) + diatonic 3rd
    expect(on).toHaveBeenCalledTimes(2);
    const [p0, n0, v0] = on.mock.calls[0];
    expect(p0).toBe(0);
    expect([60, 62]).toContain(n0);
    expect(v0).toBeCloseTo(100 / 127, 2);

    chain.noteOff(0, 61);
    expect(off).toHaveBeenCalledTimes(2);
    chain.destroy();
  });

  it('delega Chase Play al motor nativo cuando isNativeChasePart es true sin duplicar ecos', () => {
    vi.useFakeTimers();
    const on = vi.fn();
    const fwd = vi.fn();
    let engineChaseTime = 41;
    const chain = createStandaloneMidiFxChain({
      partCount: 2,
      emitNoteOn: on,
      isNativeChasePart: (p) => p === 0,
      onForwardChaseParam: (_p, k, v) => fwd(k, v),
      getForwardedChaseParam: (_p, k) => (k === 'chaseTime' ? engineChaseTime : 1),
    });

    const bridge0 = chain.createModalBridge(0);
    bridge0.setParam('chaseTime', 16);
    expect(fwd).toHaveBeenCalledWith('chaseTime', 16);
    expect(bridge0.getParam('chaseTime')).toBe(41);

    bridge0.setParam('chaseSwitch', 1);
    chain.noteOn(0, 60, 0.8);
    vi.advanceTimersByTime(1000);
    expect(on).toHaveBeenCalledTimes(1); // Native La50 handles Chase internally

    // Part 1 is NOT native -> JS schedules Chase echo
    chain.setParam(1, 'chaseSwitch', 1);
    chain.setParam(1, 'chaseTime', 10);
    chain.setParam(1, 'chaseLevel', 75);
    chain.noteOn(1, 64, 0.8);
    vi.advanceTimersByTime(1000);
    expect(on).toHaveBeenCalledTimes(3); // 1 original + 1 Chase echo on part 1

    vi.useRealTimers();
    chain.destroy();
  });

  it('renderiza 6 pestañas con LEDs activos/inactivos y cero <select> en modo fx_rack', () => {
    const chain = createStandaloneMidiFxChain({ partCount: 1 });
    chain.setParam(0, 'strumSwitch', 1);
    const modal = new MidiFaceplateModal({
      partIndex: 0,
      partCount: 1,
      mode: 'fx_rack',
      algoId: 'chase',
      bridge: chain.createModalBridge(0),
    });

    modal.open(0);
    const dlg = document.querySelector('dialog.abd-midi-dialog');
    expect(dlg).toBeTruthy();
    expect(dlg.querySelectorAll('select').length).toBe(0);
    expect(dlg.querySelectorAll('[data-midi-tab]').length).toBe(getChainMidiDescriptors().length);
    expect(dlg.querySelector('[data-midi-led="strummer"]')?.classList.contains('is-on')).toBe(true);
    expect(dlg.querySelector('[data-midi-led="chase"]')?.classList.contains('is-on')).toBe(false);
    expect(dlg.querySelector('#midi-modal-part-val')).toBeNull(); // hidden for partCount=1

    dlg.querySelector('[data-midi-tab="strummer"]')?.click();
    expect(dlg.querySelector('.abd-midi-strummer-faceplate')).toBeTruthy();

    modal.destroy();
    chain.destroy();
  });
});
