/**
 * BIPOLAR knob — pointer invariance, rest mark & contract preservation.
 * Rescatado de ABDSharedAssets/tests/knobBipolar.test.js (2/2).
 */

import { describe, expect, it, vi } from 'vitest';
import { Knob } from '../Components/index.js';

const CIRCUMFERENCE = 2 * Math.PI * 20.5;
const arcOf = (knob) => knob.dial.querySelector('.abd-knob__arc');
const paintedDegrees = (knob) => {
  const dash = arcOf(knob).style.strokeDasharray.split(/[ ,]+/);
  return (Number(dash[0]) / CIRCUMFERENCE) * 360;
};
const fromDegrees = (knob) => (-Number(arcOf(knob).style.strokeDashoffset) / CIRCUMFERENCE) * 360;

function mount(options = {}) {
  const container = document.createElement('div');
  document.body.append(container);
  return { knob: new Knob(container, { size: 48, ...options }), container };
}

describe('Knob bipolar — el puntero NO se mueve', () => {
  it('el mismo valor normalizado apunta al mismo sitio con y sin bipolar', () => {
    for (const value of [0, 0.25, 0.5, 0.75, 1]) {
      const plain = mount({ value }).knob;
      const bipolar = mount({ value, bipolar: true }).knob;
      expect(bipolar.dial.querySelector('.abd-knob__pointer').style.transform)
        .toBe(plain.dial.querySelector('.abd-knob__pointer').style.transform);
    }
  });

  it('setValue mueve el relleno y el puntero en los dos modos', () => {
    const { knob } = mount({ value: 0.5, bipolar: true });
    knob.setValue(0);
    expect(fromDegrees(knob)).toBeCloseTo(0, 1);
    expect(paintedDegrees(knob)).toBeCloseTo(135, 1);
    knob.setValue(1);
    expect(fromDegrees(knob)).toBeCloseTo(135, 1);
    expect(paintedDegrees(knob)).toBeCloseTo(135, 1);
  });
});

describe('Knob bipolar — la marca del reposo', () => {
  it('solo existe cuando el mando es bipolar', () => {
    expect(mount({ value: 0.5 }).knob.dial.querySelector('.abd-knob__rest')).toBeNull();
    expect(mount({ value: 0.5, bipolar: true }).knob.dial.querySelector('.abd-knob__rest')).not.toBeNull();
  });

  it('cae en el CENTRO del recorrido, en el hueco entre el puntero y el arco', () => {
    const rest = mount({ value: 0.5, bipolar: true }).knob.dial.querySelector('.abd-knob__rest');
    expect(rest.getAttribute('cx')).toBe('25');
    expect(rest.getAttribute('cy')).toBe('10');
    expect(Number(rest.getAttribute('r'))).toBeLessThanOrEqual(1.5);
  });

  it('el wrapper lo declara, para un skin o un tema que no sea el vector', () => {
    expect(mount({}).knob.wrapper.dataset.bipolar).toBe('false');
    expect(mount({ bipolar: true }).knob.wrapper.dataset.bipolar).toBe('true');
  });
});

describe('Knob bipolar — no toca el contrato', () => {
  it('el valor sigue siendo 0..1 y el aria no se entera', () => {
    const { knob } = mount({ value: 0.5, bipolar: true, format: (v) => `${Math.round((v - 0.5) * 2) * 100}` });
    expect(knob.getValue()).toBe(0.5);
    expect(knob.dial.getAttribute('aria-valuemin')).toBe('0');
    expect(knob.dial.getAttribute('aria-valuemax')).toBe('1');
    expect(knob.dial.getAttribute('aria-valuenow')).toBe('0.5');
  });

  it('bipolar es solo pintura: setValue no avisa y el gesto sigue igual', () => {
    const onChange = vi.fn();
    const { knob } = mount({ value: 0.5, bipolar: true, onChange });
    knob.setValue(0.8);
    expect(onChange).not.toHaveBeenCalled();
    knob.dial.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(knob.getValue()).toBe(0.5);
  });

  it('una piel que no pinta arco (ms2000) acepta la opcion sin romperse', () => {
    const { knob } = mount({ value: 0.5, skin: 'ms2000', bipolar: true });
    expect(knob.getValue()).toBe(0.5);
    expect(knob.dial.querySelector('.abd-ms2000-knob')).not.toBeNull();
    knob.setValue(0.75);
    expect(knob.dial.querySelector('.abd-knob__rest'), 'la marca es del skin vector').toBeNull();
  });
});
