/**
 * ABDShared — Components/SynthNavBar/canonicalSynthMenus.js
 * Universal 5-menu canonical builder (File, Edit, Tools, View, Help) driven by manifest capabilities.
 * Strictly < 200 lines. Zero emojis.
 */

import { buildStandardHardwareSubmenu, buildStandardHelpMenu, buildStandardViewMenu } from './standardNavHelpers.js';

const CANONICAL_TOOL_ENTRIES = Object.freeze([
  { flag: 'arpeggiator', label: 'Arpeggiator (Groove)...', labelEs: 'Arpegiador (Groove)...', action: 'openArpeggiator', shortcut: 'Ctrl+Shift+A' },
  { flag: 'chordMemory', label: 'Chord Memory...', labelEs: 'Memoria de Acordes...', action: 'openChordMemory', shortcut: 'Ctrl+Shift+C' },
  { flag: 'controlSequencer', label: 'Control Sequencer...', labelEs: 'Secuenciador de Control...', action: 'openControlSequencer' },
  { flag: 'pianoRoll', label: 'Piano Roll (Sequencer)...', labelEs: 'Piano Roll (Secuenciador)...', action: 'openPianoRoll', shortcut: 'Ctrl+P' },
  { flag: 'mpcPads', label: '16 Pads (MPC 4x4)...', labelEs: 'Matriz 16 Pads (MPC 4x4)...', action: 'openMpcPads', shortcut: 'Ctrl+Shift+P' },
  { flag: 'midiEffects', label: 'MIDI Effects (6 Modules)...', labelEs: 'Efectos MIDI (6 Módulos)...', action: 'openMidiEffects', shortcut: 'Ctrl+Shift+M' },
  { flag: 'microTuning', label: 'Micro-Tuning...', labelEs: 'Micro-Afinación...', action: 'openMicroTuning' },
  { flag: 'fxTopology', label: 'FX Topology & Routing...', labelEs: 'Topología y Enrutado FX...', action: 'openFxTopology' },
  { flag: 'globalLfo', label: 'Global LFO...', labelEs: 'LFO Global...', action: 'openGlobalLfo' },
]);

const CANONICAL_DIAG_ENTRIES = Object.freeze([
  { flag: 'diagnosticProbe', label: 'Diagnostic Probe (440 Hz)', labelEs: 'Sonda de Diagnóstico (440 Hz)', action: 'diagnosticProbe' },
  { flag: 'scope', label: 'Oscilloscope (Scope)...', labelEs: 'Osciloscopio (Scope)...', action: 'openScope' },
  { flag: 'sysexInspector', label: 'Live SysEx Inspector...', labelEs: 'Inspector SysEx en Vivo...', action: 'sysexInspector', shortcut: 'Ctrl+I' },
  { flag: 'midiMonitor', label: 'MIDI Monitor...', labelEs: 'Monitor MIDI...', action: 'openMidiMonitor', shortcut: 'Ctrl+Shift+L' },
  { flag: 'perfDeck', label: 'Performance Deck...', labelEs: 'Panel Performance...', action: 'perfDeck' },
  { flag: 'recordWav', label: 'Record WAV...', labelEs: 'Grabar WAV...', action: 'openRecordWav' },
]);

function filterEnabled(entries, flags = {}, defaults = {}, locale = '') {
  return entries
    .filter((entry) => {
      if (flags[entry.flag] === false) return false;
      if (flags[entry.flag] === true) return true;
      return Boolean(defaults[entry.flag]);
    })
    .map(({ flag: _f, ...item }) => ({
      ...item,
      label: locale === 'es' ? (item.labelEs || item.label) : item.label,
    }));
}

