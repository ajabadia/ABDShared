import suiteProductsJson from './suite_products.json' with { type: 'json' };

export const SUITE_PRODUCTS = Object.freeze(
  suiteProductsJson.products.map((entry) => Object.freeze({ ...entry }))
);

const BY_ID = new Map();
for (const entry of SUITE_PRODUCTS) {
  BY_ID.set(entry.productId.toLowerCase(), entry);
  BY_ID.set(entry.repo.toLowerCase(), entry);
}

/**
 * Returns all registered suite products (optionally filtered by archetype).
 * @param {string} [archetype]
 */
export function listSuiteProducts(archetype) {
  if (!archetype) return SUITE_PRODUCTS;
  return SUITE_PRODUCTS.filter((p) => p.archetype === archetype);
}

/**
 * Finds a product entry by productId or repository name (case-insensitive).
 * @param {string} idOrRepo
 */
export function getSuiteProduct(idOrRepo) {
  if (!idOrRepo) return null;
  return BY_ID.get(String(idOrRepo).trim().toLowerCase()) || null;
}

/**
 * Allocates the lowest unused devPort in the range [startPort..5999].
 * @param {number} [startPort=5369]
 */
export function allocateNextDevPort(startPort = 5369) {
  const used = new Set(SUITE_PRODUCTS.map((p) => p.devPort));
  for (let port = startPort; port <= 5999; port += 1) {
    if (!used.has(port)) return port;
  }
  throw new Error('No free devPort available in range 5369..5999');
}
