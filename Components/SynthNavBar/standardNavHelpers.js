/**
 * @file standardNavHelpers.js
 * @brief Helpers canónicos de menús e iconos para alinear todas las SynthNavBar de la suite ABDSynths.
 */

import { THEME_FAMILIES } from '../Theme/themeCatalog.js';

export const NAV_UNDO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>';
export const NAV_REDO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/></svg>';

export function buildStandardViewMenu({ toggleKeyboard = true, extraItems = [] } = {}) {
  const items = [
    {
      label: 'Color Theme',
      labelEs: 'Tema de Color',
      submenu: [
        { label: 'Toggle Dark / Light', labelEs: 'Alternar Claro / Oscuro', action: 'togglePolarity' },
        { separator: true },
        ...THEME_FAMILIES.map((f) => ({ label: f.label, labelEs: f.label, action: 'setThemeFamily', value: f.family })),
      ],
    },
    {
      label: 'Language',
      labelEs: 'Idioma',
      submenu: [
        { label: 'Español', labelEs: 'Español', action: 'switchLocale', value: 'es' },
        { label: 'English', labelEs: 'English', action: 'switchLocale', value: 'en' },
      ],
    },
  ];
  if (extraItems.length > 0) items.push({ separator: true }, ...extraItems);
  if (toggleKeyboard) {
    items.push({ separator: true }, { label: 'Toggle Keyboard', labelEs: 'Mostrar / Ocultar Teclado', action: 'toggleKeyboard' });
  }
  return { name: 'View', nameEs: 'Vista', items };
}

export function buildStandardHelpMenu({
  aboutLabel = 'About...',
  aboutLabelEs = 'Acerca de...',
  includeUpdates = true,
  extraItems = [],
} = {}) {
  const items = [];
  if (extraItems.length > 0) items.push(...extraItems, { separator: true });
  if (includeUpdates) {
    items.push({ label: 'Check for Updates...', labelEs: 'Buscar Actualizaciones...', action: 'checkForUpdates' }, { separator: true });
  }
  items.push({ label: aboutLabel, labelEs: aboutLabelEs, action: 'about' });
  return { name: 'Help', nameEs: 'Ayuda', items };
}

export function buildStandardHardwareSubmenu({
  deviceLabel = 'Hardware',
  bulkEnabled = false,
  deviceModes = [],
} = {}) {
  const submenu = [
    { label: `Detect Hardware ${deviceLabel}`, labelEs: `Detectar Hardware ${deviceLabel}`, action: 'scanHardware' },
    {
      label: 'MIDI Bulks',
      labelEs: 'MIDI Bulks',
      disabled: !bulkEnabled,
      submenu: [
        { label: 'Send Bulk Dump (.syx)...', labelEs: 'Enviar Bulk Dump (.syx)...', action: 'sendBulkDump', disabled: !bulkEnabled },
        { label: 'Receive Bulk Dump (.syx)...', labelEs: 'Recibir Bulk Dump (.syx)...', action: 'fetchBulkDump', disabled: !bulkEnabled },
      ],
    },
  ];
  if (deviceModes.length > 0) {
    submenu.push({ label: 'Device Modes', labelEs: 'Modo Dispositivo', submenu: deviceModes });
  }
  return { label: 'Hardware', labelEs: 'Hardware', submenu };
}
