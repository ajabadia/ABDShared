/**
 * ABDShared — Components/SynthEngines/Pro008/pro008Blocks.js
 * Declarative UnitKit v2 2-row signal-flow faceplate layout for Behringer Pro-800 / Prophet-600.
 * Strictly < 170 lines.
 */

import { PRO008_PARAM_LOOKUP } from './pro008ParamSpecs.js';

const sp = (key, extra = {}) => ({ ...(PRO008_PARAM_LOOKUP.get(key) || { key }), ...extra });

export const PRO008_BLOCK_ROWS = [
  {
    row: 'top',
    sections: [
      {
        id: 'oscA',
        title: 'OSCILLATOR A',
        titleEs: 'OSCILADOR A',
        basic: [
          sp('oscAFreq'),
          sp('oscAPulseWidth'),
          sp('oscALevel'),
          sp('oscASaw'),
          sp('oscATri'),
          sp('oscARect'),
          sp('oscASync'),
        ],
        expanded: [
          sp('oscAFreqMode'),
        ],
      },
      {
        id: 'oscB',
        title: 'OSCILLATOR B',
        titleEs: 'OSCILADOR B',
        basic: [
          sp('oscBFreq'),
          sp('oscBFineFreq'),
          sp('oscBPulseWidth'),
          sp('oscBLevel'),
          sp('oscBSaw'),
          sp('oscBTri'),
          sp('oscBRect'),
        ],
        expanded: [
          sp('oscBFreqMode'),
        ],
      },
      {
        id: 'voiceMaster',
        title: 'NOISE / GLIDE / UNISON',
        titleEs: 'RUIDO / GLIDE / UNÍSONO',
        basic: [
          sp('noiseAmount'),
          sp('glideAmount'),
          sp('unisonDetune'),
          sp('unison'),
        ],
        expanded: [
          sp('monoMode'),
          sp('polyUnison'),
          sp('unisonVoices'),
          sp('glideMode'),
          sp('voiceSpread'),
          sp('pitchbendRange'),
          sp('bendTarget'),
          sp('modWheelAmount'),
          sp('modWheelTarget'),
          sp('masterTune'),
          sp('masterPan'),
          sp('mainVolume'),
          sp('arpMode'),
          sp('arpOctaves'),
          sp('arpDiv'),
          sp('arpSwing'),
          sp('arpGate'),
          sp('modWheel'),
          sp('vintage'),
          sp('vintageX'),
          sp('voicePriority'),
          sp('transpose'),
          sp('voiceMask'),
        ],
      },
      {
        id: 'filter',
        title: 'FILTER CEM3320',
        titleEs: 'FILTRO CEM3320',
        basic: [
          sp('filterCutoff'),
          sp('filterResonance'),
          sp('filterEnvAmount'),
          sp('filterKeyTrack'),
        ],
        expanded: [
          sp('filterKeyTrackRef'),
          sp('filterVelocity'),
          sp('vcfAftertouch'),
          sp('vcfAftertouchPolarity'),
        ],
      },
    ],
  },
  {
    row: 'bottom',
    sections: [
      {
        id: 'ampEnv',
        title: 'AMP ENVELOPE',
        titleEs: 'ENVOLVENTE AMP',
        basic: [
          sp('ampAttack'),
          sp('ampDecay'),
          sp('ampSustain'),
          sp('ampRelease'),
        ],
        expanded: [
          sp('ampEnvShape'),
          sp('ampEnvSpeed'),
          sp('ampVelocity'),
          sp('vcaAftertouch'),
          sp('vcaAftertouchPolarity'),
        ],
      },
      {
        id: 'filterEnv',
        title: 'FILTER ENVELOPE',
        titleEs: 'ENVOLVENTE FILTRO',
        basic: [
          sp('filterAttack'),
          sp('filterDecay'),
          sp('filterSustain'),
          sp('filterRelease'),
        ],
        expanded: [
          sp('filterEnvShape'),
          sp('filterEnvSpeed'),
        ],
      },
      {
        id: 'polyMod',
        title: 'POLY-MOD',
        titleEs: 'POLY-MOD',
        basic: [
          sp('polyModFilterEnv'),
          sp('polyModOscB'),
          sp('polyModDestFreqA'),
          sp('polyModDestFilter'),
        ],
        expanded: [
          sp('modDelay'),
        ],
      },
      {
        id: 'lfo',
        title: 'LFO & VIBRATO',
        titleEs: 'LFO Y VIBRATO',
        basic: [
          sp('lfoFreq'),
          sp('lfoAmount'),
          sp('lfoRange'),
          sp('lfoDest'),
        ],
        expanded: [
          sp('lfoShape'),
          sp('lfoSync'),
          sp('lfoDiv'),
          sp('syncSource'),
          sp('vibratoSpeed'),
          sp('vibratoAmount'),
          sp('lfoAftertouch'),
        ],
      },
    ],
  },
];

export function buildPro008Blocks() {
  return PRO008_BLOCK_ROWS.flatMap((r) => r.sections);
}
