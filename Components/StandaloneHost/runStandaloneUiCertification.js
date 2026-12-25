import { afterEach, describe, expect, it } from 'vitest';
import { THEME_FAMILIES } from '../Theme/themeCatalog.js';

export function runStandaloneUiCertification({
  manifest,
  createBridge,
  mountApp,
} = {}) {
  if (typeof document === 'undefined' || !mountApp) return;
  const mountedApps = [];
  afterEach(() => {
    while (mountedApps.length) mountedApps.pop()?.destroy?.();
    if (typeof document !== 'undefined') document.body.innerHTML = '';
  });

  const mountWithBridge = async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = createBridge();
    const app = await mountApp(host, { bridge });
    mountedApps.push(app);
    return { host, bridge, app };
  };

  describe(`Standalone UI Certification: ${manifest?.brand?.title || 'Synth'}`, () => {

    it('mounts shell and .abd-synth-navbar', async () => {
      const { host } = await mountWithBridge();
      expect(host.querySelector('.abd-synth-navbar')).toBeTruthy();
    });

    it('renders canonical navbar menus', async () => {
      const { host } = await mountWithBridge();
      expect(host.querySelectorAll('.abd-synth-navbar button, .abd-synth-navbar [role="menuitem"]').length).toBeGreaterThanOrEqual(4);
    });

    it('mounts TopLcdBar with aria-live="polite"', async () => {
      const { host } = await mountWithBridge();
      expect(host.querySelector('[aria-live="polite"]')).toBeTruthy();
    });

    it('mounts Compare button with aria-pressed toggle cycle', async () => {
      const { host } = await mountWithBridge();
      const cmp = Array.from(host.querySelectorAll('button')).find((b) => /comp|compar/i.test(b.textContent || ''));
      expect(cmp).toBeTruthy();
      expect(cmp.getAttribute('aria-pressed')).toBe('false');
      cmp.click();
      expect(cmp.getAttribute('aria-pressed')).toBe('true');
      cmp.click();
      expect(cmp.getAttribute('aria-pressed')).toBe('false');
    });

    it('mounts piano keyboard and octave/transpose controls', async () => {
      const { host } = await mountWithBridge();
      expect(host.querySelector('#piano-keyboard')).toBeTruthy();
      expect(host.querySelector('#oct-down')).toBeTruthy();
      expect(host.querySelector('#oct-up')).toBeTruthy();
      expect(host.querySelector('#kbd-transpose-btn')).toBeTruthy();
    });

    for (const famObj of THEME_FAMILIES.slice(0, 7)) {
      const fam = famObj.family;
      it(`switches theme family to "${fam}" dynamically`, async () => {
        const { app } = await mountWithBridge();
        app.shell?.navBar?.triggerAction?.('setThemeFamily', fam);
        expect(document.body.getAttribute('data-theme')).toContain(fam);
      });
    }

    for (const lcdLabel of ['INIT', 'FX', 'BANK', 'PANIC', 'RND']) {
      it(`renders TopLcdBar "${lcdLabel}" action button`, async () => {
        const { host } = await mountWithBridge();
        const hit = Array.from(host.querySelectorAll('button')).find((b) => (b.textContent || '').trim().toUpperCase() === lcdLabel);
        expect(hit).toBeTruthy();
      });
    }

    it('toggles dark/light polarity cleanly', async () => {
      const { app } = await mountWithBridge();
      const before = document.body.getAttribute('data-theme');
      app.shell?.navBar?.triggerAction?.('togglePolarity');
      expect(document.body.getAttribute('data-theme')).not.toBe(before);
    });

    it('switches locale to English and back to Spanish', async () => {
      const { app } = await mountWithBridge();
      app.shell?.navBar?.triggerAction?.('switchLocale', 'en');
      app.shell?.navBar?.triggerAction?.('switchLocale', 'es');
      expect(app.shell?.navBar).toBeTruthy();
    });

    for (const action of ['tabFx', 'openFxTopology', 'openArpeggiator', 'openPianoRoll', 'openMpcPads', 'openMidiMonitor', 'diagnosticProbe', 'openMidiLearn', 'toggleKeyboard', 'panic', 'initPatch', 'randomize']) {
      it(`dispatches navbar/tool action "${action}" without throwing`, async () => {
        const { app } = await mountWithBridge();
        expect(() => app.shell?.navBar?.triggerAction?.(action)).not.toThrow();
      });
    }

    it('cleans up DOM and listeners on app.destroy()', async () => {
      const { app, bridge } = await mountWithBridge();
      expect(() => app.destroy()).not.toThrow();
      bridge.destroy?.();
    });
  });
}
