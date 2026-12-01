// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HardwareButtonToggle,
  HardwareFader,
  UnitBindingScope,
  attachUnitKitTooltip,
  mountKitFader,
  resolveSpecLabel,
} from '../Components/UnitKit/index.js';

describe('UnitKit Hardware Controls & Technical Tooltip', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('HardwareFader handles pointer drag, shift fine drag, dblclick reset, keyboard & setValue', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onChange = vi.fn();
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const fader = new HardwareFader(host, {
      value: 0.25,
      defaultValue: 0.5,
      length: 125,
      onChange,
      onDragStart,
      onDragEnd,
    });

    const el = host.querySelector('.v-slider.abd-hw-fader');
    expect(el).not.toBeNull();
    expect(el.querySelector('.handle')).not.toBeNull();

    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 125, left: 0, right: 32, width: 32, height: 125,
    });

    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientY: 62 }));
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalled();

    el.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientY: 10 }));
    expect(fader.value).toBeGreaterThan(0.8);

    const beforeShift = fader.value;
    el.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientY: 30, shiftKey: true }));
    expect(fader.value).toBeLessThan(beforeShift);

    el.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(fader.value).toBeCloseTo(0.5, 4);

    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(fader.value).toBeCloseTo(0.52, 4);

    fader.setValueSilent(0.1);
    expect(fader.value).toBeCloseTo(0.1, 4);

    // Scaled viewport (e.g. CSS transform scale(1.28)): handle.style.top stays in local pixels
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 125 });
    el.getBoundingClientRect.mockReturnValue({
      top: 0, bottom: 160, left: 0, right: 41, width: 41, height: 160,
    });
    fader.setValue(0);
    expect(fader.handle.style.top).toBe('109px');

    fader.destroy();
  });

  it('HardwareButtonToggle switches state and supports setValueSilent', () => {
    const host = document.createElement('div');
    const onChange = vi.fn();
    const btn = new HardwareButtonToggle(host, {
      activeLabel: 'BOOST ON',
      inactiveLabel: 'BOOST OFF',
      value: false,
      onChange,
    });

    expect(btn.btn.textContent).toBe('BOOST OFF');
    btn.btn.click();
    expect(onChange).toHaveBeenCalledWith(true);
    expect(btn.btn.textContent).toBe('BOOST ON');
    expect(btn.btn.classList.contains('is-active')).toBe(true);

    btn.setValueSilent(false);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(btn.btn.textContent).toBe('BOOST OFF');
    btn.destroy();
  });

  it('mountKitFader omits inline .abd-kit-val when showFaderValue is false', () => {
    const host = document.createElement('div');
    const scope = new UnitBindingScope();
    const mounted = mountKitFader(host, scope, { setParam: vi.fn() }, {
      key: 'hpfCutoff',
      label: 'Freq',
      min: 20,
      max: 2400,
      defaultValue: 20,
      unit: 'Hz',
    }, {
      showFaderValue: false,
      components: { slider: HardwareFader },
    });

    expect(mounted.valEl).toBeNull();
    expect(host.querySelector('.abd-kit-val')).toBeNull();
    expect(host.querySelector('.v-slider')).not.toBeNull();
    scope.destroy();
  });

  it('attachUnitKitTooltip renders technical metadata and updates live value', () => {
    const root = document.createElement('div');
    const cell = document.createElement('div');
    cell.dataset.paramId = 'hpfCutoff';
    root.appendChild(cell);
    document.body.appendChild(root);

    const tt = attachUnitKitTooltip(root, {
      showDelay: 0,
      resolveMeta: () => ({
        title: 'HPF CUTOFF',
        value: '20.0 Hz',
        rows: [
          { key: 'NRPN', val: 'NRPN 0:18', tone: 'blue' },
          { key: 'SysEx Byte', val: 'b[18]', tone: 'green' },
        ],
        description: 'High-pass cutoff frequency',
      }),
    });

    cell.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 40, clientY: 50 }));
    const popup = document.querySelector('.abd-kit-tooltip');
    expect(popup).not.toBeNull();
    expect(popup.classList.contains('is-visible')).toBe(true);
    expect(popup.textContent).toContain('HPF CUTOFF');
    expect(popup.textContent).toContain('20.0 Hz');
    expect(popup.textContent).toContain('NRPN 0:18');

    tt.updateLive('hpfCutoff', '440.0 Hz');
    expect(popup.querySelector('.abd-kit-tt-live-val')?.textContent).toBe('440.0 Hz');

    tt.destroy();
  });

  it('resolveSpecLabel preserves empty label and hideLabel without falling back to raw key', () => {
    expect(resolveSpecLabel({ key: 'vcfModel', label: '' })).toBe('');
    expect(resolveSpecLabel({ key: 'vcfModel', hideLabel: true, label: 'VCF Model' })).toBe('');
    expect(resolveSpecLabel({ key: 'vcfModel', label: 'Model' })).toBe('Model');
  });
});
