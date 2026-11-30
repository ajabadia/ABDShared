/**
 * Tests del Wheel compartido (rueda filmstrip PITCH/MOD).
 * Rescatado de ABDSharedAssets/tests/wheel.test.js.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import { Wheel } from '../Components/index.js';

function makeSlot() {
  const slot = document.createElement('div');
  document.body.appendChild(slot);
  return slot;
}

function expectAnnouncedAsReadout(wheel) {
  const slider = wheel.container.querySelector('.kbd-wheel-slider');
  const readout = wheel.container.querySelector('.kbd-wheel-value');
  expect(slider.getAttribute('aria-valuetext')).toBe(readout.textContent);
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('Wheel', () => {
  it('anuncia el readout formateado, no el numero crudo del rango', () => {
    const wheel = new Wheel(makeSlot(), { type: 'mod', spriteUrl: 'test.png' });
    const slider = wheel.container.querySelector('.kbd-wheel-slider');
    expect(slider.getAttribute('aria-valuetext')).toBe('0');
    expectAnnouncedAsReadout(wheel);
    wheel.setValue(64, false);
    expect(slider.value).toBe('64');
    expect(slider.getAttribute('aria-valuetext')).toBe('64');
    expectAnnouncedAsReadout(wheel);
    wheel.destroy();
  });

  it('la rueda de pitch anuncia semitonos, no -8192..8191', () => {
    const wheel = new Wheel(makeSlot(), { type: 'pitch', spriteUrl: 'test.png' });
    const slider = wheel.container.querySelector('.kbd-wheel-slider');
    wheel.setValue(8192, false);
    expect(slider.value).toBe('8191');
    expect(slider.getAttribute('aria-valuetext')).toBe('+2');
    wheel.setValue(-4096, false);
    expect(slider.getAttribute('aria-valuetext')).toBe('-1');
    expectAnnouncedAsReadout(wheel);
    wheel.destroy();
  });

  it('al mover el rango el texto anunciado viaja con el valor', () => {
    const onChange = vi.fn();
    const wheel = new Wheel(makeSlot(), { type: 'mod', spriteUrl: 'test.png', onChange });
    const slider = wheel.container.querySelector('.kbd-wheel-slider');
    slider.value = '77';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith(77);
    expect(slider.getAttribute('aria-valuetext')).toBe('77');
    expectAnnouncedAsReadout(wheel);
    wheel.destroy();
  });

  it('el valueFormatter del host manda en las dos vias', () => {
    const wheel = new Wheel(makeSlot(), {
      type: 'mod',
      spriteUrl: 'test.png',
      valueFormatter: (val) => `${Math.round((val / 127) * 100)}%`,
    });
    const slider = wheel.container.querySelector('.kbd-wheel-slider');
    wheel.setValue(127, false);
    expect(slider.getAttribute('aria-valuetext')).toBe('100%');
    expectAnnouncedAsReadout(wheel);
    wheel.destroy();
  });

  it('un contenedor con contenido previo no cuelga la rueda', () => {
    const slot = makeSlot();
    slot.innerHTML = '<span class="stale">contenido previo</span>';
    const wheel = new Wheel(slot, { type: 'pitch', spriteUrl: 'test.png' });
    expect(slot.querySelectorAll('.kbd-wheel-slider')).toHaveLength(1);
    expect(slot.querySelector('.stale')).toBeNull();
    expect(slot.classList.contains('kbd-wheel-wrapper')).toBe(true);
    wheel.setValue(8191, false);
    expect(slot.querySelector('.kbd-wheel-value').textContent).toBe('+2');
    expectAnnouncedAsReadout(wheel);
    wheel.destroy();
    expect(slot.innerHTML).toBe('');
  });

  it('la segunda rueda se queda el contenedor, sin duplicar el rango', () => {
    const slot = makeSlot();
    const first = new Wheel(slot, { type: 'mod', spriteUrl: 'test.png' });
    const second = new Wheel(slot, { type: 'mod', spriteUrl: 'test.png' });
    expect(slot.querySelectorAll('.kbd-wheel-slider')).toHaveLength(1);
    expect(slot.contains(first.slider)).toBe(false);
    second.setValue(50, false);
    expect(slot.querySelector('.kbd-wheel-value').textContent).toBe('50');
    expectAnnouncedAsReadout(second);
    second.destroy();
  });

  it('arrastrar verticalmente la rueda mueve el valor y pitch bend rebota a 0 al soltar', () => {
    const onChange = vi.fn();
    const slot = makeSlot();
    const wheel = new Wheel(slot, { type: 'pitch', spriteUrl: 'test.png', onChange });
    const sprite = slot.querySelector('.kbd-wheel-sprite');
    sprite.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientY: 100 }));
    sprite.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientY: 50 }));
    expect(onChange).toHaveBeenCalled();
    expect(parseInt(wheel.slider.value, 10)).toBeGreaterThan(0);
    sprite.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientY: 50 }));
    expect(parseInt(wheel.slider.value, 10)).toBe(0);
    expect(onChange).toHaveBeenLastCalledWith(0);
    wheel.destroy();
  });
});
