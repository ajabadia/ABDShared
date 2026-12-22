// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VuMeter } from '../Components/vuMeter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('VuMeter Component', () => {
  it('soporta { inDbfs, outDbfs }, [dbL, dbR] y { left, right } lineal', () => {
    const host = document.createElement('div');
    const meter = new VuMeter(host, { channels: 2, minDb: -60, maxDb: 0 });

    meter.setLevels({ inDbfs: -12, outDbfs: -0.2 });
    const bars = host.querySelectorAll('.meter-bar');
    const txts = host.querySelectorAll('.meter-db-readout');
    expect(bars[0].style.height).toBe('80%');
    expect(txts[0].textContent).toBe('-12.0');
    expect(txts[1].textContent).toBe('-0.2');

    meter.setLevels({ left: 0.5, right: 1.0 });
    expect(txts[0].textContent).toBe('-6.0');
    expect(txts[1].textContent).toBe('0.0');

    meter.setLevels({ left: 0, right: 0 });
    expect(txts[0].textContent).toBe('-inf');

    meter.setLevels([-30, -6]);
    expect(bars[0].style.height).toBe('50%');
    expect(bars[1].style.height).toBe('90%');

    meter.destroy();
    expect(host.children.length).toBe(0);
  });

  it('no contiene literales #hex ni rgb() en vuMeter.js', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../Components/vuMeter.js'), 'utf8');
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(src).not.toMatch(/\brgb\s*\(/i);
  });
});
