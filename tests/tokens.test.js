/**
 * Theme contract for the shared token set (Assets/styles/tokens/base-core.css,
 * base-layout.css and themes-light.css). Rescatado de ABDSharedAssets/tests/tokens.test.js.
 */

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const readCss = (rel) => readFileSync(join(here, rel), 'utf-8')
  .replace(/^\uFEFF/, '')
  .replace(/\/\*[\s\S]*?\*\//g, '');

const rootCss = [
  readCss('../Assets/styles/tokens/base-core.css'),
  readCss('../Assets/styles/tokens/base-layout.css'),
].join('\n');
const lightCss = readCss('../Assets/styles/tokens/themes-light.css');
const backgrounds = readCss('../Assets/styles/components/backgrounds.css');

function blockVars(source, selector) {
  const map = new Map();
  let pos = 0;
  let found = false;
  while (pos < source.length) {
    const start = source.indexOf(selector, pos);
    if (start === -1) break;
    found = true;
    const open = source.indexOf('{', start);
    let depth = 1;
    let i = open + 1;
    while (depth > 0 && i < source.length) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') depth--;
      i++;
    }
    const body = source.slice(open + 1, i - 1);
    for (const m of body.matchAll(/(--[a-zA-Z][\w-]*)\s*:\s*([^;]+);/g)) {
      map.set(m[1], m[2].trim());
    }
    pos = i;
  }
  expect(found, `bloque ${selector} no encontrado`).toBe(true);
  return map;
}

const root = blockVars(rootCss, ':root');
const light = blockVars(lightCss, '[data-theme="light"]');
const isColorish = (name) => /^--(color|shadow)-/.test(name);

describe('tokens theme contract', () => {
  it('defines every color/shadow token of :root in the light theme', () => {
    const missing = [...root.keys()].filter((k) => isColorish(k) && !light.has(k));
    expect(missing, `sin version clara: ${missing.join(', ')}`).toEqual([]);
  });

  it('invents no tokens in the light theme', () => {
    const invented = [...light.keys()].filter((k) => !root.has(k));
    expect(invented, `tokens que no existen en :root: ${invented.join(', ')}`).toEqual([]);
  });

  it('keeps theme-independent scales out of the light block', () => {
    const stomped = [...light.keys()].filter((k) => !isColorish(k));
    expect(stomped, `el claro no debe pisar: ${stomped.join(', ')}`).toEqual([]);
  });

  it('flips the surfaces and keeps the LCD self-lit', () => {
    expect(light.get('--color-bg-base')).not.toBe(root.get('--color-bg-base'));
    expect(light.get('--color-panel-surface')).not.toBe(root.get('--color-panel-surface'));
    expect(light.get('--color-accent')).not.toBe(root.get('--color-accent'));
    expect(light.get('--color-lcd-bg')).toBe(root.get('--color-lcd-bg'));
    expect(light.get('--color-lcd-text')).toBe(root.get('--color-lcd-text'));
  });

  it('lets the tintable background follow the theme by construction', () => {
    expect(backgrounds).toContain('--abd-bg-tint: var(--color-bg-base');
    expect(backgrounds).toMatch(/(?::where\()?\[data-theme\]\)?\s*\{\s*--abd-bg-tint:\s*var\(--color-bg-base/);
  });
});
