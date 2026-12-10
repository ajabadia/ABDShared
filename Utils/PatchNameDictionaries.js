/**
 * @file PatchNameDictionaries.js
 * @brief Diccionarios categorizados para generación de nombres aleatorios musicales en randomizers.
 */

export const PATCH_NAME_DICTIONARIES = Object.freeze({
  bass: Object.freeze({
    adjectives: Object.freeze(['Sub', 'Acid', 'Punch', 'Growl', 'Deep', 'Analog', 'Rubber', 'Reso']),
    nouns: Object.freeze(['Bass', 'Pulse', 'Drop', 'Drive', 'Saw', 'Square', 'Floor', 'Thump']),
  }),
  lead: Object.freeze({
    adjectives: Object.freeze(['Bright', 'Sync', 'Laser', 'Velvet', 'Hyper', 'Neon', 'Sharp', 'Vocal']),
    nouns: Object.freeze(['Lead', 'Glide', 'Scream', 'Hook', 'Beam', 'Solo', 'Spike', 'Voice']),
  }),
  pad: Object.freeze({
    adjectives: Object.freeze(['Warm', 'Glass', 'Velvet', 'Lush', 'Frozen', 'Slow', 'Silk', 'Astral']),
    nouns: Object.freeze(['Pad', 'Cloud', 'Drift', 'Horizon', 'Mist', 'Wash', 'Choir', 'Halo']),
  }),
  fx: Object.freeze({
    adjectives: Object.freeze(['Chaos', 'Noise', 'Phase', 'Space', 'Mod', 'Static', 'Weird', 'Riser']),
    nouns: Object.freeze(['Sweep', 'Zap', 'Spark', 'FX', 'Storm', 'Ray', 'Drone', 'Burst']),
  }),
  keys: Object.freeze({
    adjectives: Object.freeze(['Soft', 'Tin', 'Wooden', 'Crystal', 'Electric', 'Bell', 'Pure', 'LoFi']),
    nouns: Object.freeze(['Keys', 'Clav', 'Organ', 'Bell', 'Pluck', 'Marimba', 'Reed', 'EP']),
  }),
  arp: Object.freeze({
    adjectives: Object.freeze(['Tight', 'Clock', 'Step', 'Crisp', 'Nano', 'Turbo', 'Sync', 'Pluck']),
    nouns: Object.freeze(['Arp', 'Seq', 'Grid', 'Gate', 'Latch', 'Pattern', 'Stab', 'Pulse']),
  }),
});

export function generateRandomPatchName({ category = 'lead', rng = Math.random, maxLen = 16 } = {}) {
  const dict = PATCH_NAME_DICTIONARIES[String(category).toLowerCase()] || PATCH_NAME_DICTIONARIES.lead;
  const pick = (arr) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)))];
  const full = `${pick(dict.adjectives)} ${pick(dict.nouns)}`;
  return full.slice(0, Math.max(4, maxLen));
}