export function buildCanonicalSynthMenus({
  productName = 'ABD Synth',
  deviceLabel = productName,
  aboutLabel = `About ${productName}...`,
  aboutLabelEs = `Acerca de ${productName}...`,
  bulkEnabled = false,
  deviceModes = [],
  tools = {},
  file = {},
  view = {},
  hardware = true,
  locale = '',
  customFileItems = [],
  customToolsItems = [],
} = {}) {
  const tr = (en, es) => (locale === 'es' ? (es || en) : en);
  const fileItems = [{ label: tr('Init Patch', 'Inicializar Patch'), labelEs: 'Inicializar Patch', action: 'initPatch', shortcut: 'Ctrl+N' }];
  if (file.importSyx !== false) {
    fileItems.push({
      label: tr('Import', 'Importar'),
      labelEs: 'Importar',
      submenu: [{ label: tr('Import SysEx (.syx)...', 'Importar SysEx (.syx)...'), labelEs: 'Importar SysEx (.syx)...', action: 'importSyx', ...(file.importSyxLabel || {}) }],
    });
  }
  if (file.exportSyx !== false || file.exportBankSyx !== false) {
    const expSub = [];
    if (file.exportSyx !== false) expSub.push({ label: tr('Export Patch (.syx)...', 'Exportar Patch (.syx)...'), labelEs: 'Exportar Patch (.syx)...', action: 'exportSyx', ...(file.exportSyxLabel || {}) });
    if (file.exportBankSyx !== false) expSub.push({ label: tr('Export Bank (.syx)...', 'Exportar Banco (.syx)...'), labelEs: 'Exportar Banco (.syx)...', action: 'exportBankSyx', ...(file.exportBankSyxLabel || {}) });
    fileItems.push({ label: tr('Export', 'Exportar'), labelEs: 'Exportar', submenu: expSub });
  }
  if (customFileItems.length > 0) fileItems.push({ separator: true }, ...customFileItems);
  fileItems.push(
    { separator: true },
    { label: 'Bank Manager (CAS)...', labelEs: 'Gestor de Bancos (CAS)...', action: 'openUnifiedBankManager', shortcut: 'Ctrl+B' },
  );
  if (file.workspaceBackup !== false) {
    fileItems.push({ label: 'Workspace Backup...', labelEs: 'Copia de Seguridad Workspace...', action: 'openWorkspaceBackup' });
  }
  if (file.factoryReset !== false) {
    fileItems.push({ separator: true }, { label: 'Factory Reset', labelEs: 'Restablecer Fábrica', action: 'factoryReset' });
  }

  const editItems = [
    { label: 'Undo', labelEs: 'Deshacer', action: 'undo', shortcut: 'Ctrl+Z' },
    { label: 'Redo', labelEs: 'Rehacer', action: 'redo', shortcut: 'Ctrl+Y' },
    { separator: true },
    { label: 'Compare A/B', labelEs: 'Comparar A/B', action: 'compare', shortcut: 'Ctrl+Shift+B' },
    { label: 'Randomize Patch', labelEs: 'Aleatorizar Sonido', action: 'randomize', shortcut: 'Ctrl+Shift+R' },
    { label: 'MIDI Learn...', labelEs: 'MIDI Learn...', action: 'midiLearn', shortcut: 'Ctrl+M' },
    { separator: true },
    { label: 'Panic (All Notes Off)', labelEs: 'Panic (All Notes Off)', action: 'panic', shortcut: 'Ctrl+Q' },
  ];

  const defaultToolFlags = {
    arpeggiator: true,
    chordMemory: false,
    controlSequencer: false,
    pianoRoll: true,
    mpcPads: false,
    midiEffects: true,
    microTuning: false,
    fxTopology: true,
    globalLfo: false,
    diagnosticProbe: true,
    scope: false,
    sysexInspector: false,
    midiMonitor: true,
    perfDeck: false,
    recordWav: false,
  };
  const toolsItems = [];
  if (hardware !== false) {
    toolsItems.push(buildStandardHardwareSubmenu({ deviceLabel, bulkEnabled, deviceModes }));
  }
  const activeMusical = filterEnabled(CANONICAL_TOOL_ENTRIES, tools, defaultToolFlags, locale);
  if (activeMusical.length > 0) {
    if (toolsItems.length > 0) toolsItems.push({ separator: true });
    toolsItems.push(...activeMusical);
  }
  if (customToolsItems.length > 0) toolsItems.push({ separator: true }, ...customToolsItems);
  const activeDiag = filterEnabled(CANONICAL_DIAG_ENTRIES, tools, defaultToolFlags, locale);
  if (activeDiag.length > 0) {
    if (toolsItems.length > 0) toolsItems.push({ separator: true });
    toolsItems.push(...activeDiag);
  }
  toolsItems.push(
    { separator: true },
    { label: 'Audio & MIDI Settings...', labelEs: 'Ajustes Audio / MIDI...', action: 'audioMidiSettings', shortcut: 'Ctrl+,' },
  );

  return [
    { name: tr('File', 'Archivo'), nameEn: 'File', nameEs: 'Archivo', items: fileItems },
    { name: tr('Edit', 'Edición'), nameEn: 'Edit', nameEs: 'Edición', items: editItems },
    { name: tr('Tools', 'Herramientas'), nameEn: 'Tools', nameEs: 'Herramientas', items: toolsItems },
    buildStandardViewMenu({ toggleKeyboard: view.toggleKeyboard !== false, extraItems: view.extraItems || [] }),
    buildStandardHelpMenu({ aboutLabel, aboutLabelEs }),
  ];
}
