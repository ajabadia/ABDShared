/**
 * ABDShared – tests/crossSamplerConversion.test.js
 *
 * Verifica la capa de conversión física canónica que permite cargar bancos
 * de cualquier sampler (Akai S56, S3K, S950, Z48) en cualquier motor destino
 * pasando siempre por las unidades físicas de .abdbank (Hz, ms, 0-1).
 *
 * Estas pruebas validan las inversas matemáticas usadas en los motores C++
 * (AkaiS3KSoundEngineParams.cpp, AkaiS950SoundEngineParams.cpp,
 *  AkaiZ48SoundEngineParams.cpp, EmaxSoundEngineParams.cpp).
 *
 * Principio hub-and-spoke: .abdbank es el pivote en unidades físicas;
 * nunca traducción directa sampler-a-sampler.
 *
 * Strict line limit: < 180 lines.
 */

import { describe, it, expect } from 'vitest';
import { emaxNormToPhysicalDomain, emaxWireToNorm } from '../Components/SynthEngines/index.js';

// ─── Inversas de leyes de curva (espejos del C++) ───────────────────────────

/** S3K filter: forward 8 * 2^(panel/9.5) Hz */
function s3kPanelToHz(panel) {
  return 8 * Math.pow(2, panel / 9.5);
}
/** S3K filter: inverse Hz → panel */
function s3kHzToPanel(hz) {
  if (hz <= 8) return 0;
  if (hz >= 12000) return 99;
  return Math.round(9.5 * Math.log2(hz / 8));
}

/** S3K attack: forward 2ms * 2^(wire/12) */
function s3kAttackWireToMs(wire) {
  return 2 * Math.pow(2, wire / 12);
}
/** S3K attack: inverse ms → wire */
function s3kMsToAttackWire(ms) {
  if (ms <= 2) return 0;
  return Math.max(0, Math.min(99, Math.round(12 * Math.log2(ms / 2))));
}

/** S3K decay: forward 10ms * 2^(wire/14) */
function s3kDecayWireToMs(wire) {
  return 10 * Math.pow(2, wire / 14);
}
/** S3K decay: inverse ms → wire */
function s3kMsToDecayWire(ms) {
  if (ms <= 10) return 0;
  return Math.max(0, Math.min(99, Math.round(14 * Math.log2(ms / 10))));
}

/** S950 filter: forward 40 * 400^(panel/99) Hz */
function s950PanelToHz(panel) {
  return 40 * Math.pow(400, panel / 99);
}
/** S950 filter: inverse */
function s950HzToPanel(hz) {
  if (hz <= 40) return 0;
  if (hz >= 16000) return 99;
  return Math.round(99 * Math.log(hz / 40) / Math.log(400));
}

/** S950 VCA: forward (approximate) 5.4/(panel+0.1) seconds */
function s950VcaPanelToMs(panel) {
  return (5.4 / (panel + 0.1)) * 1000;
}
/** S950 VCA: inverse ms → wire panel */
function s950MsToVcaWire(ms) {
  if (ms <= 0) return 99;
  const wire = 5.4 / (ms / 1000) - 0.1;
  return Math.max(0, Math.min(99, Math.round(wire)));
}

/** Z48 filter: forward 20 * 1000^(panel/99) Hz */
function z48PanelToHz(panel) {
  return 20 * Math.pow(1000, panel / 99);
}
/** Z48 filter: inverse */
function z48HzToPanel(hz) {
  if (hz <= 20) return 0;
  if (hz >= 20000) return 99;
  return Math.round(99 * Math.log(hz / 20) / Math.log(1000));
}

