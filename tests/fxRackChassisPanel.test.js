/**
 * ABDShared — tests/fxRackChassisPanel.test.js
 * Covers the polymorphic 19" FxRackChassisPanel (orientation, slotCount, collapse, picker, callbacks).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FxRackChassisPanel } from '../Components/index.js';

function makeHost() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  return host;
}

describe('FxRackChassisPanel polymorphic shared standard', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts horizontal 4-bay collapsed by default with label and topology callback', () => {
    const host = makeHost();
    const onOpenTopology = vi.fn();
    const panel = new FxRackChassisPanel(host, { orientation: 'horizontal', slotCount: 4, collapsible: true, collapsedLabel: 'EFFECTS RACK', onOpenTopology });
    const root = host.querySelector('.abd-fx-rack-chassis');
    expect(root).toBeTruthy();
    expect(root.classList.contains('is-horizontal')).toBe(true);
    expect(root.classList.contains('is-collapsed')).toBe(true);
    expect(root.querySelectorAll('.abd-fx-bay[data-bay]').length).toBe(0);
    expect(root.textContent).toContain('EFFECTS RACK');
    root.querySelector('[data-act="topology"]').click();
    expect(onOpenTopology).toHaveBeenCalledTimes(1);
    panel.toggle();
    expect(root.classList.contains('is-collapsed')).toBe(false);
    expect(root.querySelectorAll('.abd-fx-bay.is-empty').length).toBe(4);
    expect(root.textContent).toContain('+ BAHÍA 1: AÑADIR EFECTO');
    panel.destroy();
  });

  it('mounts vertical 8-bay expanded and supports picker, faceplate, bypass, target and remove callbacks', () => {
    const host = makeHost();
    const onOpenFaceplate = vi.fn();
    const onOpenTopology = vi.fn();
    const onPickEffect = vi.fn();
    const onToggleBypass = vi.fn();
    const onChangeSendTarget = vi.fn();
    const onRemoveEffect = vi.fn();
    const panel = new FxRackChassisPanel(host, {
      orientation: 'vertical', slotCount: 8, initialCollapsed: false,
      onOpenTopology, onOpenFaceplate, onPickEffect, onToggleBypass, onChangeSendTarget, onRemoveEffect,
    });
    const root = host.querySelector('.abd-fx-rack-chassis');
    expect(root.classList.contains('is-vertical')).toBe(true);
    expect(root.querySelectorAll('.abd-fx-bay.is-empty').length).toBe(8);

    root.querySelector('[data-act="add"][data-bay="0"]').click();
    const picker = document.querySelector('.mcx-rack-picker-popover');
    expect(picker).toBeTruthy();
    const items = picker.querySelectorAll('.mcx-rack-picker-item');
    expect(items.length).toBeGreaterThan(56);
    expect(picker.textContent).toContain('BAHÍA 1');

    panel._pick(0, { id: 'zita', rackEngine: 1, name: 'Zita Reverb' });
    expect(onPickEffect).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll('.abd-fx-bay.is-empty').length).toBe(7);
    expect(root.textContent).toContain('Zita Reverb');
    expect(root.textContent).toContain('► FACEPLATE');

    root.querySelector('.abd-fx-bay [data-act="faceplate"]').click();
    expect(onOpenFaceplate).toHaveBeenCalledWith(0);

    root.querySelector('.abd-fx-bay [data-act="bypass"]').click();
    expect(onToggleBypass).toHaveBeenCalledWith(0, true);
    expect(root.querySelector('.abd-fx-bay').classList.contains('is-bypassed')).toBe(true);

    const sel = root.querySelector('.abd-fx-bay-target');
    sel.value = '2';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onChangeSendTarget).toHaveBeenCalledWith(0, 2);

    root.querySelector('.abd-fx-bay [data-act="remove"]').click();
    expect(onRemoveEffect).toHaveBeenCalledWith(0);
    expect(root.querySelectorAll('.abd-fx-bay.is-empty').length).toBe(8);
    panel.destroy();
  });

  it('keeps the MIX range DOM node when moving the mix in single mode and syncs its label', () => {
    const host = makeHost();
    const onChangeSlotMix = vi.fn((bayIdx, mix) => {
      const slots = panel.getSlots();
      slots[bayIdx] = { ...slots[bayIdx], mix };
      panel.setSlots(slots);
    });
    const panel = new FxRackChassisPanel(host, {
      orientation: 'horizontal', slotCount: 4, initialCollapsed: false, inputMode: 'single', onChangeSlotMix,
      slots: [{ engine: 1, algoId: 'stereo_delay', name: 'Stereo Delay', mix: 1 }],
    });
    const root = host.querySelector('.abd-fx-rack-chassis');
    const range = root.querySelector('.abd-fx-bay-mix-range');
    expect(range).toBeTruthy();
    range.value = '25';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChangeSlotMix).toHaveBeenLastCalledWith(0, 0.25);
    expect(root.querySelector('.abd-fx-bay-mix-range')).toBe(range);
    expect(range.isConnected).toBe(true);
    expect(root.querySelector('.abd-fx-bay-mix-val').textContent).toBe('25%');
    range.value = '60';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelector('.abd-fx-bay-mix-range')).toBe(range);
    expect(root.querySelector('.abd-fx-bay-mix-val').textContent).toBe('60%');
    range.focus();
    const external = panel.getSlots();
    external[0].mix = 0.4;
    panel.setSlots(external);
    expect(root.querySelector('.abd-fx-bay-mix-range')).toBe(range);
    expect(range.value).toBe('40');
    expect(root.querySelector('.abd-fx-bay-mix-val').textContent).toBe('40%');
    external[0].bypass = true;
    panel.setSlots(external);
    expect(root.querySelector('.abd-fx-bay-mix-range')).not.toBe(range);
    expect(root.querySelector('.abd-fx-bay').classList.contains('is-bypassed')).toBe(true);
    panel.destroy();
  });

  it('keeps the mix value when a mix-only update arrives while collapsed', () => {
    const host = makeHost();
    const panel = new FxRackChassisPanel(host, {
      orientation: 'horizontal', slotCount: 4, initialCollapsed: true, inputMode: 'single',
      slots: [{ engine: 1, algoId: 'stereo_delay', name: 'Stereo Delay', mix: 1 }],
    });
    const slots = panel.getSlots();
    slots[0].mix = 0.3;
    panel.setSlots(slots);
    expect(host.querySelector('.abd-fx-bay-mix-range')).toBeNull();
    panel.toggle();
    const range = host.querySelector('.abd-fx-bay-mix-range');
    expect(range.value).toBe('30');
    expect(host.querySelector('.abd-fx-bay-mix-val').textContent).toBe('30%');
    panel.destroy();
  });

  it('syncs slots from host and exposes getSlots', () => {
    const host = makeHost();
    const panel = new FxRackChassisPanel(host, { orientation: 'horizontal', slotCount: 4, initialCollapsed: false });
    panel.setSlots([{ engine: 4, algoId: 'stereo_delay', name: 'Stereo Delay', bypass: false, chainTarget: -1 }]);
    const slots = panel.getSlots();
    expect(slots.length).toBe(4);
    expect(slots[0].algoId).toBe('stereo_delay');
    expect(slots[0].engine).toBe(4);
    expect(slots[1].engine).toBe(0);
    panel.destroy();
  });
});
