const MODEL_ARTWORK_MAP = [
  [/mc-?303|abdrmc303/i, 'roland-mc303.webp'],
  [/pro-?008|pro-?800/i, 'abd-pro008.webp'],
  [/emltr|emulator\s*1|emulator\s*i\b/i, 'emu-emulator1.webp'],
  [/junio|juno-?60/i, 'roland-juno-60.webp'],
  [/juno-?106/i, 'roland-juno-106.webp'],
  [/ms-?2000/i, 'korg-ms2000.webp'],
  [/cz-?101/i, 'casio-cz101.webp'],
  [/mikrovius/i, 'mikrovius.webp'],
  [/abyssmind/i, 'abyssmind.webp'],
  [/dx-?7|abdx7/i, 'yamaha-dx7.webp'],
  [/la-?50|d-?50/i, 'roland-d50.webp'],
  [/d-?70|abdrd70/i, 'roland-d70.webp'],
  [/d-?110|abdrd110/i, 'roland-d110.webp'],
  [/jv-?880|abdrjv880/i, 'roland-jv880.webp'],
  [/mt-?32|cm-?32|abdrmt32/i, 'roland-cm32.webp'],
  [/u-?220|abdru220/i, 'roland-u220.webp'],
  [/abdeep|deepmind|dm-?12/i, 'behringer-deepmind12.webp'],
  [/abdneumodmakr|model\s*maker/i, 'abd-neumodmakr.webp'],
  [/abdmodular|abdaxmodular/i, 'abd-modular.webp'],
  [/abdmcs48|mcs-?48/i, 'abd-mcs48se.webp'],
  [/axionik/i, 'abd-axionikvs.webp'],
  [/abdneural|neuronik/i, 'neuronik.webp'],
  [/mcx-?0x|abdmcx0x/i, 'abd-mcx0x.webp'],
  [/tb-?303/i, 'roland-tb303.webp'],
  [/tr-?808/i, 'roland-tr808.webp'],
  [/tr-?909/i, 'roland-tr909.webp'],
  [/minimoog|minmg/i, 'minimoog.webp'],
  [/s-?7xx/i, 'roland-s7xx.webp'],
];

export function resolveDefaultAboutArtwork(options = {}) {
  if (options.imageSrc) return options.imageSrc;
  if (options.faceplateSrc) return options.faceplateSrc;
  const hay = `${options.modelId || ''} ${options.repo || ''} ${options.appName || options.name || ''}`;
  const hit = MODEL_ARTWORK_MAP.find(([re]) => re.test(hay));
  return hit ? `./assets/models/${hit[1]}` : '';
}
