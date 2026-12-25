// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  UnitBindingScope,
  mountUnitKitV3Surface,
  resolveCddControlSpec,
  resolveVariationCascade,
} from '../Components/UnitKit/index.js';
import {
  buildCanonicalSynthMenus,
  createCanonicalSynthHud,
} from '../Components/SynthNavBar/index.js';
import { runAbdToolsCli } from '../Scripts/abd-tools.mjs';
import { checkGalleryAssets } from '../Scripts/webui/serve_ui_gallery.mjs';

const sharedRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const d50Spec = JSON.parse(
  fs.readFileSync(path.join(sharedRoot, 'Contracts/roland_d50_parameter_spec.json'), 'utf8'),
);

describe('Fase F3 — UnitKit v3, Canonical SynthNavBar & ui:gallery', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('resolves pure paramId -> CDD v2.0 metadata and 4-level variation cascade', () => {
    const resolved = resolveCddControlSpec({ paramId: 'reverbBalance', size: 'lg' }, d50Spec);
    expect(resolved.id).toBe('reverbBalance');
    expect(resolved.max).toBeGreaterThan(0);
    expect(resolved.label.length).toBeGreaterThan(0);

    const cascade = resolveVariationCascade({
      suiteDefaults: { variant: 'ms2000', size: 'md' },
      uiDefaults: { variant: 'junio', size: 'md' },
      blockSkin: { variant: 'roland-alpha' },
      controlSpec: { variant: 'moog-fluted', size: 'lg', accent: 'amber' },
    });
    expect(cascade).toEqual({ variant: 'moog-fluted', size: 'lg', accent: 'amber', skin: 'moog-fluted' });
  });

  it('mounts UnitKit v3 surface with chassis, subgroups, tier and unified visual cells', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const writes = [];
    const bridge = { getParam: () => 0, setParam: (k, v) => writes.push([k, v]) };
    const scope = new UnitBindingScope(bridge);

    const surface = mountUnitKitV3Surface(host, scope, bridge, {
      productId: 'F3TestSynth',
      chassis: { surface: 'metal-brushed', cheeks: 'wood-walnut' },
      uiDefaults: { variant: 'junio', size: 'md' },
      blocks: [
        {
          id: 'b_filter',
          order: 2,
          title: 'Filter',
          subgroups: [{ id: 'sg1', frame: 'recessed', controls: [{ paramId: 'reverbBalance' }] }],
          expanded: [{ paramId: 'totalVolume' }],
        },
        {
          id: 'b_osc',
          order: 1,
          title: 'Osc & Visuals',
          basic: [
            { paramId: 'bendRange', kind: 'knob' },
            { id: 'v_led', label: 'Peak', kind: 'led', defaultValue: 1 },
            { id: 'v_lcd', label: 'LCD', kind: 'lcd', lines: ['L1', 'L2'] },
          ],
        },
      ],
    }, { locale: 'es', cddSpec: d50Spec });

    expect(surface.root.dataset.chassisSurface).toBe('metal-brushed');
    expect(surface.root.dataset.chassisCheeks).toBe('wood-walnut');
    const cards = [...surface.grid.querySelectorAll('.abd-kit-card')];
    expect(cards.map((c) => c.dataset.block)).toEqual(['b_osc', 'b_filter']);
    expect(cards[1].dataset.subgroups).toBe('sg1:recessed');
    expect(surface.root.querySelector('[data-param-id="reverbBalance"]')?.dataset.kitVariant).toBe('junio');
    surface.setChassis({ surface: 'anodized-dark', cheeks: 'rack-ears' });
    expect(surface.root.dataset.chassisSurface).toBe('anodized-dark');
    surface.destroy();
  });

  it('builds canonical 5-menu SynthNavBar and right HUD with lifecycle cleanup', () => {
    const menus = buildCanonicalSynthMenus({
      productName: 'TestSynth',
      tools: { arpeggiator: true, sysexInspector: true, scope: false },
    });
    expect(menus.map((m) => m.name)).toEqual(['File', 'Edit', 'Tools', 'View', 'Help']);
    expect(menus[1].items.find((i) => i.action === 'midiLearn')?.shortcut).toBe('Ctrl+M');
    expect(menus[2].items.some((i) => i.action === 'sysexInspector')).toBe(true);
    expect(menus[2].items.some((i) => i.action === 'openScope')).toBe(false);

    const hud = createCanonicalSynthHud({ polarity: 'dark', locale: 'es', deviceShortName: 'TST', maxVoices: 8 });
    document.body.appendChild(hud.el);
    expect(hud.el.querySelector('[data-el="hw-scan"]')).not.toBeNull();
    expect(hud.el.querySelector('[data-el="audio-enable"]')).not.toBeNull();
    hud.setRouteMode('A+B');
    expect(hud.el.querySelectorAll('.abd-route-btn')[2].getAttribute('aria-pressed')).toBe('true');
    hud.setLocale('en');
    expect(hud.el.querySelector('[data-el="locale-toggle"]')?.textContent).toBe('EN');
    hud.destroy();
  });

  it('passes abd-tools ui:gallery --check', () => {
    const res = checkGalleryAssets();
    expect(res.ok).toBe(true);
    expect(res.themeFamilies).toBe(20);
    const spawnMock = vi.fn(() => ({ status: 0 }));
    expect(runAbdToolsCli(['ui:gallery', '--check'], { log: vi.fn(), error: vi.fn() }, spawnMock)).toBe(0);
    expect(spawnMock).toHaveBeenCalledTimes(1);
  });
});
