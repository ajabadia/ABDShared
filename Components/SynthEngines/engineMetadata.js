/**
 * ABDShared — Components/SynthEngines/engineMetadata.js
 * Canonical UI metadata, artwork paths, categories and accent tokens for registered ISoundEngine types.
 * Strict line limit: < 200 lines. 100% CSS custom properties.
 */

const ico = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${body}</svg>`;
const I_ROM = ico('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M16 10h.01M16 14h.01M12 14h.01M8 14h.01"/>');
const I_MIDI = ico('<circle cx="12" cy="12" r="9"/><circle cx="7" cy="12" r="1.5"/><circle cx="17" cy="12" r="1.5"/><circle cx="9" cy="8" r="1.5"/><circle cx="15" cy="8" r="1.5"/><circle cx="12" cy="16" r="1.5"/>');
const I_CPU = ico('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>');
const I_POLY = ico('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15l2.5-6 3 6 2.5-4 2 4"/><circle cx="7" cy="8" r="1"/>');
const I_LA = ico('<rect x="2" y="5" width="20" height="14" rx="2"/><polyline points="5 14 9 9 13 15 19 9"/>');
const I_PCM = ico('<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="6" height="4"/><circle cx="15" cy="10" r="1.5"/><circle cx="18" cy="14" r="1.5"/>');
const I_TB = ico('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="7" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="17" cy="12" r="2"/>');
const I_SAMP = ico('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h12M6 13h8M6 16h5"/><circle cx="18" cy="15" r="1.5"/>');
const I_AKAI = ico('<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="5" y="7" width="8" height="5" rx="1"/><circle cx="17" cy="10" r="2"/><line x1="5" y1="15" x2="19" y2="15"/>');
const I_DRUM = ico('<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="6" cy="14" r="1.8"/><circle cx="10" cy="14" r="1.8"/><circle cx="14" cy="14" r="1.8"/><circle cx="18" cy="14" r="1.8"/><line x1="3" y1="9" x2="21" y2="9"/>');
const I_MONO = ico('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="8" x2="7" y2="16"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="17" y1="8" x2="17" y2="16"/><circle cx="7" cy="11" r="1.5"/><circle cx="12" cy="13" r="1.5"/><circle cx="17" cy="10" r="1.5"/>');
const I_VA = ico('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/><line x1="7" y1="15" x2="17" y2="15"/>');
const I_GRV = ico('<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="7" height="3" rx="0.5"/><circle cx="16" cy="9.5" r="1.5"/><path d="M5 15h2M9 15h2M13 15h2M17 15h2"/>');

const e = (typeId, displayName, shortBadge, defaultThemeFamily, category, accentToken, iconSvg, defaultImage, description) => (
  { typeId, displayName, shortBadge, defaultThemeFamily, category, accentToken, iconSvg, defaultImage, description }
);

export const ENGINE_CATEGORIES = Object.freeze([
  { id: 'core', label: 'Core & Sistema', shortLabel: 'CORE', accentToken: 'var(--color-cat-6)' },
  { id: 'analog_va', label: 'Analog & VA', shortLabel: 'ANALOG', accentToken: 'var(--color-cat-1)' },
  { id: 'hybrid_la', label: 'LA / Híbridos', shortLabel: 'LA', accentToken: 'var(--color-cat-3)' },
  { id: 'rompler_pcm', label: 'Romplers PCM', shortLabel: 'PCM', accentToken: 'var(--color-cat-4)' },
  { id: 'sampler', label: 'Samplers', shortLabel: 'SAMPLER', accentToken: 'var(--color-cat-5)' },
  { id: 'drums_groove', label: 'Drums & Groove', shortLabel: 'DRUMS', accentToken: 'var(--color-cat-8)' },
]);

export const DEFAULT_ENGINE_METADATA = Object.freeze({
  structured_rompler: e(
    'structured_rompler', 'Structured Rompler', 'ROMP', 'ms2000', 'core', 'var(--color-cat-4)', I_ROM,
    '/assets/engines/rompler_faceplate.webp',
    'Motor híbrido PCM / VA / DDSP de 4 parciales con modulación vectorial 2D.'
  ),
  external_midi: e(
    'external_midi', 'External MIDI', 'MIDI', 'ms2000', 'core', 'var(--color-cat-6)', I_MIDI,
    '/assets/engines/abdmcx0x_faceplate.webp',
    'Enrutador directo a sintetizadores y cajas de ritmos hardware vía USB/DIN MIDI.'
  ),
  minimoog_synth: e(
    'minimoog_synth', 'MinMg Model D', 'MINM', 'pro800', 'analog_va', 'var(--color-warning)', I_MONO,
    '/assets/models/minimoog.webp',
    'Sintetizador analógico monofónico Model D: 3 VCOs discretos, mixer saturable y filtro ladder 24 dB/oct.'
  ),
  pro800_synth: e(
    'pro800_synth', 'Pro-800 Analog', 'PRO8', 'pro800', 'analog_va', 'var(--color-warning)', I_POLY,
    '/assets/models/abd-pro008.webp',
    'Sintetizador polifónico analógico de 8 voces (VCO A/B, Poly-Mod y filtro CEM3320).'
  ),
  sys1m_synth: e(
    'sys1m_synth', 'Roland SYSTEM-1m', 'SYS1', 'system1m', 'analog_va', 'var(--color-cat-0)', I_VA,
    '/assets/models/roland-system1m.webp',
    'Sintetizador ACB semi-modular de 4 voces con 12 ondas, patchbay 3.5 mm, filtro ZDF 12/24 dB, Crusher, Delay y Reverb.'
  ),
  tb303_synth: e(
    'tb303_synth', 'Roland TB-303', '303', 'mc303', 'analog_va', 'var(--color-cat-1)', I_TB,
    '/assets/models/roland-tb303.webp',
    'Bajo ácido monofónico Devilfish: filtro diodo 4 polos, Acento, Slide y Overdrive Soft/RAT.'
  ),
  abyssmind_synth: e(
    'abyssmind_synth', 'AbyssMind Poly', 'ABYS', 'deepmind', 'analog_va', 'var(--color-cat-2)', I_POLY,
    '/assets/models/abyssmind.webp',
    'Sintetizador analógico híbrido polifónico (DCO + VCF/HPF + BBD Chorus + Multi-FX).'
  ),
  mikrovius_synth: e(
    'mikrovius_synth', 'MikroVius VA', 'MVIU', 'virus-snow', 'analog_va', 'var(--color-cat-0)', I_POLY,
    '/assets/models/mikrovius.webp',
    'Sintetizador VA y wavetable polifónico compatible SysEx Virus A/B/C con doble filtro y matriz 6x3.'
  ),
  mcs48_synth: e(
    'mcs48_synth', 'MCS-48 Micro-Synth', 'M48', 'cz101', 'analog_va', 'var(--color-warning)', I_CPU,
    '/assets/engines/mcs48_faceplate.webp',
    'Emulador ciclo a ciclo de microcontrolador Intel 8048 / 8049 con síntesis DAC de 8 bits.'
  ),
  juno601_synth: e(
    'juno601_synth', 'JUNiO-601 DCO', 'JUNO', 'juno', 'analog_va', 'var(--color-cat-1)', I_POLY,
    '/assets/engines/juno601_faceplate.webp',
    'Sintetizador polifónico DCO/Sub con filtro resonante y chorus BBD estereofónico.'
  ),
  ms2000_synth: e(
    'ms2000_synth', 'Korg MS-2000', 'MS2K', 'ms2000', 'analog_va', 'var(--color-cat-0)', I_VA,
    '/assets/models/korg-ms2000.webp',
    'Motor de modelado analógico y DWGS bitímbrico con matriz de modulación y vocoder.'
  ),
  la50_synth: e(
    'la50_synth', 'Roland D-50', 'D50', 'd50', 'hybrid_la', 'var(--color-cat-3)', I_LA,
    '/assets/models/roland-d50.webp',
    'Síntesis Linear Arithmetic (LA32) D-50 / D-550: ataque PCM, VA, EQ, Chorus y Reverb.'
  ),
  d110_synth: e(
    'd110_synth', 'Roland D-110', 'D110', 'd50', 'hybrid_la', 'var(--color-cat-3)', I_LA,
    '/assets/models/roland-d110.webp',
    'Módulo multitímbrico Linear Arithmetic D-110 / D-10 / D-20 con 4 parciales LA32.'
  ),
  cm32_synth: e(
    'cm32_synth', 'Roland CM-32L', 'CM32', 'd50', 'hybrid_la', 'var(--color-cat-3)', I_LA,
    '/assets/models/roland-cm32.webp',
    'Módulo LA32 CM-32L / MT-32: 4 parciales, 256 PCM + 33 SFX y SysEx Model 0x16.'
  ),
  d70_synth: e(
    'd70_synth', 'Roland D-70', 'D70', 'd70', 'hybrid_la', 'var(--color-cat-3)', I_LA,
    '/assets/models/roland-d70.webp',
    'Sintetizador Super LA: 4 tonos RS-PCM/LDPCM, DLM, TVF multimodo y 523 ondas reales (Model 0x37).'
  ),
  u220_synth: e(
    'u220_synth', 'Roland U-220', 'U220', 'mc303', 'rompler_pcm', 'var(--color-cat-4)', I_PCM,
    '/assets/models/roland-u220.webp',
    'Módulo RS-PCM Roland U-220 / U-110 / CM-32P con bancos PCM y efectos integrados.'
  ),
  jv880_synth: e(
    'jv880_synth', 'Roland JV-880', 'JV88', 'mc303', 'rompler_pcm', 'var(--color-cat-4)', I_PCM,
    '/assets/models/roland-jv880.webp',
    'Módulo de síntesis PCM de 4 Tones JV-80 / JV-880 con soporte SysEx DT1 Model 0x46.'
  ),
  emulator1_synth: e(
    'emulator1_synth', 'E-mu Emulator I', 'EMU1', 'emulator1', 'sampler', 'var(--color-cat-4)', I_SAMP,
    '/assets/models/emu-emulator1.webp',
    'Sampler clásico de 1981: 8 voces, split Lower/Upper, DAC-76 y filtro 4 polos.'
  ),
  emax_synth: e(
    'emax_synth', 'E-mu Emax II', 'EMAX', 'emulator1', 'sampler', 'var(--color-cat-4)', I_SAMP,
    '/assets/models/emu-emax2.webp',
    'Reproductor Emax II: filtro H-Chip Q2.14, AHDSR, LFO, velocity y chorus sobre .abdbank.'
  ),
  eos_synth: e(
    'eos_synth', 'E-mu EOS / E4', 'EOS', 'emulator1', 'sampler', 'var(--color-cat-4)', I_SAMP,
    '/assets/models/emu-eos.webp',
    'Reproductor E-mu EOS / Emulator IV-E5: zonas E5P1, cords, envolvente 6 etapas y filtro H-Chip.'
  ),
  akai_s950_synth: e(
    'akai_s950_synth', 'Akai S900 / S950', 'S950', 'audiolab', 'sampler', 'var(--color-cat-5)', I_AKAI,
    '/assets/models/akai-s950.webp',
    'Sampler de 12 bits: previo analógico saturable, filtro Butterworth 6 polos y DAC no lineal.'
  ),
  akai_s3k_synth: e(
    'akai_s3k_synth', 'Akai S3000XL', 'S3K', 'audiolab', 'sampler', 'var(--color-cat-5)', I_AKAI,
    '/assets/models/akai-s3000.webp',
    'Sampler estéreo de 16 bits 44.1 kHz con doble filtro resonante, 3 envolventes y FX EB16.'
  ),
  akai_s56_synth: e(
    'akai_s56_synth', 'Akai S5000 / S6000', 'S56K', 'audiolab', 'sampler', 'var(--color-cat-5)', I_AKAI,
    '/assets/models/akai-s5000.webp',
    'Sampler estéreo de 99 zonas por keygroup, 2 capas, filtro multimodo TPT y triple envolvente.'
  ),
  akai_z48_synth: e(
    'akai_z48_synth', 'Akai Z4 / Z8 / MPC4K', 'Z48', 'audiolab', 'sampler', 'var(--color-cat-5)', I_AKAI,
    '/assets/models/akai-z48.webp',
    'Sampler de 24 bits / 96 kHz: 128 keygroups, 4 zonas y filtros multimodo de 6 polos.'
  ),
  roland_s7xx_synth: e(
    'roland_s7xx_synth', 'Roland S-7xx / S-5xx', 'S7XX', 'mc303', 'sampler', 'var(--color-cat-4)', I_SAMP,
    '/assets/models/roland-s7xx.webp',
    'Sampler Roland S-7xx / S-5xx con filtros ZDF TVF resonantes y mapeo por teclas.'
  ),
  tr808_synth: e(
    'tr808_synth', 'Roland TR-808', '808', 'dr5', 'drums_groove', 'var(--color-cat-8)', I_DRUM,
    '/assets/models/roland-tr808.webp',
    'Caja de ritmos analógica procedural: resonador BD, ruido SVF (SD) y circuito de acento.'
  ),
  tr909_synth: e(
    'tr909_synth', 'Roland TR-909', '909', 'dr5', 'drums_groove', 'var(--color-cat-8)', I_DRUM,
    '/assets/models/roland-tr909.webp',
    'Caja de ritmos híbrida: bombo punchy con click analógico y caja resonante modelada.'
  ),
  tr_digital_synth: e(
    'tr_digital_synth', 'TR Digital Multi', 'TRD', 'dr5', 'drums_groove', 'var(--color-cat-7)', I_DRUM,
    '/assets/models/roland-tr707.webp',
    'Motor PCM multi-modelo: TR-707/727/505/626 y P4 (SP-12, DMX, RZ-1, Boss DR) en 12 bits.'
  ),
  mc303_synth: e(
    'mc303_synth', 'Roland MC-303', 'MC3', 'mc303', 'drums_groove', 'var(--color-cat-1)', I_GRV,
    '/assets/models/roland-mc303.webp',
    'Groovebox Roland MC-303 (TC6116AF, 28 voces, 2 parciales PCM/VA y 12 Drum Kits GS/MC).'
  ),
});
