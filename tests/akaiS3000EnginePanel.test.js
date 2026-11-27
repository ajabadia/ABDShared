import { describe, it, expect, beforeEach } from 'vitest';
import { getEngineMetadata, getEnginePanelFactory } from '../Components/SynthEngines/enginePanelRegistry.js';
import { EnginePanelHost } from '../Components/SynthEngines/enginePanelRegistry.js';
import { AKAI_S3K_PARAM_SPECS } from '../Components/SynthEngines/AkaiS3000/akaiS3000ParamSpecs.js';
import '../Components/SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js';

describe('Akai S3000/S3000XL Engine Panel & Specifications', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('registers akai_s3k_synth in the engine panel registry and metadata', () => {
    const meta = getEngineMetadata('akai_s3k_synth');
    expect(meta).toBeDefined();
    expect(meta.engineTypeId).toBe('akai_s3k_synth');
    expect(meta.shortName).toBe('S3K');
    expect(meta.manufacturer).toBe('Akai Professional');
    expect(meta.category).toBe('Sampler');

    const factory = getEnginePanelFactory('akai_s3k_synth');
    expect(typeof factory).toBe('function');
  });

  it('has consistent parameter specifications matching the clean-room CDD', () => {
    expect(AKAI_S3K_PARAM_SPECS.length).toBeGreaterThanOrEqual(28);
    const filter1Cutoff = AKAI_S3K_PARAM_SPECS.find((s) => s.id === 'filter1Cutoff');
    expect(filter1Cutoff).toBeDefined();
    expect(filter1Cutoff.min).toBe(0);
    expect(filter1Cutoff.max).toBe(99);

    const ampAttack = AKAI_S3K_PARAM_SPECS.find((s) => s.id === 'env1Attack');
    expect(ampAttack).toBeDefined();
    expect(ampAttack.defaultValue).toBe(5);
  });

  it('mounts cleanly into EnginePanelHost and emits param changes', () => {
    let touchedKey = '';
    let touchedVal = 0;

    const fakeBridge = {
      getDescriptor: () => ({ typeId: 'akai_s3k_synth', name: 'Akai S3000' }),
      getState: () => ({ filter1Cutoff: 82 }),
      setParam: (k, v) => {
        touchedKey = k;
        touchedVal = v;
      },
    };

    const host = new EnginePanelHost(container, {
      onParamChange: (k, v) => {
        touchedKey = k;
        touchedVal = v;
      },
    });

    host.mount(fakeBridge);
    expect(container.querySelector('.akai-s3k-panel')).not.toBeNull();
    expect(container.querySelector('.s3k-model-badge')?.textContent).toContain('S3000XL');

    const cutoffInput = container.querySelector('input[data-param="filter1Cutoff"]');
    expect(cutoffInput).not.toBeNull();
    expect(cutoffInput.value).toBe('82');

    cutoffInput.value = '90';
    cutoffInput.dispatchEvent(new Event('input'));
    expect(touchedKey).toBe('filter1Cutoff');
    expect(touchedVal).toBe(90);

    host.destroy();
  });
});
