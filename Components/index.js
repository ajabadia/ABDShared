/**
 * ABDSharedAssets — control family barrel.
 *
 * Every control shares the same contract (constructor(container, options),
 * setValue/getValue/destroy, onChange/onDragStart/onDragEnd) and is themed only
 * through CSS custom properties from styles/tokens.css. HOW a control looks is a
 * swappable SKIN (components/skins) so each synth picks its own: 'vector',
 * 'ms2000', 'junio'... or its own via registerSkin().
 *
 * Usage:
 *   import { Knob, Slider, Select, Toggle } from '@abdsynths/shared/components';
 *   new Knob(el, { skin: 'ms2000', value: 0.5, onChange });
 */

export { Knob } from './knob.js';
export { Select } from './select.js';
export { Segmented } from './segmented.js';
export { Slider } from './slider.js';
export { FilmstripFader } from './filmstripFader.js';
export { Toggle } from './toggle.js';
export { Switch } from './switch.js';
export { Wheel } from './wheel.js';
export { LedLadder } from './ledLadder.js';
export { RotaryLedKnob } from './rotaryLedKnob.js';
export { XYPad } from './xypad.js';
export { TrajectoryStick2D } from './trajectoryStick2D.js';
export { StepButtonStrip } from './Controls/stepButtonStrip.js';
export { CompactTransportBar } from './Controls/compactTransportBar.js';
export { CompactStereoVu } from './Controls/compactStereoVu.js';
export { AnalogStereoVuMeter } from './Controls/analogStereoVuMeter.js';
export { MpcPadMatrix } from './Controls/MpcPadMatrix.js';
export { PerformanceDeck } from './PerformanceDeck/performanceDeck.js';

// Gesto de automatización de un control arrastrable, con el puente del host
// inyectado: el mismo cableado para todos los sintetizadores.
export { createGestureTracker, gestureFor, gestureForGroup, createParamGestures } from './paramGesture.js';
export { createNoticeLog, createNoticeService } from './NoticeService/index.js';
export { createGlobalSettingsModal } from './AudioMidiSettings/GlobalSettingsModal.js';
export { ThemeManager, createThemeManager } from './Theme/ThemeManager.js';
export { SavePresetModal, createSavePresetModal } from './bank/savePresetModal.js';
export { filterWavetableCatalog, createWavetableBrowserModal } from './WavetableBrowser/index.js';
export { computeDeltaDb, createCalibrationSession } from './CalibrationLab/index.js';
export { ThemeSwitcher } from './themeSwitcher.js';
export { THEME_FAMILIES, getThemeFamily, listThemeIds } from './Theme/themeCatalog.js';
export { computeFit, mountFitStage } from './fitStage.js';
export { registerSkin, getSkin, applySkin, skinNames } from './skins/index.js';
export { WAVEFORM_GLYPHS, WAVEFORM_NAMES, waveformName } from './waveforms.js';
// El EnvelopePad (control editable), la VISTA de fabrica y la geometria
// pura: el consumidor pinta curvas sin montar DOM. El gesto vive aparte
// (envelopeGestures) y solo lo consume el pad: no es API del barrel.
export {
  DEFAULT_ENVELOPE,
  ENVELOPE_SEGMENTS,
  ENVELOPE_VIEWBOX,
  NEEDLE_FLOOR,
  createEnvelopeCurve,
  envelopeAreaPath,
  envelopeLinePath,
  envelopeNeedlePath,
  envelopePoints,
} from './envelopeCurve.js';
export { EnvelopePad } from './envelopePad.js';
export { MultiStageShaperPad } from './multiStageShaperPad.js';
export { NumberBox } from './numberbox.js';
export { createDrawer } from './drawer.js';
// La matriz de modulacion NO es un control: no tiene parametro propio ni
// escribe valores. Es una VISTA de las rutas, y por eso vive aqui y no en
// la familia de controles (ver la cabecera de modMatrix.js).
export { ModMatrix } from './modMatrix.js';
// La matriz de pasos tampoco es un control con parametro propio: es una VISTA
// de la secuencia (que pasos, con que nota, con que probabilidad), y el host
// decide que significa cada destino. El CSS vive en
// styles/components/step-matrix.css.
export { StepMatrix, midiNoteToName } from './Controls/stepMatrix.js';
export { createOverlayFocus, focusableWithin } from './overlayFocus.js';
export { createLcdMachine, formatValue } from './lcdMachine.js';
export { createLcdScreen } from './lcdScreen.js';
export { createLcdPanel } from './lcdPanel.js';
export { createDisplayStateBus, formatDisplayLines } from './LcdDisplay/displayStateBus.js';
export { mountUniversalLcd } from './LcdDisplay/universalLcd.js';
export { buildS950Catalogue, formatS950Name, isS950Bipolar, S950_ENCODINGS, S950_GROUPS } from './s950PatchFields.js';
export { buildS950Calibration, s950AxisFor, s950Coverage, S950_UNITS } from './s950Calibration.js';
export { WAVE_ICONS, FILTER_ICONS, CONTROL_ICONS, FLAG_ICONS } from './icons.js';
export { SevenSegmentDisplay } from './sevenSegmentDisplay.js';
export { SilverFilmstripKnob } from './silverFilmstripKnob.js';
export { EffectLEDButton } from './effectLEDButton.js';
export { PeakLED } from './peakLED.js';
export { TapeEchoVisual } from './tapeEchoVisual.js';
// Contrato compartido de AVISOS DE TRANSICION: un cambio real avisa una vez;
// una intencion sin cambio, no (lo hablan Toggle, Segmented y XYPad).
export { sameControlValue, transitioned, announceTransition } from './transitionNotices.js';
export { announceMovement, announceSettled, createContinuousNotices } from './continuousNotices.js';
// Contrato compartido de TEXTOS DE LCD: el aviso se compone una vez y todos los
// consumidores (menu, panel, drawer, bridge) pintan el mismo builder.
export { buildWriteCompletedNotice } from './lcdNotices.js';

