/**
 * SSOT catalog of all canonical theme families in ABDShared/Assets/styles/themes/.
 * Guarantees dark/light parity and consistent naming across ThemeSwitcher hosts.
 */

export const THEME_FAMILIES = Object.freeze([
  { family: 'audiolab', label: 'ABDAudioLab', darkId: 'audiolab-dark', lightId: 'audiolab-light', legacyDarkAlias: 'audiolab' },
  { family: 'virus-snow', label: 'Access Virus Snow', darkId: 'virus-snow-dark', lightId: 'virus-snow-light', legacyLightAlias: 'virus-snow' },
  { family: 'advanced', label: 'Advanced / Cyberpunk', darkId: 'advanced-dark', lightId: 'advanced-light', legacyDarkAlias: 'advanced' },
  { family: 'deepmind', label: 'Behringer DeepMind 12', darkId: 'deepmind-dark', lightId: 'deepmind-light', legacyDarkAlias: 'deepmind' },
  { family: 'pro800', label: 'Behringer Pro-800', darkId: 'pro800-dark', lightId: 'pro800-light', legacyDarkAlias: 'pro800' },
  { family: 'dr5', label: 'Boss DR-5', darkId: 'dr5-dark', lightId: 'dr5-light', legacyDarkAlias: 'dr5' },
  { family: 'cz101', label: 'Casio CZ-101', darkId: 'cz101-dark', lightId: 'cz101-light', legacyDarkAlias: 'cz101' },
  { family: 'emulator1', label: 'E-mu Emulator I', darkId: 'emulator1-dark', lightId: 'emulator1-light', legacyDarkAlias: 'emulator1' },
  { family: 'neuron', label: 'Hartmann Neuron', darkId: 'neuron-dark', lightId: 'neuron-light', legacyLightAlias: 'neuron' },
  { family: 'microkorg', label: 'Korg microKORG', darkId: 'microkorg-dark', lightId: 'microkorg-light', legacyDarkAlias: 'microkorg' },
  { family: 'ms2000', label: 'Korg MS2000', darkId: 'ms2000-dark', lightId: 'ms2000-light', legacyDarkAlias: 'ms2000' },
  { family: 'd110', label: 'Roland D-110 / D-10 / D-20', darkId: 'd110-dark', lightId: 'd110-light', legacyDarkAlias: 'd110' },
  { family: 'd50', label: 'Roland D-50', darkId: 'd50-dark', lightId: 'd50-light', legacyDarkAlias: 'd50' },
  { family: 'd70', label: 'Roland D-70 Super LA', darkId: 'd70-dark', lightId: 'd70-light', legacyDarkAlias: 'd70' },
  { family: 'jv880', label: 'Roland JV-880 / SR-JV80', darkId: 'jv880-dark', lightId: 'jv880-light', legacyDarkAlias: 'jv880' },
  { family: 'juno', label: 'Roland Juno-106', darkId: 'juno-dark', lightId: 'juno-light', legacyDarkAlias: 'juno' },
  { family: 'mc303', label: 'Roland MC-303', darkId: 'mc303-dark', lightId: 'mc303-light', legacyDarkAlias: 'mc303' },
  { family: 's760', label: 'Roland S-760 / S-7xx', darkId: 's760-dark', lightId: 's760-light', legacyDarkAlias: 's760' },
  { family: 'system1m', label: 'Roland SYSTEM-1m AIRA', darkId: 'system1m-dark', lightId: 'system1m-light', legacyDarkAlias: 'system1m' },
  { family: 'mt32', label: 'Roland MT-32 / CM-32L', darkId: 'mt32-dark', lightId: 'mt32-light', legacyDarkAlias: 'mt32' },
  { family: 'u220', label: 'Roland U-220 / U-110 / CM-32P', darkId: 'u220-dark', lightId: 'u220-light', legacyDarkAlias: 'u220' },
]);

/**
 * Resolve the theme family entry matching any canonical or legacy theme ID.
 * @param {string} id
 */
export function getThemeFamily(id) {
  if (!id) return null;
  return THEME_FAMILIES.find((entry) => (
    entry.family === id
    || entry.darkId === id
    || entry.lightId === id
    || entry.legacyDarkAlias === id
    || entry.legacyLightAlias === id
  )) ?? null;
}

/**
 * List all dark + light canonical theme IDs.
 */
export function listThemeIds() {
  const ids = [];
  for (const entry of THEME_FAMILIES) {
    ids.push(entry.darkId, entry.lightId);
  }
  return ids;
}
