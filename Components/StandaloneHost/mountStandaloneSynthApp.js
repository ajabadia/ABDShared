import { createNoticeService } from '../NoticeService/index.js';
import { createStandaloneSynthShell } from '../UnitKit/unitStandaloneShell.js';
import { createDisplayStateBus } from '../LcdDisplay/displayStateBus.js';
import { createThemeManager } from '../Theme/ThemeManager.js';
import { getThemeFamily } from '../Theme/themeCatalog.js';
import { buildCanonicalSynthMenus, createCanonicalSynthHud } from '../SynthNavBar/index.js';
import { mountCanonicalTopLcdBar } from './standaloneTopLcdBar.js';
import { createCanonicalCompareController, createCanonicalPatchHistory, randomizeCanonicalPatch } from './standalonePatchHistory.js';
import { createCanonicalToolsController, mountCanonicalKeyboard } from './standaloneToolsSuite.js';

export async function mountStandaloneSynthApp(rootEl, {
  manifest,
  createBridge,
  createPanel,
  createFxRack,
  openBankModal,
  hardwareContract = null,
  parameters = [],
  i18n,
  keyboardSpecs = {},
  randomizeParams = [],
  maxVoices = 16,
  aboutRepo = '',
  aboutVersion = '0.1.0',
  aboutImageSrc = '',
  extraActions,
  options = {},
} = {}) {
  const bridge = options.bridge || createBridge();
  const t = i18n?.t || ((k) => k);
  let locale = i18n?.initI18n ? i18n.initI18n(options.locale || i18n.getLocale?.()) : (options.locale || 'es');
  const synthName = manifest?.brand?.title || 'ABDSynth';
  const unitId = manifest?.productId || 'abdsynth';
  const defaultFamily = manifest?.theme?.defaultFamily || 'd50';

  if (bridge.isNative) {
    const [{ ensureWorkspaceGate }, { createWorkspaceStorageDriver }] = await Promise.all([
      import('../BankManager/workspaceGateModal.js'),
      import('../../Utils/BanksStorage/index.js'),
    ]);
    const gate = await ensureWorkspaceGate({
      synthName, locale, storageDriver: createWorkspaceStorageDriver({}),
      onProvision: () => bridge.rpc?.('bootstrapWorkspace', {}),
    });
    if (gate?.configured !== true) return null;
  }

  const themeMgr = createThemeManager({
    defaultFamily,
    familyStorageKey: `${unitId}.themeFamily`,
    schemeStorageKey: `${unitId}.polarity`,
  });
  let polarity = options.initialPolarity || themeMgr.getRenderedScheme();
  let activeFamily = themeMgr.getFamily();
  const displayBus = createDisplayStateBus({ idleTitle: bridge.getPresetName?.() || 'Init Patch' });
  const compareCtrl = createCanonicalCompareController(bridge, displayBus);

  let panel = null; let shell = null; let kbd = null; let topLcd = null; let compareBtn = null;
  let patchHistory = null; let rafId = 0; let pendingPeaks = null; let hardwareReady = false;
  const fxRack = createFxRack ? createFxRack(bridge, () => locale) : null;
  const toolsModals = createCanonicalToolsController(bridge, {
    manifest, parameters, t,
    getLocale: () => locale, getPolarity: () => polarity, getFamily: () => activeFamily,
    onLocaleChange: (loc) => setLocaleAll(loc),
    onSchemeChange: (sch) => applyTheme(activeFamily, sch),
    onThemeFamilyChange: (fam) => applyTheme(fam, polarity),
  });

  const buildMenus = () => buildCanonicalSynthMenus({ locale, t, manifest, hardwareConnected: hardwareReady });
  const setNavMenus = () => shell?.navBar?.setMenus?.(buildMenus());
  const hud = createCanonicalSynthHud({
    polarity, locale, t, maxVoices,
    onUndo: () => patchHistory?.undo(), onRedo: () => patchHistory?.redo(),
    onInitAudio: () => { void bridge.initAudio?.(); },
    onOpenAudioMidi: () => { void toolsModals.openSettings(); },
    onRouteMode: (m) => { bridge.setRouteMode?.(m); hud.setRouteMode(m); },
    onScanHardware: () => {
      if (!hardwareContract) return;
      void import('../BankManager/index.js').then(({ openHardwareMidiModal }) => openHardwareMidiModal({
        contracts: [hardwareContract], locale,
        onStatusChange: (st) => { hardwareReady = Boolean(st?.connected); hud.setHardwareStatus({ connected: hardwareReady, portName: st?.deviceName || '' }); setNavMenus(); },
      }));
    },
    onToggleTheme: () => applyTheme(activeFamily, polarity === 'dark' ? 'light' : 'dark'),
    onToggleLocale: () => setLocaleAll(locale === 'es' ? 'en' : 'es'),
  });

  patchHistory = createCanonicalPatchHistory(bridge, {
    onRestored: () => { panel?.syncFromBridge?.(); topLcd?.sync?.(); },
    onStatus: (st) => hud.setHistoryStatus(st),
  });

  function applyTheme(nextFam, nextPol) {
    if (nextFam) themeMgr.setFamily(nextFam);
    if (nextPol === 'light' || nextPol === 'dark') themeMgr.setScheme(nextPol);
    activeFamily = themeMgr.getFamily();
    polarity = themeMgr.getRenderedScheme();
    const id = themeMgr.apply(polarity);
    if (shell) { shell.themeFamily = activeFamily; shell.applyTheme(id); }
    hud.setPolarity(polarity);
    shell?.navBar?.setActiveValues?.({ ...(shell.navBar.options.activeValues || {}), setThemeFamily: activeFamily, switchLocale: locale });
  }

  function setLocaleAll(nextLoc) {
    locale = i18n?.initI18n ? i18n.initI18n(nextLoc) : nextLoc;
    hud.setLocale(locale); panel?.setLocale?.(locale); topLcd?.setLocale?.(locale);
    kbd?.setLocale?.(locale); toolsModals.setLocale(locale); fxRack?.setLocale?.(locale);
    if (compareBtn) compareBtn.textContent = t('navbar.compare');
    if (shell?.navBar) {
      shell.navBar.setLocale(locale);
      setNavMenus();
      shell.navBar.setActiveValues?.({ ...(shell.navBar.options.activeValues || {}), setThemeFamily: activeFamily, switchLocale: locale });
    }
  }

  const handleAction = (action, value) => {
    if (extraActions?.(action, value, { bridge, panel, topLcd, fxRack, toolsModals })) return;
    if (action === 'undo') patchHistory?.undo();
    else if (action === 'redo') patchHistory?.redo();
    else if (action === 'initPatch') bridge.loadFactoryPreset?.(0);
    else if (action === 'panic') bridge.allNotesOff?.();
    else if (action === 'compare') compareCtrl.toggle(compareBtn);
    else if (action === 'randomize') randomizeCanonicalPatch(bridge, displayBus, randomizeParams);
    else if (action === 'tabFx') fxRack?.toggle?.();
    else if (action === 'openFxTopology') fxRack?.openTopology?.();
    else if (action === 'openUnifiedBankManager') openBankModal?.({ bridge, locale });
    else if (action === 'openArpeggiator') toolsModals.openArpeggiator();
    else if (action === 'openPianoRoll') toolsModals.openPianoRoll();
    else if (action === 'openMpcPads') toolsModals.openMpcPads();
    else if (action === 'openMidiEffects') toolsModals.openMidiEffects();
    else if (action === 'openMidiLearn') toolsModals.openMidiLearn();
    else if (action === 'openMidiMonitor') toolsModals.openMidiMonitor();
    else if (action === 'diagnosticProbe') toolsModals.openDiagnosticProbe();
    else if (action === 'audioMidiSettings') void toolsModals.openSettings();
    else if (action === 'scanHardware' || action === 'sendBulkDump' || action === 'fetchBulkDump') hud.el.querySelector('[data-el="hw-scan"]')?.click();
    else if (action === 'togglePolarity') applyTheme(activeFamily, polarity === 'dark' ? 'light' : 'dark');
    else if (action === 'setThemeFamily' && value) applyTheme(value, polarity);
    else if (action === 'switchLocale' && value) setLocaleAll(value);
    else if (action === 'toggleKeyboard') document.querySelector('#piano-keyboard .kbd-collapse-btn')?.click();
  };

  const fm = getThemeFamily(activeFamily) || getThemeFamily(defaultFamily);
  shell = createStandaloneSynthShell(rootEl, {
    unitId, themeFamily: activeFamily, initialTheme: polarity === 'light' ? fm.lightId : fm.darkId, initialPolarity: polarity, viewMode: 'unified',
    navBar: {
      brand: manifest?.brand, brandPosition: 'tabs', locale, menus: buildMenus(), rightSlot: hud.el, enableGlobalShortcuts: true,
      activeValues: { setThemeFamily: activeFamily, switchLocale: locale },
      aboutDialog: {
        appName: t('navbar.aboutTitle'),
        subtitle: t('navbar.aboutSubtitle'),
        version: aboutVersion,
        repo: aboutRepo,
        manifestUrl: options.aboutManifestUrl || `https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/${unitId}.json`,
        imageSrc: aboutImageSrc,
      },
      onAction: handleAction,
    },
    onThemeChange: (id, pol) => { document.body?.setAttribute('data-theme', id); hud.setPolarity(pol); },
  });
  applyTheme(activeFamily, polarity);
  shell.bodyEl.classList.add(`${unitId}-body`, 'abd-theme-bg');
  topLcd = mountCanonicalTopLcdBar(shell.topStripEl, bridge, { badge: synthName.replace(/^ABD/, ''), displayBus, t, onAction: handleAction });
  const notices = createNoticeService({ host: shell.topStripEl, t });
  panel = createPanel(shell.bodyEl, bridge, { engineTypeId: manifest?.engine?.typeId, locale, showHeaderBar: false, showTabBar: false });
  compareBtn = document.createElement('button');
  compareBtn.type = 'button'; compareBtn.className = 'abd-engine-btn';
  compareBtn.setAttribute('aria-pressed', 'false'); compareBtn.textContent = t('navbar.compare');
  compareBtn.addEventListener('click', () => compareCtrl.toggle(compareBtn));
  topLcd?.mountTelemetry({ compareBtn });

  if (fxRack) {
    const fxHost = document.createElement('div');
    fxHost.id = `${unitId}-fx-rack-host`;
    shell.keyboardEl?.parentElement?.insertBefore(fxHost, shell.keyboardEl);
    fxRack.mount(fxHost);
  }
  kbd = mountCanonicalKeyboard(shell.keyboardEl, bridge, { unitId, locale, ...keyboardSpecs, onNoteInput: (n, down, v) => toolsModals.handleKeyboardNote(n, down, v) });

  const unsubs = [
    bridge.onStateChange?.(() => { topLcd?.sync(); fxRack?.sync?.(); }),
    bridge.onAudioStatus?.((st, d) => hud.setAudioStatus(st, d)),
    bridge.onMidiActivity?.((m) => hud.midiLed?.pulse(m)),
    bridge.onTelemetry?.((tel) => {
      hud.voicesPill.setValue(`${tel.activeVoices ?? 0}/${maxVoices}`);
      pendingPeaks = [tel.peakL ?? 0, tel.peakR ?? 0];
      if (!rafId && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(() => { rafId = 0; if (pendingPeaks) hud.vuMeter.setLevels(pendingPeaks[0], pendingPeaks[1]); });
    }),
  ];
  shell.registerCleanup(() => {
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    unsubs.forEach((u) => u?.()); fxRack?.destroy?.(); toolsModals.destroy(); patchHistory.destroy();
    notices?.destroy?.(); topLcd?.destroy?.(); panel?.destroy?.(); kbd?.destroy?.(); hud.destroy(); themeMgr.destroy(); displayBus.destroy();
    if (!options.bridge) bridge.destroy?.();
  });
  toolsModals.startMidiLearn?.();
  document.body?.classList.add('is-ready');
  return { shell, panel, bridge, kbd, topLcd, toolsModals, destroy: () => shell.destroy() };
}
