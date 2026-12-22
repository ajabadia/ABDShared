import { afterEach, describe, expect, it, vi } from 'vitest';
import { AboutDialog, createAboutDialog } from './AboutDialog.js';
import * as ComponentsBarrel from '../index.js';
import { SynthNavBar } from '../SynthNavBar/SynthNavBar.js';

const UP_TO_DATE = /latest version|última versión/i;

describe('AboutDialog Component (ABDShared)', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-color-mode');
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('instancia el modal WebFrame v2 sin botón CLOSE redundante y oculta actualizaciones si no hay repo ni backend', () => {
    const dialog = createAboutDialog({
      appName: 'ABD SuperSynth',
      subtitle: 'Phase Synth',
      description: 'Unified engine.',
      version: '1.2.3',
      buildNumber: 42,
      author: 'ABDSynths',
      copyright: '© 2026 ABDSynths',
    });

    const el = document.getElementById('abd-about-dialog');
    expect(el).not.toBeNull();
    expect(el.tagName).toBe('DIALOG');
    expect(el.getAttribute('closedby')).toBe('any');
    expect(dialog.shell.isOpen()).toBe(false);
    expect(el.querySelector('.abd-modal-close-btn')).not.toBeNull();
    expect(el.querySelector('.abd-btn-about-close')).toBeNull();
    expect(el.querySelector('.abd-about-title').textContent).toBe('ABD SuperSynth');
    expect(el.querySelector('.abd-modal-badge').textContent).toBe('ABOUT');
    expect(el.querySelector('.abd-about-version').textContent).toBe('v1.2.3');
    expect(el.querySelector('.abd-about-meta').textContent).toBe('ABDSynths • © 2026 ABDSynths');
    expect(el.querySelector('.abd-about-update-section')).not.toBeNull();
    expect(el.querySelector('.abd-btn-check-updates')).toBeNull();

    dialog.destroy();
    expect(document.getElementById('abd-about-dialog')).toBeNull();
  });

  it('respeta el subtitle y description del hospedador en español cuando no pasa subtitleEs ni descriptionEs', () => {
    const dialog = createAboutDialog({
      appName: 'ABDSynthDemo',
      subtitle: 'Sintetizador Modular Eurorack Virtual',
      description: 'Sistema modular de síntesis por parches.',
      version: '0.1.0-alpha',
      locale: 'es',
    });

    expect(dialog.rootEl.querySelector('.abd-about-sub').textContent).toBe('Sintetizador Modular Eurorack Virtual');
    expect(dialog.rootEl.querySelector('.abd-about-desc').textContent).toBe('Sistema modular de síntesis por parches.');
    dialog.destroy();
  });

  it('abre, cierra y restaura el foco al trigger original', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    const onClose = vi.fn();
    const dialog = new AboutDialog({ appName: 'TestSynth', onClose });

    dialog.open(trigger);
    expect(dialog.shell.isOpen()).toBe(true);

    dialog.close();
    expect(dialog.shell.isOpen()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);

    dialog.destroy();
  });

  it('soporta modo split escapando imageSrc y conservando el texto de build al actualizar versión', () => {
    const dialog = new AboutDialog({
      appName: 'ABDAudioLab',
      version: '2.1.0',
      buildNumber: '624',
      buildDate: 'Oct 14 2026',
      imageSrc: 'splash"art.jpg',
      repo: 'ajabadia/ABDAudioLab',
      locale: 'es',
    });

    expect(dialog.rootEl.classList.contains('abd-about-dialog--split')).toBe(true);
    expect(dialog.rootEl.querySelector('.abd-about-img').getAttribute('src')).toBe('splash"art.jpg');
    expect(dialog.rootEl.querySelector('.abd-btn-check-updates').textContent).toBe('BUSCAR ACTUALIZACIONES');

    dialog.renderUpdateResult({
      currentVersion: '2.1.1',
      latestVersion: '2.2.0',
      isUpdateAvailable: true,
      downloadUrl: 'https://example.com/dl',
    });

    expect(dialog.rootEl.querySelector('.abd-about-version').textContent).toBe('v2.1.1');
    expect(dialog.rootEl.querySelector('.abd-about-build-inline').textContent).toContain('Compilación #624 (Oct 14 2026)');
    expect(dialog.statusEl.textContent).toContain('Nueva versión disponible: 2.2.0');
    expect(dialog.downloadBtn.hidden).toBe(false);
    expect(dialog.downloadBtn.style.display).toBe('');

    dialog.destroy();
  });

  it('cambia de idioma con setLocale y abd:locale-change manteniendo el estado del updater', () => {
    const dialog = new AboutDialog({
      appName: 'TestSynth',
      subtitle: 'EN Sub',
      subtitleEs: 'ES Sub',
      version: '1.0.0',
      repo: 'ajabadia/TestSynth',
      locale: 'en',
    });

    dialog.renderUpdateResult({ currentVersion: '1.0.0', latestVersion: '1.0.0', isUpdateAvailable: false });
    expect(dialog.statusEl.textContent).toMatch(/latest version/i);

    window.dispatchEvent(new CustomEvent('abd:locale-change', { detail: { locale: 'es' } }));
    expect(dialog.rootEl.querySelector('.abd-modal-badge').textContent).toBe('ACERCA DE');
    expect(dialog.rootEl.querySelector('.abd-about-sub').textContent).toBe('ES Sub');
    expect(dialog.rootEl.querySelector('.abd-btn-check-updates').textContent).toBe('BUSCAR ACTUALIZACIONES');
    expect(dialog.statusEl.textContent).toMatch(/última versión/i);

    dialog.setLocale('en');
    expect(dialog.rootEl.querySelector('.abd-modal-badge').textContent).toBe('ABOUT');
    expect(dialog.rootEl.querySelector('.abd-about-sub').textContent).toBe('EN Sub');
    dialog.destroy();
  });

  it('acepta tema y modo del hospedador y permite volver a herencia en vivo', () => {
    const subs = new Set();
    const fakeThemeMgr = { onChange: (cb) => { subs.add(cb); return () => subs.delete(cb); } };

    const dialog = new AboutDialog({
      appName: 'TestSynth',
      theme: 'ms2000',
      mode: 'light',
      themeManager: fakeThemeMgr,
    });

    expect(dialog.rootEl.getAttribute('data-theme')).toBe('ms2000-light');
    expect(dialog.rootEl.getAttribute('data-color-mode')).toBe('light');

    dialog.setMode('dark');
    expect(dialog.rootEl.getAttribute('data-theme')).toBe('ms2000-dark');
    expect(dialog.rootEl.getAttribute('data-color-mode')).toBe('dark');

    dialog.setTheme('juno', 'light');
    expect(dialog.rootEl.getAttribute('data-theme')).toBe('juno-light');

    for (const cb of subs) cb('cz101', 'dark');
    expect(dialog.rootEl.getAttribute('data-theme')).toBe('cz101-dark');

    dialog.setAppearance({ theme: null, mode: null });
    expect(dialog.rootEl.hasAttribute('data-theme')).toBe(false);
    expect(dialog.rootEl.hasAttribute('data-color-mode')).toBe(false);

    dialog.destroy();
    expect(subs.size).toBe(0);
  });

  it('muestra error con reintento sin botón descargar cuando no hay red', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(() => Promise.reject(new Error('offline')));
    const dialog = new AboutDialog({ appName: 'TestSynth', version: '1.0.0', repo: 'ajabadia/TestSynth' });

    dialog.checkForUpdates();
    expect(dialog.checkBtn.disabled).toBe(true);
    await vi.waitFor(() => expect(dialog.statusEl.className).toContain('error'));

    expect(dialog.checkBtn.disabled).toBe(false);
    expect(dialog.statusEl.textContent).not.toMatch(UP_TO_DATE);
    expect(dialog.downloadBtn.hidden).toBe(true);
    expect(dialog.downloadBtn.style.display).toBe('none');
    expect(dialog.retryBtn.hidden).toBe(false);
    expect(dialog.actionEl.hidden).toBe(false);

    globalThis.fetch = originalFetch;
    dialog.destroy();
  });

  it('trata timeout y 403 como errores sin descargar, y 404 como aviso informativo sin botones de acción', async () => {
    vi.useFakeTimers();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn((_url, opts) => new Promise((_resolve, reject) => {
      opts.signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    }));
    const dialog = new AboutDialog({ appName: 'TestSynth', version: '1.0.0', repo: 'ajabadia/TestSynth' });

    dialog.checkForUpdates();
    await vi.advanceTimersByTimeAsync(10000);
    await Promise.resolve();
    await Promise.resolve();

    expect(dialog.statusEl.className).toContain('error');
    expect(dialog.statusEl.textContent).toContain('timed out');
    expect(dialog.downloadBtn.hidden).toBe(true);
    expect(dialog.downloadBtn.style.display).toBe('none');

    vi.useRealTimers();
    globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, status: 403 }));
    dialog.checkForUpdates();
    await vi.waitFor(() => expect(dialog.statusEl.textContent).toContain('rate limit'));
    expect(dialog.downloadBtn.hidden).toBe(true);

    globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, status: 404 }));
    dialog.checkForUpdates();
    await vi.waitFor(() => expect(dialog.statusEl.textContent).toContain('No published releases'));
    expect(dialog.statusEl.className).toContain('info');
    expect(dialog.statusEl.className).not.toContain('error');
    expect(dialog.actionEl.hidden).toBe(true);
    expect(dialog.downloadBtn.hidden).toBe(true);
    expect(dialog.downloadBtn.style.display).toBe('none');
    expect(dialog.retryBtn.hidden).toBe(true);

    globalThis.fetch = originalFetch;
    dialog.destroy();
  });

  it('no declara al día si __ABD_BRIDGE__ devuelve {} en getUpdateStatus y hace fallback a fetch en checkForUpdates', async () => {
    const originalBridge = window.__ABD_BRIDGE__;
    const originalFetch = globalThis.fetch;
    window.__ABD_BRIDGE__ = {
      on: vi.fn(() => () => {}),
      callEngine: vi.fn(() => Promise.resolve('{}')),
    };
    globalThis.fetch = vi.fn(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ tag_name: 'v2.0.0', html_url: 'https://example.com/v2' }),
    }));

    const dialog = new AboutDialog({ appName: 'TestSynth', version: '1.0.0', repo: 'ajabadia/TestSynth' });
    dialog.open();
    await Promise.resolve();
    expect(dialog.statusEl.textContent).toBe('');

    dialog.checkForUpdates();
    await vi.waitFor(() => expect(dialog.statusEl.textContent).toContain('2.0.0'));

    window.__ABD_BRIDGE__ = originalBridge;
    globalThis.fetch = originalFetch;
    dialog.destroy();
  });

  it('limpia listeners de window y backend en destroy() y mantiene compatibilidad instanceof con SynthNavBar', () => {
    const removeBackend = vi.fn();
    const backend = {
      addEventListener: vi.fn(() => removeBackend),
      removeEventListener: vi.fn(),
    };
    const dlg = ComponentsBarrel.createAboutDialog({
      appName: 'BarrelSynth',
      repo: 'ajabadia/BarrelSynth',
      getJuceBackend: () => backend,
    });
    const host = document.createElement('div');
    document.body.appendChild(host);

    const nav = new SynthNavBar({
      container: host,
      aboutDialog: dlg,
      locale: 'es',
    });
    expect(nav.aboutDialog).toBe(dlg);
    expect(dlg instanceof AboutDialog).toBe(true);

    nav.setLocale('es');
    expect(dlg.rootEl.querySelector('.abd-btn-check-updates').textContent).toBe('BUSCAR ACTUALIZACIONES');

    nav.destroy();
    expect(removeBackend).toHaveBeenCalledTimes(1);
  });

  it('soporta manifestUrl estático sin repo y filtra prereleases salvo allowPrerelease', async () => {
    const originalFetch = globalThis.fetch;
    const manifestUrl = 'https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json';
    globalThis.fetch = vi.fn(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        version: '0.1.0',
        prerelease: false,
        releaseNotes: 'First stable release',
        releaseUrl: 'https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.1.0',
        assets: { windows: '', macos: '', linux: '' },
      }),
    }));

    const dialog = new AboutDialog({
      appName: 'ABDSynthDemo',
      version: '0.1.0-alpha',
      manifestUrl,
      locale: 'en',
      getJuceBackend: () => null,
    });

    const checkBtn = dialog.rootEl.querySelector('.abd-btn-check-updates');
    expect(checkBtn).not.toBeNull();
    dialog.checkForUpdates();
    await vi.waitFor(() => expect(dialog.statusEl.textContent).toContain('0.1.0'));
    expect(globalThis.fetch).toHaveBeenCalledWith(manifestUrl, expect.objectContaining({
      headers: { Accept: 'application/json' },
    }));
    expect(dialog.downloadBtn.hidden).toBe(false);
    expect(dialog.downloadBtn.href).toBe('https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.1.0');
    dialog.destroy();

    // Prerelease ignorado por defecto y aceptado con allowPrerelease: true
    globalThis.fetch = vi.fn(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        version: '0.2.0-beta.1',
        prerelease: true,
        releaseUrl: 'https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.2.0-beta.1',
        assets: { windows: '', macos: '', linux: '' },
      }),
    }));

    const dStableOnly = new AboutDialog({
      appName: 'ABDSynthDemo',
      version: '0.1.0',
      manifestUrl,
      locale: 'en',
      getJuceBackend: () => null,
    });
    dStableOnly.checkForUpdates();
    await vi.waitFor(() => expect(dStableOnly.statusEl.textContent).toContain('latest version'));
    expect(dStableOnly.downloadBtn.hidden).toBe(true);
    dStableOnly.destroy();

    const dBeta = new AboutDialog({
      appName: 'ABDSynthDemo',
      version: '0.1.0',
      manifestUrl,
      allowPrerelease: true,
      locale: 'en',
      getJuceBackend: () => null,
    });
    dBeta.checkForUpdates();
    await vi.waitFor(() => expect(dBeta.statusEl.textContent).toContain('0.2.0-beta.1'));
    expect(dBeta.downloadBtn.hidden).toBe(false);
    dBeta.destroy();

    globalThis.fetch = originalFetch;
  });
});
