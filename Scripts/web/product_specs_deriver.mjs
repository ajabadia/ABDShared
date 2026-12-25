/**
 * @file product_specs_deriver.mjs
 * @brief Deriva specs, signalPath, features y contractSummary desde synth.manifest.json y contratos.
 */

export function deriveCategory(entry, manifest) {
  if (entry.archetype === 'workstation_host' || entry.archetype === 'modular_lab') return 'Modular';
  const hay = `${entry.productId} ${manifest?.engine?.typeId || ''} ${entry.contractId || ''}`.toLowerCase();
  if (/neural|axionik|neumod/.test(hay)) return 'Neural';
  if (/junio|pro008|mcs48|mikrovius|abdeep|ms2000|rmc303/.test(hay)) return 'Analog';
  return 'Digital';
}

export function deriveFormats(entry) {
  if (entry.archetype === 'suite_tool') return ['Standalone', 'WebUI'];
  return ['Standalone', 'VST3', 'CLAP'];
}

export function countParameters(paramSpec) {
  if (!paramSpec) return 0;
  if (Array.isArray(paramSpec.parameters)) return paramSpec.parameters.length;
  if (paramSpec.parameters && typeof paramSpec.parameters === 'object') return Object.keys(paramSpec.parameters).length;
  if (Array.isArray(paramSpec.params)) return paramSpec.params.length;
  return 0;
}

export function extractParamSections(paramSpec) {
  const list = Array.isArray(paramSpec?.parameters) ? paramSpec.parameters : [];
  const seen = new Set();
  for (const p of list) {
    const sec = p?.section || p?.group || p?.category;
    if (sec) seen.add(String(sec));
    if (seen.size >= 8) break;
  }
  return [...seen];
}

export function deriveSpecs({ entry, manifest, contract, paramSpec }) {
  const paramCount = countParameters(paramSpec);
  const tools = manifest?.tools || {};
  const enabledTools = Object.entries(tools).filter(([, v]) => v === true).map(([k]) => k);
  const fxList = Array.isArray(manifest?.fxRack) ? manifest.fxRack : [];
  const hasSysEx = Boolean(contract?.sysex || contract?.legacySysEx || contract?.midi?.deviceId !== undefined);
  const bankMode = manifest?.banks?.mode || 'abdbank';

  const engineGroup = {
    group: 'DSP Engine',
    items: [
      { label: 'Architecture', value: 'C++20 Pure (0% JUCE)' },
      { label: 'Engine ID', value: manifest?.engine?.typeId || entry.engineTypeId || entry.archetype },
      { label: 'Surface', value: manifest?.engine?.surfaceMode || 'unitkit_blocks' },
    ],
  };
  const contractGroup = {
    group: 'Contract & Control',
    items: [
      { label: 'Hardware Ref', value: contract?.displayName || contract?.modelName || manifest?.brand?.subtitle || entry.repo },
      { label: 'Parameters', value: paramCount > 0 ? `${paramCount} Spec Params` : 'Dynamic / Modular' },
      { label: 'Banks / MIDI', value: `${String(bankMode).toUpperCase()}${hasSysEx ? ' · SysEx' : ''}` },
    ],
  };
  const toolsGroup = {
    group: 'FX & UnitKit Suite',
    items: [
      { label: 'FX Rack', value: fxList.length > 0 ? fxList.slice(0, 3).join(', ') : 'Integrated DSP FX' },
      { label: 'UnitKit Tools', value: enabledTools.length > 0 ? `${enabledTools.length} Modules` : 'Core Controls' },
      { label: 'Formats', value: deriveFormats(entry).join(' / ') },
    ],
  };
  return [engineGroup, contractGroup, toolsGroup];
}

export function deriveSignalPath({ entry, manifest }) {
  const fxList = Array.isArray(manifest?.fxRack) ? manifest.fxRack : [];
  const isMod = entry.archetype === 'modular_lab' || entry.archetype === 'workstation_host' || Boolean(manifest?.engine?.modulationMatrixId);
  return {
    type: isMod ? 'modular' : 'static',
    nodes: [
      { id: 'in', label: 'MIDI / SysEx', type: 'input', description: 'Lock-free real-time MIDI, CC and SysEx input.' },
      { id: 'osc', label: manifest?.brand?.title || entry.repo, type: 'oscillator', description: manifest?.brand?.subtitle || 'Primary C++20 synthesis core.' },
      { id: 'filter', label: 'Filter / Mod', type: isMod ? 'matrix' : 'filter', description: 'Zero-delay feedback filter & modulation routing.' },
      { id: 'vca', label: 'VCA / Voice', type: 'vca', description: 'Polyphonic voice allocation and gain staging.' },
      { id: 'fx', label: fxList.length ? fxList.slice(0, 2).join(' + ') : 'FX Rack', type: 'fx', description: 'Polymorphic stereo effects processing.' },
      { id: 'out', label: 'Master Out', type: 'output', description: 'Stereo output with safety limiter.' },
    ],
  };
}

export function deriveFeatures({ entry, manifest, contract, paramSpec }) {
  const out = ['100% C++20 Zero-JUCE DSP & Lock-Free Audio Thread'];
  const pCount = countParameters(paramSpec);
  if (pCount > 0) out.push(`${pCount} Contractual Parameters (${entry.parameterSpecId || 'SSOT'})`);
  if (contract?.sysex || contract?.legacySysEx) out.push('Bidirectional Hardware MIDI SysEx Protocol');
  const tools = manifest?.tools || {};
  if (tools.arpeggiator) out.push('Integrated Programmable Arpeggiator');
  if (tools.pianoRoll) out.push('Built-in Piano Roll & Pattern Sequencer');
  if (tools.midiLearn) out.push('Canonical MIDI Learn & Hardware Mapping');
  if (Array.isArray(manifest?.fxRack) && manifest.fxRack.length > 0) out.push(`FX Rack: ${manifest.fxRack.join(', ')}`);
  if (manifest?.banks?.mode === 'abdbank') out.push('Universal .abdbank & WORKING FOLDER Support');
  return out;
}
