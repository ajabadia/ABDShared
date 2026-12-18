/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CompactStereoVu } from '../Components/Controls/compactStereoVu.js';

describe('CompactStereoVu Component', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    document.querySelectorAll('.abd-compact-vu-dialog').forEach((d) => d.remove());
  });

  it('renders dual L and R LED indicators in container', () => {
    const vu = new CompactStereoVu(container, { labelL: 'L', labelR: 'R' });
    const ledL = container.querySelector('[data-vu-ch="l"]');
    const ledR = container.querySelector('[data-vu-ch="r"]');
    expect(ledL).toBeTruthy();
    expect(ledR).toBeTruthy();
    expect(container.textContent).toContain('L');
    expect(container.textContent).toContain('R');
    vu.destroy();
  });

  it('updates LED classes based on signal levels', () => {
    const vu = new CompactStereoVu(container);
    const ledL = container.querySelector('[data-vu-ch="l"]');
    const ledR = container.querySelector('[data-vu-ch="r"]');

    vu.setLevels(0.0, 0.0);
    expect(ledL.className).toContain('is-off');
    expect(ledR.className).toContain('is-off');

    vu.setLevels(0.3, 0.7);
    expect(ledL.className).toContain('is-low');
    expect(ledR.className).toContain('is-mid');

    vu.setLevels(0.9, 1.0);
    expect(ledL.className).toContain('is-hot');
    expect(ledR.className).toContain('is-clip');

    vu.destroy();
  });

  it('creates dialog and toggles modal visibility', () => {
    const vu = new CompactStereoVu(container, { dialogTitle: 'TEST METER' });
    expect(vu.isOpen()).toBe(false);

    vu.open();
    expect(vu.isOpen()).toBe(true);

    vu.close();
    expect(vu.isOpen()).toBe(false);

    vu.toggle();
    expect(vu.isOpen()).toBe(true);

    vu.destroy();
  });

  it('switches between default LED view and analog VU meter view', () => {
    const vu = new CompactStereoVu(container, { dialogTitle: 'TEST METER' });
    vu.open();
    const dlg = document.querySelector('.abd-compact-vu-dialog');
    const ledHost = dlg.querySelector('[data-vu-panel="led"]');
    const analogHost = dlg.querySelector('[data-vu-panel="analog"]');
    expect(dlg.classList.contains('is-analog')).toBe(false);
    expect(ledHost.hidden).toBe(false);
    expect(analogHost.hidden).toBe(true);

    dlg.querySelector('[data-vu-view="analog"]').click();
    expect(dlg.classList.contains('is-analog')).toBe(true);
    expect(ledHost.hidden).toBe(true);
    expect(analogHost.hidden).toBe(false);
    expect(analogHost.querySelectorAll('.abd-analog-vu__dial').length).toBe(2);
    expect(analogHost.querySelectorAll('.abd-analog-vu__layer').length).toBe(8);

    vu.setLevels(0.5, 0.95);
    const needles = analogHost.querySelectorAll('.abd-analog-vu__needle');
    expect(needles[0].style.transform).toContain('rotate(');
    expect(needles[1].style.transform).not.toBe('rotate(0.00deg)');

    dlg.querySelector('[data-vu-view="led"]').click();
    expect(dlg.classList.contains('is-analog')).toBe(false);
    expect(ledHost.hidden).toBe(false);
    expect(analogHost.hidden).toBe(true);
    vu.destroy();
  });

  it('cleans up elements on destroy', () => {
    const vu = new CompactStereoVu(container);
    expect(container.innerHTML).not.toBe('');
    vu.destroy();
    expect(container.innerHTML).toBe('');
  });
});
