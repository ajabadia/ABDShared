/**
 * BIPOLAR knob — proportional fill & arc origin geometry.
 * Rescatado de ABDSharedAssets/tests/knobBipolar.test.js (1/2).
 */

import { describe, expect, it } from 'vitest';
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

describe('Knob — el relleno es proporcional al valor', () => {
  for (const [value, expected] of [[0, 0], [0.25, 67.5], [0.5, 135], [0.75, 202.5], [1, 270]]) {
    it(`unipolar con valor ${value} pinta ${expected} grados desde el inicio`, () => {
      const { knob } = mount({ value });
      expect(paintedDegrees(knob)).toBeCloseTo(expected, 1);
      expect(fromDegrees(knob)).toBeCloseTo(0, 1);
    });
  }

  it('el hueco del recorrido no se enciende nunca', () => {
    const { knob } = mount({ value: 0 });
    expect(paintedDegrees(knob)).toBeCloseTo(0, 3);
  });

  it('sin relleno el arco se oculta, porque el remate redondo dejaria un punto', () => {
    for (const [value, bipolar] of [[0, false], [0.5, true]]) {
      const { knob } = mount({ value, bipolar });
      expect(arcOf(knob).style.display, `valor ${value} bipolar ${bipolar}`).toBe('none');
    }
    const { knob } = mount({ value: 0.5, bipolar: false });
    expect(arcOf(knob).style.display).toBe('');
  });
});

describe('Knob bipolar — el origen del relleno', () => {
  it('bipolar llena desde el CENTRE hacia el valor', () => {
    const up = mount({ value: 0.75, bipolar: true }).knob;
    expect(fromDegrees(up)).toBeCloseTo(135, 1);
    expect(paintedDegrees(up)).toBeCloseTo(67.5, 1);

    const down = mount({ value: 0.25, bipolar: true }).knob;
    expect(fromDegrees(down)).toBeCloseTo(67.5, 1);
    expect(paintedDegrees(down)).toBeCloseTo(67.5, 1);
  });

  it('en el cero bipolar no hay relleno, y el arco no se aparta', () => {
    const { knob } = mount({ value: 0.5, bipolar: true });
    expect(paintedDegrees(knob)).toBeCloseTo(0, 3);
    expect(arcOf(knob).style.display, 'en el cero no hay punto de remate').toBe('none');
    expect(knob.getValue()).toBe(0.5);
  });

  it('la ventana de 270 grados va en el CSS transform, no en el atributo', () => {
    const { knob } = mount({ value: 0.5 });
    const arc = arcOf(knob);
    expect(arc.getAttribute('transform'), 'el atributo no debe volver').toBeNull();
    expect(arc.style.transform).toBe('rotate(135deg)');
    expect(arc.style.transformOrigin).toBe('25px 25px');
  });

  it('en los dos extremos bipolar llena media vuelta a cada lado', () => {
    const low = mount({ value: 0, bipolar: true }).knob;
    const high = mount({ value: 1, bipolar: true }).knob;
    expect(paintedDegrees(low)).toBeCloseTo(135, 1);
    expect(fromDegrees(low)).toBeCloseTo(0, 1);
    expect(paintedDegrees(high)).toBeCloseTo(135, 1);
    expect(fromDegrees(high)).toBeCloseTo(135, 1);
  });

  it('el mismo valor da el mismo ancho de arco en los dos sentidos', () => {
    const low = mount({ value: 0.25, bipolar: true }).knob;
    const high = mount({ value: 0.75, bipolar: true }).knob;
    expect(paintedDegrees(high)).toBeCloseTo(paintedDegrees(low));
  });

  it('ningun relleno bipolar se sale de la ventana de 270 grados', () => {
    for (let v = 0; v <= 1.0001; v += 0.05) {
      const { knob } = mount({ value: v, bipolar: true });
      const from = fromDegrees(knob);
      const painted = paintedDegrees(knob);
      expect(from).toBeGreaterThanOrEqual(-0.001);
      expect(from + painted).toBeLessThanOrEqual(270.001);
    }
  });
});