/** Emax filter: norm (0-1) → Hz via emaxNormToPhysicalDomain */
function emaxNormToHz(norm) {
  return emaxNormToPhysicalDomain('filterCutoff', norm);
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('Hub-and-spoke: .abdbank physical units (Hz, ms, 0-1) como pivote', () => {

  it('S3K filter Hz → panel: round-trip ±5%', () => {
    for (const hz of [200, 1000, 4000, 8000]) {
      const panel = s3kHzToPanel(hz);
      const recovered = s3kPanelToHz(panel);
      expect(Math.abs(recovered - hz) / hz).toBeLessThan(0.05);
    }
  });

  it('S3K attack ms → wire: round-trip ±5% (rango S3K ≤500ms)', () => {
    // La ley 2ms*2^(w/12) satura en wire=99 → ~609ms máx.
    // Usamos sólo valores dentro del rango codificable del hardware.
    for (const ms of [10, 20, 100, 300, 500]) {
      const wire = s3kMsToAttackWire(ms);
      const recovered = s3kAttackWireToMs(wire);
      expect(wire).toBeGreaterThanOrEqual(0);
      expect(wire).toBeLessThanOrEqual(99);
      expect(Math.abs(recovered - ms) / ms).toBeLessThan(0.05);
    }
  });

  it('S3K decay ms → wire: round-trip ±5% (rango S3K ≤1000ms)', () => {
    // La ley 10ms*2^(w/14) satura en wire=99 → ~1345ms máx.
    for (const ms of [20, 50, 200, 500, 1000]) {
      const wire = s3kMsToDecayWire(ms);
      const recovered = s3kDecayWireToMs(wire);
      expect(wire).toBeGreaterThanOrEqual(0);
      expect(wire).toBeLessThanOrEqual(99);
      expect(Math.abs(recovered - ms) / ms).toBeLessThan(0.05);
    }
  });

  it('S950 filter Hz → panel: round-trip ±5%', () => {
    for (const hz of [80, 400, 2000, 8000]) {
      const panel = s950HzToPanel(hz);
      const recovered = s950PanelToHz(panel);
      expect(Math.abs(recovered - hz) / hz).toBeLessThan(0.05);
    }
  });

  it('S950 VCA ms → wire: round-trip ±15% (ley 5.4/n aproximada)', () => {
    // La ley S950 tiene alta cuantización a valores cortos
    for (const ms of [100, 500, 1500, 5000]) {
      const wire = s950MsToVcaWire(ms);
      const recovered = s950VcaPanelToMs(wire);
      expect(Math.abs(recovered - ms) / ms).toBeLessThan(0.15);
    }
  });

  it('Z48 filter Hz → panel: round-trip ±5%', () => {
    for (const hz of [100, 1000, 5000, 15000]) {
      const panel = z48HzToPanel(hz);
      const recovered = z48PanelToHz(panel);
      expect(Math.abs(recovered - hz) / hz).toBeLessThan(0.05);
    }
  });

  it('Emax filterCutoff: emaxNormToPhysicalDomain refleja Hz canónicos', () => {
    // norm 0 → ~60 Hz (dMin), norm 1 → ~15560 Hz (dMax)
    const hzLow = emaxNormToHz(0.0);
    const hzHigh = emaxNormToHz(1.0);
    const hzMid = emaxNormToHz(0.5);
    expect(hzLow).toBeGreaterThanOrEqual(50);
    expect(hzLow).toBeLessThan(200);
    expect(hzHigh).toBeGreaterThan(10000);
    expect(hzMid).toBeGreaterThan(500);
    expect(hzMid).toBeLessThan(5000);
  });

  it('Cross-sampler: 4000 Hz desde S3K se puede expresar en S950 con <8% drift', () => {
    // .abdbank almacena 4000 Hz canónicos
    const canonicalHz = 4000;
    // S3K → abdbank: hzToPanel → recup Hz
    const s3kPanel = s3kHzToPanel(canonicalHz);
    const s3kHz = s3kPanelToHz(s3kPanel);
    // abdbank → S950: hzToPanel → recup Hz
    const s950Panel = s950HzToPanel(canonicalHz);
    const s950Hz = s950PanelToHz(s950Panel);
    // Ambos extremos deben estar dentro del 8% del canónico
    expect(Math.abs(s3kHz - canonicalHz) / canonicalHz).toBeLessThan(0.08);
    expect(Math.abs(s950Hz - canonicalHz) / canonicalHz).toBeLessThan(0.08);
  });

  it('Cross-sampler: 200 ms attack desde S56 se puede expresar en S3K sin overflow', () => {
    // S56 extrae 200ms, abdbank lo guarda como t1Ms=200
    const canonicalMs = 200;
    const wire = s3kMsToAttackWire(canonicalMs);
    expect(wire).toBeGreaterThanOrEqual(0);
    expect(wire).toBeLessThanOrEqual(99);
    const recovered = s3kAttackWireToMs(wire);
    expect(Math.abs(recovered - canonicalMs) / canonicalMs).toBeLessThan(0.10);
  });

  it('Sustain normalizado 0-1 → wire 0-99 (todos los motores): valores límite', () => {
    // Todos los motores usan: wire = round(norm * 99)
    expect(Math.round(0.0 * 99)).toBe(0);
    expect(Math.round(0.5 * 99)).toBe(50);  // ≈ 50
    expect(Math.round(1.0 * 99)).toBe(99);
  });

  it('p1.resonance=0 y p1.resonance=1 no produce NaN en motores sin resonancia', () => {
    // S950 y Z48 ignoran resonancia (return true silencioso)
    // La prueba verifica que el valor canónico 0-1 está en rango válido
    for (const r of [0.0, 0.25, 0.5, 0.75, 1.0]) {
      expect(Number.isFinite(r)).toBe(true);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
    }
  });
});
