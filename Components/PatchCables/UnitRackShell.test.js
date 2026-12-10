// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import '../../tests/setup.js';
import { createPortJack, createPortSocket, createUnitRackShell } from './index.js';

describe('PatchCables — UnitRackShell & PortSocket', () => {
  it('createUnitRackShell soporta defaults y opciones del rack 3U sin perder compatibilidad', () => {
    const onRemove = vi.fn();
    const extraLed = document.createElement('span');
    extraLed.className = 'preview-midi-led';

    const shell = createUnitRackShell({
      instanceId: 'm1',
      moduleId: 'vco',
      title: 'VCO',
      hp: 10,
      skin: 'moog',
      pinned: true,
      locked: true,
      bypassed: false,
      lockCustomSkin: true,
      screws: 2,
      screwStyle: 'hex',
      plateVars: '--mod-panel-bg: var(--surface);',
      headerExtras: [extraLed],
      onRemove,
      customFaceplate: true,
      mountJacks: false,
    });

    const { el, header, titleEl, hpEl, controls, jacks } = shell;
    expect(el.className).toBe('module-chassis');
    expect(el.dataset.instanceId).toBe('m1');
    expect(el.dataset.moduleId).toBe('vco');
    expect(el.dataset.hp).toBe('10');
    expect(el.dataset.skin).toBe('moog');
    expect(el.dataset.pinned).toBe('true');
    expect(el.dataset.locked).toBe('true');
    expect(el.dataset.bypassed).toBe('false');
    expect(el.getAttribute('data-lock-custom-skin')).toBe('true');
    expect(el.getAttribute('data-screw-style')).toBe('hex');
    expect(el.getAttribute('style')).toContain('--module-hp: 10;');
    expect(el.getAttribute('style')).toContain('--mod-panel-bg: var(--surface);');

    const screws = el.querySelectorAll('.mod-screw');
    expect(screws.length).toBe(2);
    expect(screws[0].getAttribute('aria-hidden')).toBe('true');

    expect(titleEl.textContent).toBe('VCO');
    expect(hpEl.textContent).toBe('10HP');
    expect(header.contains(extraLed)).toBe(true);
    expect(controls.className).toBe('ui-faceplate-spacer');
    expect(jacks.className).toBe('mod-jacks-bay');
    expect(el.contains(jacks)).toBe(false);

    header.querySelector('.mod-header__remove').click();
    expect(onRemove).toHaveBeenCalledWith('m1');

    const zeroScrews = createUnitRackShell({ instanceId: 'm2', screws: 0, hp: 6 });
    expect(zeroScrews.el.querySelectorAll('.mod-screw').length).toBe(0);
    expect(zeroScrews.el.contains(zeroScrews.jacks)).toBe(true);
    expect(zeroScrews.controls.getAttribute('style')).toContain('--mod-columns: 1;');
    expect(zeroScrews.jacks.getAttribute('style')).toContain('--mod-jack-columns: 2;');
  });

  it('createPortJack y createPortSocket exponen atributos 3U, actividad y etiquetas out', () => {
    const bareJack = createPortJack({
      id: 'm1.cv_in',
      direction: 'in',
      signal: 'cv',
      label: 'PITCH',
      active: true,
    });
    expect(bareJack.tagName).toBe('DIV');
    expect(bareJack.dataset.jackId).toBe('m1.cv_in');
    expect(bareJack.dataset.jackDirection).toBe('in');
    expect(bareJack.dataset.direction).toBe('in');
    expect(bareJack.dataset.portType).toBe('cv');
    expect(bareJack.dataset.signal).toBe('cv');
    expect(bareJack.getAttribute('style')).toContain('--jack-signal-color: var(--sig-cv);');
    expect(bareJack.getAttribute('style')).toContain('--jack-activity: 0.92;');

    const socket = createPortSocket({
      id: 'm1.out',
      direction: 'out',
      signal: 'audio',
      label: 'OUT',
      active: false,
      tag: 'button',
    });
    expect(socket.el.className).toBe('preview-port');
    expect(socket.jack.tagName).toBe('BUTTON');
    expect(socket.jack.type).toBe('button');
    expect(socket.jack.getAttribute('style')).toContain('--jack-activity: 0.25;');
    expect(socket.labelEl.classList.contains('mod-port-label--out')).toBe(true);
    expect(socket.labelEl.textContent).toBe('OUT');
  });
});
