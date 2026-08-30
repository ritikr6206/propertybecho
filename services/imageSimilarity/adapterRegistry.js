// ─────────────────────────────────────────────────────────────────
// Adapter Registry — Pluggable Hash Backends
// ─────────────────────────────────────────────────────────────────
// Supports multiple co-existing algorithms. The active adapter
// can be switched via the ML_ADAPTER environment variable:
//
//   ML_ADAPTER=dhash_8x8   → perceptual hashing (default, no ML needed)
//   ML_ADAPTER=clip_vit_b32 → CLIP deep learning (requires ML service)
//
// The rest of the system (service, engine rule) is adapter-agnostic.
// ─────────────────────────────────────────────────────────────────

const perceptualHashAdapter = require("./perceptualHashAdapter");
const clipAdapter = require("./clipAdapter");

// ── Adapter registry (supports multiple co-existing algorithms) ──
const adapters = new Map();
adapters.set(perceptualHashAdapter.algorithm, perceptualHashAdapter);
adapters.set(clipAdapter.algorithm, clipAdapter);

// ── Active adapter (configurable via env var) ───────────────────
const adapterName = process.env.ML_ADAPTER || "dhash_8x8";
const activeAdapter = adapters.get(adapterName) || perceptualHashAdapter;

if (adapterName === clipAdapter.algorithm) {
  console.log("🧠 Image Similarity: CLIP ViT-B/32 (ML-powered)");
} else {
  console.log("🔷 Image Similarity: dHash 8x8 (perceptual hashing)");
}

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
