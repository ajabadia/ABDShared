import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

import {
  createFileDropRouter,
  detectHostKind,
  detectNativeHost,
} from '../Utils/index.js';

import {
  renderModulationArcSvg,
  createModulationRingsController,
  attachHoldRepeat,
  createMidiActivityLed,
  createRackZoomController,
  computeMinimapLayout,
  createRackMinimap,
  rectIntersectsRect,
  segmentIntersectsRect,
  polylineIntersectsRect,
  createRackSelectionController,
  formatSignalProbeReadout,
  createSignalProbeTooltip,
  normalizeMsegNodes,
  evaluateMseg,
  sampleMsegPolyline,
  validateMsegLoop,
  createMsegEditor,
} from '../Components/index.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeMockElement(tagName = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const children = [];
  const classes = new Set();
  const el = {
    tagName,
    children,
    style: {},
    hidden: false,
    textContent: '',
    offsetWidth: 160,
    offsetHeight: 32,
    get firstChild() { return children[0] || null; },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute: (k) => attrs.delete(k),
    appendChild: (c) => { children.push(c); return c; },
    removeChild: (c) => {
      const i = children.indexOf(c);
      if (i >= 0) children.splice(i, 1);
      return c;
    },
    remove: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 120 }),
    addEventListener: (t, fn) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t).add(fn);
    },
    removeEventListener: (t, fn) => listeners.get(t)?.delete(fn),
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
      return true;
    },
  };
  return el;
}

function makeMockDoc() {
  return {
    createElement: (tag) => makeMockElement(tag),
    createElementNS: (_ns, tag) => makeMockElement(tag),
  };
}

