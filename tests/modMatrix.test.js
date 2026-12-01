// @vitest-environment jsdom
/**
 * ABDShared — tests/modMatrix.test.js
 * Verifies ModMatrix v2: read-only compatibility, inline editable mode,
 * 32-slot B1..B4 pagination, Compact, Reset, setLive, and List/Graph canvas toggle.
 * Strictly < 160 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import { ModMatrix } from '../Components/ModMatrix/index.js';

const MOCK_CONTRACT = {
  slots: 4,
  sources: [
    { label: 'Off', category: 'none' },
    { label: 'LFO 1', category: 'lfo' },
    { label: 'Env 2', category: 'envelope' },
  ],
  destinations: [
    { label: 'Off', category: 'none', parameterId: null },
    { label: 'VCF Cutoff', category: 'filter', parameterId: 'cutoff' },
    { label: 'Resonance', category: 'filter', parameterId: 'resonance' },
  ],
};

describe('ModMatrix v2 (8/32 slots + List/Graph + Inline Edit)', () => {
  let host;

  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('preserves read-only contract (paint, onSelectSlot 1-based, setLive, onCompact, flow strip)', () => {
    const onSelectSlot = vi.fn();
    const onCompact = vi.fn();
    const onAnnounce = vi.fn();
    const matrix = new ModMatrix(host, {
      contract: { ...MOCK_CONTRACT, slots: 16 },
      visibleSlots: 4,
      onSelectSlot,
      onCompact,
      onAnnounce,
    });

    matrix.paint([
      { source: 1, destination: 1, amount: 0.5 },
      { source: 0, destination: 2, amount: 0.4 },
    ]);
    matrix.setLive({ 1: -0.35 });

    expect(host.querySelector('.mod-matrix__count').textContent).toBe('1 / 16 routes');
    expect(host.querySelectorAll('.mod-matrix__row')[0].dataset.live).toBe('true');
    expect(host.querySelectorAll('.mod-matrix__row')[1].dataset.live).toBe('false');
    expect(host.querySelector('.mod-matrix__live').dataset.side).toBe('negative');
    expect(host.querySelector('.mod-matrix__flow').getAttribute('aria-hidden')).toBe('true');

    host.querySelectorAll('.mod-matrix__row')[2].click();
    expect(onSelectSlot).toHaveBeenCalledWith(3);

    host.querySelector('.mod-matrix__compact').click();
    expect(onCompact).toHaveBeenCalledTimes(1);
    expect(onAnnounce).toHaveBeenCalledWith('Rutas compactadas');
    matrix.destroy();
  });

  it('supports inline editing (bipolar128), dblclick-to-zero depth, and Reset', () => {
    const onRouteChange = vi.fn();
    const matrix = new ModMatrix(host, {
      contract: MOCK_CONTRACT,
      slots: 8,
      visibleSlots: 8,
      editable: true,
      depthMode: 'bipolar128',
      onRouteChange,
    });

    const row0 = host.querySelector('.mod-matrix__row[data-bus="0"]');
    const srcSel = row0.querySelector('[data-field="source"]');
    const depthInp = row0.querySelector('[data-field="depth"]');
    const dstSel = row0.querySelector('[data-field="destination"]');

    srcSel.value = '1';
    srcSel.dispatchEvent(new Event('change', { bubbles: true }));
    dstSel.value = '2';
    dstSel.dispatchEvent(new Event('change', { bubbles: true }));
    depthInp.value = '-64';
    depthInp.dispatchEvent(new Event('input', { bubbles: true }));

    expect(onRouteChange).toHaveBeenLastCalledWith(0, expect.objectContaining({
      source: 1,
      destination: 2,
      depth: -64,
    }));
    expect(row0.querySelector('[data-field="depthVal"]').textContent).toBe('-64');
    expect(row0.querySelector('[data-field="depthVal"]').dataset.sign).toBe('negative');
    expect(row0.querySelector('[data-field="status"]').textContent).toBe('ON');
    expect(srcSel.style.getPropertyValue('--mod-cat-color')).not.toBe('');

    depthInp.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(onRouteChange).toHaveBeenLastCalledWith(0, expect.objectContaining({ depth: 0 }));
    expect(row0.querySelector('[data-field="depthVal"]').dataset.sign).toBe('zero');

    row0.querySelector('[data-field="clear"]').click();
    expect(row0.querySelector('[data-field="status"]').textContent).toBe('OFF');

    host.querySelector('[data-el="mod-reset"]').click();
    expect(host.querySelector('.mod-matrix__count').textContent).toBe('0 / 8 routes');
    matrix.destroy();
  });

  it('respects locale: es counter label and toggles colhead with graph view', () => {
    const matrix = new ModMatrix(host, { contract: MOCK_CONTRACT, slots: 8, visibleSlots: 8, editable: true, locale: 'es', onRouteChange: vi.fn() });
    expect(host.querySelector('.mod-matrix__count').textContent).toBe('0 / 8 rutas');
    expect(host.querySelector('.mod-matrix__colhead').hidden).toBe(false);
    host.querySelector('[data-view="graph"]').click();
    expect(host.querySelector('.mod-matrix__colhead').hidden).toBe(true);
    matrix.destroy();
  });

  it('renders B1..B4 pages for 32 slots and compacts late active routes to front', () => {
    const onRouteChange = vi.fn();
    const matrix = new ModMatrix(host, {
      contract: MOCK_CONTRACT,
      slots: 32,
      visibleSlots: 8,
      editable: true,
      depthMode: 'bipolar128',
      onRouteChange,
    });

    const pages = host.querySelectorAll('.mod-matrix__page-btn');
    expect(pages).toHaveLength(4);

    const routes = Array.from({ length: 32 }, () => ({ source: 0, destination: 0, depth: 0 }));
    routes[20] = { source: 2, destination: 1, depth: 90 };
    matrix.paint(routes);

    expect(pages[2].textContent).toBe('B3 (1)');
    pages[1].click();
    expect(host.querySelector('.mod-matrix__row').dataset.bus).toBe('8');
    expect(host.querySelector('.mod-matrix__row').dataset.slot).toBe('9');

    host.querySelector('.mod-matrix__compact').click();
    expect(onRouteChange).toHaveBeenCalledWith(0, expect.objectContaining({ source: 2, destination: 1, depth: 90 }));
    expect(onRouteChange).toHaveBeenCalledWith(20, expect.objectContaining({ source: 0, destination: 0, depth: 0 }));

    matrix.setSlotCount(8);
    expect(host.querySelectorAll('.mod-matrix__page-btn')).toHaveLength(0);
    expect(host.querySelector('.mod-matrix__count').textContent).toBe('1 / 8 routes');
    matrix.setSlotCount(32);
    expect(host.querySelectorAll('.mod-matrix__page-btn')).toHaveLength(4);
    matrix.destroy();
  });

  it('toggles cleanly between List and Graph Bezier canvas views in JSDOM', () => {
    const matrix = new ModMatrix(host, { contract: MOCK_CONTRACT, showGraphToggle: true });
    expect(matrix.rootElement.dataset.viewMode).toBe('list');
    expect(host.querySelector('.mod-matrix__graph-wrap').hidden).toBe(true);

    host.querySelector('[data-view="graph"]').click();
    expect(matrix.rootElement.dataset.viewMode).toBe('graph');
    expect(host.querySelector('.mod-matrix__list').hidden).toBe(true);
    expect(host.querySelector('.mod-matrix__graph-wrap').hidden).toBe(false);
    expect(host.querySelector('.mod-matrix__canvas')).not.toBeNull();

    host.querySelector('[data-view="list"]').click();
    expect(host.querySelector('.mod-matrix__list').hidden).toBe(false);
    matrix.destroy();
    expect(host.children).toHaveLength(0);
  });

  it('normalizes aseptic [-1, +1] amount cleanly across arbitrary depthRange (-63..+63 MS2000)', () => {
    const onRouteChange = vi.fn();
    const matrix = new ModMatrix(host, {
      contract: MOCK_CONTRACT,
      slots: 4,
      visibleSlots: 4,
      editable: true,
      depthRange: { min: -63, max: 63, step: 1 },
      onRouteChange,
    });

    const depthInp = host.querySelector('.mod-matrix__row[data-bus="0"] [data-field="depth"]');
    expect(depthInp.min).toBe('-63');
    expect(depthInp.max).toBe('63');

    depthInp.value = '-63';
    depthInp.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onRouteChange).toHaveBeenLastCalledWith(0, expect.objectContaining({ depth: -63, amount: -1 }));
    matrix.destroy();
  });
});
