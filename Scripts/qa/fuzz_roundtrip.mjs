/**
 * @file fuzz_roundtrip.mjs
 * @brief Motor determinista de property-based round-trip fuzzing con PRNG Mulberry32 sembrado.
 */

export function createMulberry32(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runRoundTripFuzz({
  iterations = 500,
  seed = 1337,
  generate,
  encode,
  decode,
  equals = (a, b) => JSON.stringify(a) === JSON.stringify(b),
} = {}) {
  if (typeof generate !== 'function' || typeof encode !== 'function' || typeof decode !== 'function') {
    throw new Error('fuzz_roundtrip: generate, encode, and decode functions are required');
  }

  const rng = createMulberry32(seed);
  const failures = [];
  const count = Math.max(1, Math.floor(iterations));

  for (let i = 0; i < count; ++i) {
    const input = generate(rng, i);
    try {
      const encoded = encode(input, rng, i);
      const decoded = decode(encoded, i);
      if (!equals(input, decoded)) {
        failures.push({ iteration: i, reason: 'mismatch', input, decoded });
        if (failures.length >= 10) break;
      }
    } catch (err) {
      failures.push({ iteration: i, reason: err?.message || String(err), input });
      if (failures.length >= 10) break;
    }
  }

  return {
    ok: failures.length === 0,
    iterations: count,
    seed,
    failures,
  };
}