// Inspector de tramas SysEx en vivo (reactivo, diff A/B, exportador .syx)
export {
  LiveSysExInspector,
  createLiveSysExInspector,
  toHexByte,
  decodeSysExHeader,
  validateSysExByte,
  SYSEX_MAX_DATA_BYTE,
} from './liveSysExInspector.js';

// Diálogo "About..." universal y reactivo con AutoUpdater C++ / GitHub Releases
export {
  AboutDialog,
  createAboutDialog,
} from './AboutDialog/index.js';

// Barra de navegación superior universal con menús declarativos y atajos
export {
  SynthNavBar,
  createSynthNavBar,
  DEFAULT_NAVBAR_MENUS,
  isItemChecked,
  renderMenuItemHtml,
  attachNavRightOverflow,
  SysExIcon,
  NAV_UNDO_SVG,
  NAV_REDO_SVG,
  buildStandardViewMenu,
  buildStandardHelpMenu,
  buildStandardHardwareSubmenu,
  buildCanonicalSynthMenus,
  createCanonicalSynthHud,
} from './synthNavBar.js';
export { HistoryManager, createHistoryManager } from '../Utils/HistoryManager.js';

// Medición de señal VU y analizador espectral logarítmico (ABDAudioLab / ABDScope)
export { StereoVuMeter } from './stereoVuMeter.js';
export { VuMeter } from './vuMeter.js';
export { SpectrumPlotter } from './spectrumPlotter.js';
// Visor de onda pequeno (unas pocas decenas de pixeles): pinta las muestras
// que le da el host o, si no hay, una onda cuadrada sintetica de idle. El
// scope completo es '@abdsynths/shared/scope'; el analisis espectral, arriba.
export { MiniWaveScope } from './Scope/miniWaveScope.js';
export { StudioTopology } from './studioTopology.js';
export {
  PatchCableManager,
  JackRegistry,
  createPortJack,
  createPortSocket,
  createUnitRackShell,
} from './PatchCables/index.js';

// Navegador de bancos NeuronDB (carcasa presentacional + tarjetas +
// categorías): sirve selecciones, el host decide qué significa cargar.
export {
  createBankShell,
  bankCardHtml,
  bindBankCards,
  classifyBankCategory,
} from './bank/index.js';

// Sistema universal de MIDI Learn & CC/NRPN Mapping Matrix (N:M)
export {
  createMidiLearnStore,
  evaluateMidiMapping,
  formatMidiSourceBadge,
  formatMidiMappingSummary,
  MIDI_SOURCE_TYPES,
  MIDI_CURVE_TYPES,
  MMC_COMMAND_NAMES,
  parseMmcCommand,
  isDiscreteTriggerSourceType,
  attachMidiLearnUI,
  createMidiLearnDrawerContent,
  parseMidiLearnCatalogJson,
  matchProfileByDeviceId,
  matchProfileByPortName,
  matchProfileByIdentityReply,
  createMidiLearnAutoDetector,
  mergeMidiLearnMappings,
  createMidiLearnPersistence,
} from './midiLearn.js';