describe('P4 Block P2 Promotions (P4-21 .. P4-24) & JUCE-Free Hygiene', () => {
  it('P4-21: createFileDropRouter enruta .syx/.wav por cabecera, tamaño máximo y estado drag', async () => {
    const target = makeMockElement('div');
    const handled = [];
    const errors = [];
    const router = createFileDropRouter(target, {
      maxFileBytes: 1024,
      onDropError: (e) => errors.push(e.message),
      routes: [
        {
          id: 'sysex',
          extensions: ['.syx'],
          match: (_file, hdr) => hdr[0] === 0xf0,
          handle: async (file) => { handled.push(['sysex', file.name]); },
        },
        {
          id: 'wav',
          extensions: ['.wav'],
          handle: async (file) => { handled.push(['wav', file.name]); },
        },
      ],
    });

    target.dispatchEvent({ type: 'dragenter', preventDefault: vi.fn() });
    expect(target.classList.contains('is-drag-over')).toBe(true);
    target.dispatchEvent({ type: 'dragleave', preventDefault: vi.fn() });
    expect(target.classList.contains('is-drag-over')).toBe(false);

    const makeFakeFile = (name, bytes) => ({
      name,
      size: bytes.length,
      slice: (a, b) => ({ arrayBuffer: async () => new Uint8Array(bytes.slice(a, b)).buffer }),
    });

    await router.routeFiles([
      makeFakeFile('patch.syx', [0xf0, 0x41, 0x10, 0xf7]),
      makeFakeFile('bad.syx', [0x00, 0x01]),
      makeFakeFile('loop.wav', [0x52, 0x49, 0x46, 0x46]),
      { name: 'huge.wav', size: 4096 },
    ]);

    expect(handled).toEqual([
      ['sysex', 'patch.syx'],
      ['wav', 'loop.wav'],
    ]);
    expect(errors).toHaveLength(1);
    router.destroy();
  });

  it('P4-21: ModulationRings, HoldRepeat y MidiActivityLed', async () => {
    const posArc = renderModulationArcSvg(0.25, 0.4);
    expect(posArc.polarity).toBe('pos');
    expect(posArc.d.startsWith('M ')).toBe(true);
    expect(posArc.strokeVar).toContain('var(--');

    const negArc = renderModulationArcSvg(0.75, -0.3);
    expect(negArc.polarity).toBe('neg');

    const pathEl = makeMockElement('path');
    const rings = createModulationRingsController();
    rings.register('cutoff', pathEl);
    expect(rings.applyFrame({ cutoff: { base: 0.25, delta: 0.4 } })).toBe(1);
    expect(rings.applyFrame({ cutoff: { base: 0.25, delta: 0.4 } })).toBe(0); // epsilon skip
    rings.clear();

    vi.useFakeTimers();
    const btn = makeMockElement('button');
    let fires = 0;
    const detach = attachHoldRepeat(btn, () => { fires += 1; }, {
      initialDelayMs: 200,
      repeatIntervalMs: 50,
    });
    btn.dispatchEvent({ type: 'pointerdown', button: 0 });
    expect(fires).toBe(1);
    vi.advanceTimersByTime(310);
    expect(fires).toBeGreaterThanOrEqual(3);
    btn.dispatchEvent({ type: 'pointerup' });
    const countAfterUp = fires;
    vi.advanceTimersByTime(200);
    expect(fires).toBe(countAfterUp);
    detach();

    const doc = makeMockDoc();
    const ledContainer = makeMockElement('div');
    const led = createMidiActivityLed(ledContainer, { doc, holdMs: 80 });
    expect(led.isActive()).toBe(false);
    led.pulse({ kind: 'cc', channel: 3 });
    expect(led.isActive()).toBe(true);
    expect(led.element.getAttribute('data-kind')).toBe('cc');
    vi.advanceTimersByTime(90);
    expect(led.isActive()).toBe(false);
    led.destroy();
    vi.useRealTimers();
  });

  it('P4-22: rackZoom, rackMinimap, rackSelection (Liang-Barsky), signalProbeTooltip y MSEG', () => {
    const zoom = createRackZoomController({ minScale: 0.5, maxScale: 2.0 });
    const beforeWorld = zoom.screenToWorld(150, 80);
    zoom.zoomAtPoint(2.0, 150, 80);
    const afterWorld = zoom.screenToWorld(150, 80);
    expect(afterWorld.x).toBeCloseTo(beforeWorld.x, 5);
    expect(afterWorld.y).toBeCloseTo(beforeWorld.y, 5);

    const mods = [
      { id: 'm1', x: 0, y: 0, width: 100, height: 80 },
      { id: 'm2', x: 200, y: 120, width: 100, height: 80 },
    ];
    const layout = computeMinimapLayout(mods, { x: 0, y: 0, width: 160, height: 100 });
    expect(layout.modules).toHaveLength(2);
    const back = layout.minimapToWorld(layout.modules[0].x, layout.modules[0].y);
    expect(back.worldX).toBeCloseTo(0, 2);

    const doc = makeMockDoc();
    const mmHost = makeMockElement('div');
    const navCalls = [];
    const mm = createRackMinimap(mmHost, { doc, onNavigate: (pt) => navCalls.push(pt) });
    mm.update(mods, { x: 10, y: 10, width: 120, height: 90 });
    mm.element.dispatchEvent({ type: 'pointerdown', clientX: 50, clientY: 50 });
    expect(navCalls).toHaveLength(1);
    mm.destroy();

    expect(rectIntersectsRect(mods[0], { x: 50, y: 50, width: 40, height: 40 })).toBe(true);
    expect(segmentIntersectsRect(0, 0, 100, 100, { x: 40, y: 40, width: 20, height: 20 })).toBe(true);
    expect(segmentIntersectsRect(0, 0, 10, 10, { x: 40, y: 40, width: 20, height: 20 })).toBe(false);
    expect(polylineIntersectsRect([{ x: 0, y: 50 }, { x: 80, y: 50 }], { x: 40, y: 40, width: 20, height: 20 })).toBe(true);

    const sel = createRackSelectionController();
    const picked = sel.selectInRect({ x: -10, y: -10, width: 130, height: 100 }, {
      modules: mods,
      cables: [{ id: 'c1', points: [{ x: 10, y: 10 }, { x: 60, y: 60 }] }],
    });
    expect(picked).toEqual({ modules: ['m1'], cables: ['c1'] });

    expect(formatSignalProbeReadout({ rms: 0, unit: 'dBFS', label: 'VCO' })).toContain('-inf');
    const tipHost = makeMockElement('div');
    const tip = createSignalProbeTooltip(tipHost, { doc });
    tip.show({ x: 980, y: 740, viewportWidth: 1000, viewportHeight: 750, reading: { rms: 0.5, freqHz: 440 } });
    expect(tip.element.getAttribute('data-visible')).toBe('true');
    expect(parseFloat(tip.element.style.left)).toBeLessThanOrEqual(836);
    tip.destroy();

    const norm = normalizeMsegNodes([{ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0.5, y: 1, curve: 0 }]);
    expect(norm[0].x).toBe(0);
    expect(evaluateMseg(norm, 0.25)).toBeCloseTo(0.5, 4);
    expect(sampleMsegPolyline(norm, 16)).toHaveLength(17);
    expect(validateMsegLoop(norm, 0, 2).valid).toBe(true);
    expect(validateMsegLoop(norm, 2, 1).valid).toBe(false);

    const edHost = makeMockElement('div');
    const ed = createMsegEditor(edHost, { doc, nodes: norm });
    ed.addNode({ x: 0.75, y: 0.5, curve: 0 });
    expect(ed.getNodes()).toHaveLength(4);
    ed.destroy();
  });

  it('P4-24 & JUCE-Free Hygiene: verify_release --dry-run y cero JUCE en CI/bridges Phase 4', () => {
    const verifyScript = path.join(ROOT_DIR, 'Scripts', 'release', 'verify_release.mjs');
    const out = execFileSync(process.execPath, [verifyScript, '--root', ROOT_DIR, '--dry-run', '--json'], {
      encoding: 'utf8',
    });
    const parsed = JSON.parse(out);
    expect(parsed.ok).toBe(true);
    expect(parsed.dryRun).toBe(true);
    expect(parsed.stages.map((s) => s.id)).toContain('security-scan');
    expect(parsed.stages.map((s) => s.id)).toContain('line-limits');

    expect(detectHostKind(null)).toBe('wasm');
    expect(detectNativeHost({ __JUCE__: { backend: {} } })).toBe(false);

    const juceFreeFiles = [
      path.join(ROOT_DIR, '.github', 'actions', 'setup-webview2-sdk', 'action.yml'),
      path.join(ROOT_DIR, '.github', 'workflows', 'reusable-pluginval.yml'),
      path.join(ROOT_DIR, '.github', 'workflows', 'reusable-webui-visual-qa.yml'),
      path.join(ROOT_DIR, '.github', 'workflows', 'reusable-package-sign.yml'),
      path.join(ROOT_DIR, 'Docs', 'templates', 'build.bat.template'),
      path.join(ROOT_DIR, 'Utils', 'WebViewBridgeClient.js'),
      path.join(ROOT_DIR, 'Utils', 'Wasm', 'BaseWasmAudioBridge.js'),
    ];
    for (const f of juceFreeFiles) {
      expect(fs.existsSync(f)).toBe(true);
      const txt = fs.readFileSync(f, 'utf8');
      expect(txt.toLowerCase()).not.toContain('juce');
    }
    expect(fs.existsSync(path.join(ROOT_DIR, '.github', 'actions', 'setup-juce-webview2'))).toBe(false);
  });
});
