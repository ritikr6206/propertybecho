// ─────────────────────────────────────────────────────────────────
// Adapter Registry — Pluggable Hash Backends
// ─────────────────────────────────────────────────────────────────
// To add a new backend (e.g., CLIP embeddings):
//
//   1. Create services/imageSimilarity/clipAdapter.js implementing:
//      { algorithm: string, format: string, computeHash(buffer), compareHashes(h1, h2) }
//
//   2. Register it here:
//      const clipAdapter = require("./clipAdapter");
//      adapters.set(clipAdapter.algorithm, clipAdapter);
//
//   3. Set the active adapter:
//      module.exports.activeAdapter = clipAdapter;
//
// The rest of the system (service, engine rule) is adapter-agnostic.
// ─────────────────────────────────────────────────────────────────

const perceptualHashAdapter = require("./perceptualHashAdapter");

// ── Adapter registry (supports multiple co-existing algorithms) ──
const adapters = new Map();
adapters.set(perceptualHashAdapter.algorithm, perceptualHashAdapter);

// ── Active adapter (the one used for new computations) ──────────
const activeAdapter = perceptualHashAdapter;

/**
 * Get adapter by algorithm name.
 * Used when comparing stored hashes with a specific algorithm.
 */
const getAdapter = (algorithm) => {
  return adapters.get(algorithm) || null;
};

module.exports = {
  activeAdapter,
  getAdapter,
  adapters,
};
