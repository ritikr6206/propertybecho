const https = require("https");
const http = require("http");
const ImageHash = require("../../models/ImageHash");
const { activeAdapter, getAdapter } = require("./adapterRegistry");

// ─────────────────────────────────────────────────────────────────
// Image Similarity Service
// ─────────────────────────────────────────────────────────────────
// Orchestrates hash computation, storage, and similarity comparison.
// Adapter-agnostic — works with any registered hash backend.
// ─────────────────────────────────────────────────────────────────

const CONFIG = {
  similarityThreshold: 0.90,   // 90% similarity → flag as match
  maxScoreContribution: 20,    // max fraud score points
  scorePerStolenImage: 5,      // +5 per matched image
  maxImagesToHash: 10,         // limit per property
  maxComparisons: 200,         // limit hash comparisons per property
  downloadTimeoutMs: 10000,    // 10s timeout for image download
};

// ─────────────────────────────────────────────────────────────────
// Download image from URL → Buffer
// ─────────────────────────────────────────────────────────────────
const downloadImage = (url) => {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Download timeout: ${url}`));
    }, CONFIG.downloadTimeoutMs);

    const protocol = url.startsWith("https") ? https : http;
    protocol
      .get(url, (res) => {
        // Follow redirects
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          clearTimeout(timeout);
          return resolve(downloadImage(res.headers.location));
        }
        if (res.statusCode !== 200) {
          clearTimeout(timeout);
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }

        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          clearTimeout(timeout);
          resolve(Buffer.concat(chunks));
        });
        res.on("error", (err) => {
          clearTimeout(timeout);
          reject(err);
        });
      })
      .on("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
  });
};

// ─────────────────────────────────────────────────────────────────
// Compute and store hashes for a property's images
// ─────────────────────────────────────────────────────────────────

/**
 * Hash all images for a property and store them in the database.
 * Skips images that already have a hash with the current algorithm.
 *
 * @param {string} propertyId - Property ObjectId
 * @param {Object[]} images - Array of { url } image objects from the property
 * @returns {Promise<{ hashed: number, skipped: number, errors: number }>}
 */
const hashPropertyImages = async (propertyId, images) => {
  if (!images || images.length === 0) {
    return { hashed: 0, skipped: 0, errors: 0 };
  }

  const imagesToProcess = images.slice(0, CONFIG.maxImagesToHash);
  let hashed = 0;
  let skipped = 0;
  let errors = 0;

  for (const image of imagesToProcess) {
    const imageUrl = image.url || image;
    if (!imageUrl || typeof imageUrl !== "string") {
      errors++;
      continue;
    }

    try {
      // Check if hash already exists for this image + algorithm
      const existing = await ImageHash.findOne({
        imageUrl,
        algorithm: activeAdapter.algorithm,
      });

      if (existing) {
        skipped++;
        continue;
      }

      // Download and hash
      const buffer = await downloadImage(imageUrl);
      const hash = await activeAdapter.computeHash(buffer);

      // Store
      await ImageHash.create({
        property: propertyId,
        imageUrl,
        hash,
        algorithm: activeAdapter.algorithm,
        format: activeAdapter.format,
      });

      hashed++;
    } catch (err) {
      console.error(`[ImageSimilarity] Hash error for ${imageUrl}:`, err.message);
      errors++;
    }
  }

  return { hashed, skipped, errors };
};

// ─────────────────────────────────────────────────────────────────
// Find similar images across other properties
// ─────────────────────────────────────────────────────────────────

/**
 * Compare a property's image hashes against all other stored hashes.
 * Returns matches that exceed the similarity threshold.
 *
 * @param {string} propertyId - Property ObjectId (excluded from comparison)
 * @returns {Promise<{
 *   isDetected: boolean,
 *   scoreContribution: number,
 *   reason: string,
 *   matches: Object[],
 * }>}
 */
const detectSimilarImages = async (propertyId) => {
  // Get hashes for this property
  const propertyHashes = await ImageHash.find({
    property: propertyId,
    algorithm: activeAdapter.algorithm,
  }).lean();

  if (propertyHashes.length === 0) {
    return {
      isDetected: false,
      scoreContribution: 0,
      reason: "",
      matches: [],
    };
  }

  // Get all other hashes with the same algorithm (limited)
  const otherHashes = await ImageHash.find({
    property: { $ne: propertyId },
    algorithm: activeAdapter.algorithm,
  })
    .limit(CONFIG.maxComparisons)
    .lean();

  if (otherHashes.length === 0) {
    return {
      isDetected: false,
      scoreContribution: 0,
      reason: "",
      matches: [],
    };
  }

  // Get the adapter for comparison
  const adapter = getAdapter(activeAdapter.algorithm) || activeAdapter;

  // Compare each property hash against all others
  const matches = [];
  const matchedPropertyIds = new Set();

  for (const propHash of propertyHashes) {
    for (const otherHash of otherHashes) {
      const { similarity } = adapter.compareHashes(propHash.hash, otherHash.hash);

      if (similarity >= CONFIG.similarityThreshold) {
        matches.push({
          sourceImage: propHash.imageUrl,
          matchedImage: otherHash.imageUrl,
          matchedPropertyId: otherHash.property,
          similarity: Math.round(similarity * 100),
          algorithm: adapter.algorithm,
        });
        matchedPropertyIds.add(otherHash.property.toString());
      }
    }
  }

  if (matches.length === 0) {
    return {
      isDetected: false,
      scoreContribution: 0,
      reason: "",
      matches: [],
    };
  }

  // Score: per-match with cap
  const rawScore = matches.length * CONFIG.scorePerStolenImage;
  const scoreContribution = Math.min(rawScore, CONFIG.maxScoreContribution);

  return {
    isDetected: true,
    scoreContribution,
    reason: `${matches.length} image(s) match images from ${matchedPropertyIds.size} other listing(s) (≥${CONFIG.similarityThreshold * 100}% similarity)`,
    matches,
    matchedPropertyCount: matchedPropertyIds.size,
  };
};

module.exports = {
  hashPropertyImages,
  detectSimilarImages,
  downloadImage,
  CONFIG,
};