// Motor universal reactivo de Internacionalización (i18n)
export { SHARED_EN, SHARED_ES, SHARED_LOCALES, DEFAULT_STORAGE_KEY, deepMergeLocales, collectLocaleKeys, createSynthI18n } from './i18n.js';

// Universal Modals: Multi-Bus Effects Rack & Master Global LFOs
export { MultiBusFxRackModal, FxPickerModal, openFxPicker, buildFxCoverPopupData, MultiBusFxRackLcd, FxTopologyDiagram, renderTopologySvg, TOPOLOGY_NAMES, REVERB_MACROS, CHORUS_MACROS, DELAY_MODES, AUX_MODES, findAlgorithmById, findAlgorithmByFxId, getAllAlgorithms, FX_ALGORITHMS, FX_CATEGORIES } from './multiBusFxRackModal.js';
export { FxRackChassisPanel } from './MultiBusFxRack/FxRackChassisPanel.js';
export { GlobalLfoModal, GLOBAL_LFO_WAVES, LFO_SYNC_DIVISIONS, GLOBAL_LFO1_TARGETS, GLOBAL_LFO2_TARGETS } from './globalLfoModal.js';
export { PianoRollModal } from './PianoRoll/pianoRollModal.js';
export { MpcPadModal } from './Pads/MpcPadModal.js';
export { GrooveArpeggiatorModal } from './Arpeggiator/GrooveArpeggiatorModal.js';
export { createStandaloneArpRunner } from './Arpeggiator/StandaloneArpRunner.js';
export { ARP_MOTIFS, ARP_RATES, ARP_SYNC_RATES_16, ARP_CLOCK_DIVIDERS, ARP_VEL_GATE_MODES, ARP_PATTERNS, ARP_VIRUS_PATTERNS, ARP_LATCH_MODES, DEFAULT_ARP_STATE, createDefaultArpSteps } from './Arpeggiator/grooveArpeggiatorContract.js';
export * from './ControlSequencer/index.js';
export * from './ChordMemory/index.js';
export * from './MicroTuning/index.js';
export { GrooveShuffleModal } from './GrooveShuffle/grooveShuffleModal.js';
export { GROOVE_ALGORITHMS, GROOVE_RESOLUTIONS, GROOVE_MODES, calculateGrooveTick } from './GrooveShuffle/grooveShuffleContract.js';
export {
  renderCoverArtHtml,
  showCoverHoverPopover,
  hideCoverHoverPopover,
  openCoverModal,
  closeCoverModal,
  closeAllCoverPopups,
  attachCoverPopup,
} from './CoverPopup/coverPopup.js';
export * from './SynthEngines/index.js';
export * from './UnitKit/index.js';
export * from './FxFaceplates/index.js';
export * from './MidiFaceplates/index.js';
export * from './MidiMonitor/index.js';
export * from './WebFrame/index.js';
export * from './BankManager/index.js';
export { renderModulationArcSvg, createModulationRingsController } from './Controls/ModulationRings.js';
export { attachHoldRepeat } from './Controls/HoldRepeat.js';
export { createMidiActivityLed } from './Controls/MidiActivityLed.js';
export { normalizeMsegNodes, evaluateMseg, sampleMsegPolyline, validateMsegLoop } from './Controls/msegCurve.js';
export { createMsegEditor } from './Controls/msegEditor.js';
export { createRackZoomController } from './PatchCables/rackZoom.js';
export { computeMinimapLayout, createRackMinimap } from './PatchCables/rackMinimap.js';
export {
  rectIntersectsRect,
  segmentIntersectsRect,
  polylineIntersectsRect,
  createRackSelectionController,
} from './PatchCables/rackSelection.js';
export { formatSignalProbeReadout, createSignalProbeTooltip } from './UnitKit/signalProbeTooltip.js';
export { openRecordWavModal } from './RecordWavModal.js';
export { parseMidiFileToTracks, encodeNotesToMidiBytes, openMidiTrackPicker } from './PianoRoll/pianoRollMidiImport.js';

