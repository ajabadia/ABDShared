/**
 * ABDKeyboard — Parameter Lookup Functions
 * ==============================================
 * Schema-driven lookup between MIDI raw values (CC 0-127) and physical domains.
 * Uses parameter dictionaries (JSON schemas) as single source of truth.
 *
 * Single source of truth: schemas in ABDSharedAssets/contracts/
 */

import korg_ms2000_parameter_spec from '@abdsynths/shared/contracts/korg_ms2000_parameter_spec.json';
import abdms2000_modulation_matrix from '@abdsynths/shared/contracts/abdms2000_modulation_matrix.json';
import behringer_deepmind12 from '@abdsynths/shared/contracts/behringer_deepmind12.json';
import behringer_deepmind12_parameter_spec from '@abdsynths/shared/contracts/behringer_deepmind12_parameter_spec.json';
import behringer_deepmind6 from '@abdsynths/shared/contracts/behringer_deepmind6.json';
import behringer_deepmind6_parameter_spec from '@abdsynths/shared/contracts/behringer_deepmind6_parameter_spec.json';
import casio_cz101 from '@abdsynths/shared/contracts/casio_cz101.json';
import casio_cz101_parameter_spec from '@abdsynths/shared/contracts/casio_cz101_parameter_spec.json';
import casio_cz1000 from '@abdsynths/shared/contracts/casio_cz1000.json';
import casio_cz5000 from '@abdsynths/shared/contracts/casio_cz5000.json';
import behringer_jt4000 from '@abdsynths/shared/contracts/behringer_jt4000.json';
import behringer_provs_mini from '@abdsynths/shared/contracts/behringer_provs_mini.json';
import generic_midi_synth from '@abdsynths/shared/contracts/generic_midi_synth.json';
import s950_calibration from '@abdsynths/shared/contracts/s950_calibration.json';
import s950_patch_fields from '@abdsynths/shared/contracts/s950_patch_fields.json';
import neuronik_modulation_matrix from '@abdsynths/shared/contracts/neuronik_modulation_matrix.json';
import roland_aira_bitrazer from '@abdsynths/shared/contracts/roland_aira_bitrazer.json';
import roland_aira_demora from '@abdsynths/shared/contracts/roland_aira_demora.json';
import roland_aira_patch_spec from '@abdsynths/shared/contracts/roland_aira_patch_spec.json';
import roland_aira_submodules from '@abdsynths/shared/contracts/roland_aira_submodules.json';
import roland_aira_torcido from '@abdsynths/shared/contracts/roland_aira_torcido.json';
import roland_hs60 from '@abdsynths/shared/contracts/roland_hs60.json';
import roland_juno106 from '@abdsynths/shared/contracts/roland_juno106.json';
import roland_juno106_parameter_spec from '@abdsynths/shared/contracts/roland_juno106_parameter_spec.json';
import roland_juno6 from '@abdsynths/shared/contracts/roland_juno6.json';
import roland_juno60 from '@abdsynths/shared/contracts/roland_juno60.json';
import yamaha_dx7ii from '@abdsynths/shared/contracts/yamaha_dx7ii.json';

// Cache de parámetros cargados
export const paramCache = new Map();

/**
 * Carga los parámetros de un schema específico al cache
 */
function loadSchemaParameters(schema) {
  if (!schema) return;

  // Formato parameter_spec (array parameters)
  if (Array.isArray(schema.parameters)) {
    schema.parameters.forEach((p) => {
      const id = p.id;
      if (id && !paramCache.has(id)) {
        paramCache.set(id, {
          id: p.id,
          name: p.name,
          wire: p.wire,
          wireCodec: p.wireCodec,
          curve: p.curve || 'Linear',
          curveP0: typeof p.curveP0 === 'number' ? p.curveP0 : 1.0,
          curveP1: typeof p.curveP1 === 'number' ? p.curveP1 : 1.0,
          lutId: typeof p.lutId === 'string' ? p.lutId : null,
          domainMin: typeof p.domainMin === 'number' ? p.domainMin : (typeof p.min === 'number' ? p.min : 0),
          domainMax: typeof p.domainMax === 'number' ? p.domainMax : (typeof p.max === 'number' ? p.max : 127),
          unit: p.unit || '',
          smoothing: p.smoothing || 'Linear',
        });
      }
    });
  }

  // Formato hardware_profile (functions con controls)
  if (Array.isArray(schema.functions)) {
    schema.functions.forEach((f) => {
      if (Array.isArray(f.controls)) {
        f.controls.forEach((c) => {
          const id = c.id || c.name?.toLowerCase().replace(/[\s\/-]+/g, '_') || '';
          if (id && !paramCache.has(id)) {
            paramCache.set(id, {
              id: id,
              name: c.name,
              wire: 'CC',
              wireCodec: 'Value',
              curve: 'Linear',
              curveP0: 1.0,
              curveP1: 1.0,
              domainMin: typeof c.minVal === 'number' ? c.minVal : 0,
              domainMax: typeof c.maxVal === 'number' ? c.maxVal : 127,
              unit: c.unit || '',
              smoothing: 'Linear',
            });
          }
        });
      }
    });
  }
}

/**
 * Carga todos los parámetros de los schemas al iniciar
 */
export function init() {
  paramCache.clear();

  loadSchemaParameters(korg_ms2000_parameter_spec);
  loadSchemaParameters(abdms2000_modulation_matrix);
  loadSchemaParameters(behringer_deepmind12_parameter_spec);
  loadSchemaParameters(behringer_deepmind6_parameter_spec);
  loadSchemaParameters(behringer_deepmind12);
  loadSchemaParameters(behringer_deepmind6);
  loadSchemaParameters(casio_cz101_parameter_spec);
  loadSchemaParameters(casio_cz101);
  loadSchemaParameters(casio_cz1000);
  loadSchemaParameters(casio_cz5000);
  loadSchemaParameters(behringer_jt4000);
  loadSchemaParameters(behringer_provs_mini);
  loadSchemaParameters(generic_midi_synth);
  loadSchemaParameters(s950_calibration);
  loadSchemaParameters(s950_patch_fields);
  loadSchemaParameters(neuronik_modulation_matrix);
  loadSchemaParameters(roland_aira_bitrazer);
  loadSchemaParameters(roland_aira_demora);
  loadSchemaParameters(roland_aira_patch_spec);
  loadSchemaParameters(roland_aira_submodules);
  loadSchemaParameters(roland_aira_torcido);
  loadSchemaParameters(roland_hs60);
  loadSchemaParameters(roland_juno106_parameter_spec);
  loadSchemaParameters(roland_juno106);
  loadSchemaParameters(roland_juno6);
  loadSchemaParameters(roland_juno60);
  loadSchemaParameters(yamaha_dx7ii);

  // Parámetro canónico de osc1Gain para compatibilidad
  if (!paramCache.has('osc1Gain')) {
    paramCache.set('osc1Gain', {
      id: 'osc1Gain',
      curve: 'Linear',
      curveP0: 1.0,
      curveP1: 1.0,
      domainMin: 0.0,
      domainMax: 1.0,
      unit: '',
      smoothing: 'Linear',
    });
  }

  // Alias resonance -> filterResonance
  if (!paramCache.has('resonance') && paramCache.has('filterResonance')) {
    paramCache.set('resonance', {
      ...paramCache.get('filterResonance'),
      id: 'resonance',
    });
  }
}


// Inicialización automática del módulo
init();
