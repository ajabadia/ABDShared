/**
 * Theme system contract across all Assets/styles/themes/*.css and THEME_FAMILIES.
 * Enforces mandatory tokens, symmetric dark/light selectors, < 200 lines, and SSOT deduplication.
 */

import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_FAMILIES, getThemeFamily, listThemeIds } from '../Components/Theme/themeCatalog.js';

const here = dirname(fileURLToPath(import.meta.url));
const themesDir = join(here, '../Assets/styles/themes');
const themeFiles = readdirSync(themesDir).filter((f) => f.endsWith('.css')).sort();

const REQUIRED_TOKENS = [
  '--color-bg-base',
  '--color-bg-base-rgb',
  '--color-panel-bg',
  '--color-panel-surface',
  '--color-accent',
  '--color-accent-rgb',
  '--color-text-main',
  '--color-text-main-rgb',
  '--color-lcd-bg',
  '--color-lcd-text',
  '--color-lcd-border',
];

describe('Assets/styles/themes contract', () => {
  const combinedCss = themeFiles
    .map((f) => readFileSync(join(themesDir, f), 'utf-8'))
    .join('\n');

  it('has symmetric dark/light theme files matching THEME_FAMILIES, each strictly under 200 lines', () => {
    expect(themeFiles.length).toBe(THEME_FAMILIES.length * 2);
    for (const file of themeFiles) {
      const lines = readFileSync(join(themesDir, file), 'utf-8').split(/\r?\n/).length;
      expect(lines, `${file} exceeds 200 lines`).toBeLessThan(200);
    }
  });

  for (const file of themeFiles) {
    it(`${file} defines every mandatory semantic & LCD token`, () => {
      const css = readFileSync(join(themesDir, file), 'utf-8');
      const missing = REQUIRED_TOKENS.filter((tok) => !css.includes(`${tok}:`));
      expect(missing, `${file} missing: ${missing.join(', ')}`).toEqual([]);
    });
  }

  it('removes duplicate [data-theme="audiolab-light"] from tokens/themes-light.css', () => {
    const lightTokens = readFileSync(join(here, '../Assets/styles/tokens/themes-light.css'), 'utf-8');
    expect(lightTokens).not.toContain('audiolab-light');
  });

  it('matches every THEME_FAMILIES darkId & lightId in Assets/styles/themes/*.css', () => {
    expect(listThemeIds().length).toBe(THEME_FAMILIES.length * 2);
    for (const entry of THEME_FAMILIES) {
      expect(combinedCss, `missing selector [data-theme="${entry.darkId}"]`).toContain(`[data-theme="${entry.darkId}"]`);
      expect(combinedCss, `missing selector [data-theme="${entry.lightId}"]`).toContain(`[data-theme="${entry.lightId}"]`);
      expect(getThemeFamily(entry.darkId)?.family).toBe(entry.family);
      expect(getThemeFamily(entry.lightId)?.family).toBe(entry.family);
    }
    expect(getThemeFamily('neuron')?.family).toBe('neuron');
  });

  it('imports every Assets/styles/themes/*.css file in Assets/styles/index.css', () => {
    const masterCss = readFileSync(join(here, '../Assets/styles/index.css'), 'utf-8');
    for (const file of themeFiles) {
      expect(masterCss, `index.css missing @import './themes/${file}'`).toContain(`./themes/${file}`);
    }
  });
});
