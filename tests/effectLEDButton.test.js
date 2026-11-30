/**
 * Tests del boton LED de efecto (EffectLEDButton).
 * Rescatado de ABDSharedAssets/tests/effectLEDButton.test.js.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import './setup.js';
import { EffectLEDButton } from '../Components/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SPRITE_DIR = path.resolve(__dirname, '..', 'Assets', 'assets', 'junio');
const COLORS = ['orange', 'yellow', 'beige', 'patch-blue', 'grey', 'red'];
const spriteOf = (button) => (button.style.backgroundImage.match(/([^/]+\.png)/) ?? [])[1] ?? '';

describe('EffectLEDButton', () => {
  let host;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  describe('el sprite de cada color existe de verdad', () => {
    for (const color of COLORS) {
      it(`'${color}' pinta un sprite que esta en Assets/assets/junio/`, () => {
        const button = new EffectLEDButton(host, { color });
        const off = spriteOf(button.button);
        expect(off, 'no se pinto ninguna URL de sprite').not.toBe('');
        expect(readdirSync(SPRITE_DIR), `falta ${off} en Assets/assets/junio/`).toContain(off);
        expect(off).toMatch(/_off\.png$/);
      });
    }

    it('beige y patch-blue se sirven de los sprites BLANCO y AZUL', () => {
      expect(spriteOf(new EffectLEDButton(host, { color: 'beige' }).button)).toBe('button_white_off.png');
      expect(spriteOf(new EffectLEDButton(host, { color: 'patch-blue' }).button)).toBe('button_blue_off.png');
    });

    it('el MISMO sprite sobrevive a pulsar y a restaurar', () => {
      const button = new EffectLEDButton(host, { color: 'beige' });
      button.button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      expect(spriteOf(button.button), 'al pulsar').toBe('button_white_on.png');
      button.setValueSilent(false);
      expect(spriteOf(button.button), 'al restaurar').toBe('button_white_off.png');
    });

    it('los otros cuatro colores usan su propio nombre', () => {
      for (const color of ['orange', 'yellow', 'grey', 'red']) {
        expect(spriteOf(new EffectLEDButton(host, { color }).button)).toBe(`button_${color}_off.png`);
      }
    });
  });

  describe('enclavado y pulsacion', () => {
    it('nace con el estado que le pasan', () => {
      expect(new EffectLEDButton(host, { color: 'red', value: true }).getValue()).toBe(true);
      expect(new EffectLEDButton(host, { color: 'red' }).getValue()).toBe(false);
    });

    it('setValue AVISA y setValueSilent no: los dos caminos del contrato', () => {
      const onChange = vi.fn();
      const button = new EffectLEDButton(host, { color: 'red', onChange });
      button.setValue(true);
      expect(onChange).toHaveBeenCalledWith(true);
      onChange.mockClear();
      button.setValueSilent(false);
      expect(onChange, 'el silencioso no puede avisar').not.toHaveBeenCalled();
      expect(button.getValue()).toBe(false);
    });

    it('el momentary no enclava: avisa al soltar con false', () => {
      const seen = [];
      const button = new EffectLEDButton(host, {
        color: 'orange',
        momentary: true,
        onChange: (value) => seen.push(value),
      });
      button.button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      button.button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      expect(seen).toEqual([true, false]);
      expect(button.getValue(), 'un momentary se queda como estaba').toBe(false);
    });
  });

  it('acepta un id de selector, no solo un elemento', () => {
    host.id = 'por-id';
    const bySelector = new EffectLEDButton('#por-id', { color: 'grey' });
    expect(bySelector.container).toBe(host);
    expect(() => new EffectLEDButton('#no-existe', { color: 'grey' })).toThrow();
  });
});
