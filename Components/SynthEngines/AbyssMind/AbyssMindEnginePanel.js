/**
 * ABDShared — Components/SynthEngines/AbyssMind/AbyssMindEnginePanel.js
 * Declarative UnitEngineShell panel for AbyssMind Analog Synthesizer (abyssmind_synth).
 * Strictly < 200 lines. 0 overrides (default 'ms2000' skin + xs..lg knobs).
 */

import { createManifestEnginePanel } from '../../UnitKit/index.js';
import { registerEnginePanel } from '../enginePanelRegistry.js';

export const ABYSSMIND_MANIFEST = Object.freeze({
  engineTypeId: 'abyssmind_synth',
  panelClass: 'abyssmind-panel',
  defaultPresetName: 'AbyssMind Init',
  defaultCategoryId: 2,
  tabs: [{ id: 'synth', label: 'AbyssMind Synth', labelEs: 'Sintesis AbyssMind' }],
  sections: [
    {
      id: 'dco',
      title: 'DCO / Pitch',
      titleEs: 'DCO / Afinacion',
      params: [
        { key: 'pulseWidth', label: 'Pulse W', labelEs: 'Ancho Pulso', min: 0.05, max: 0.95, defaultValue: 0.5 },
        { key: 'portaTime', label: 'Glide', labelEs: 'Portamento', unit: 'ms', min: 0, max: 2000, defaultValue: 0 },
      ],
    },
    {
      id: 'vcf',
      title: 'VCF / Drive',
      titleEs: 'Filtro VCF / Drive',
      params: [
        { key: 'cutoffHz', label: 'Cutoff', labelEs: 'Corte VCF', unit: 'Hz', min: 20, max: 20000, log: true, defaultValue: 8000, size: 'lg' },
        { key: 'resonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 1, defaultValue: 0.2, size: 'lg' },
        { key: 'filterEnvOct', label: 'Env Mod', labelEs: 'Prof. Env', min: -4, max: 4, bipolar: true, defaultValue: 1.5 },
        { key: 'drive', label: 'Drive', labelEs: 'Saturacion', min: 0, max: 1, defaultValue: 0.1 },
      ],
    },
    {
      id: 'env',
      title: 'Envelope (ADSR)',
      titleEs: 'Envolvente (ADSR)',
      params: [
        { key: 'attack', label: 'Attack', labelEs: 'Ataque', unit: 's', min: 0.001, max: 5, log: true, defaultValue: 0.01 },
        { key: 'decay', label: 'Decay', labelEs: 'Decaimiento', unit: 's', min: 0.005, max: 5, log: true, defaultValue: 0.3 },
        { key: 'sustain', label: 'Sustain', labelEs: 'Sosten', min: 0, max: 1, defaultValue: 0.7 },
        { key: 'release', label: 'Release', labelEs: 'Relevo', unit: 's', min: 0.01, max: 8, log: true, defaultValue: 0.35 },
      ],
    },
    {
      id: 'mod_out',
      title: 'LFO & Output',
      titleEs: 'LFO y Salida',
      params: [
        { key: 'lfoRate', label: 'LFO Rate', labelEs: 'Tasa LFO', unit: 'Hz', min: 0.05, max: 20, log: true, defaultValue: 2 },
        { key: 'lfoDepth', label: 'LFO Depth', labelEs: 'Prof. LFO', min: 0, max: 1, defaultValue: 0.1 },
        { key: 'chorusSend', label: 'Chorus', labelEs: 'Chorus', min: 0, max: 1, defaultValue: 0.3 },
        { key: 'level', label: 'Level', labelEs: 'Nivel', unit: 'dB', min: -60, max: 0, defaultValue: -6, size: 'lg' },
        { key: 'pan', label: 'Pan', labelEs: 'Panorama', min: -1, max: 1, bipolar: true, defaultValue: 0 },
      ],
    },
  ],
});

export const createAbyssMindEnginePanel = createManifestEnginePanel(ABYSSMIND_MANIFEST);

registerEnginePanel('abyssmind_synth', createAbyssMindEnginePanel);
