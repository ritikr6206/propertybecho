// ─────────────────────────────────────────────────────────────────
// CLIP Adapter — Deep Learning Image Similarity via ML Service
// ─────────────────────────────────────────────────────────────────
// Implements the same adapter interface as perceptualHashAdapter.js
// but uses CLIP ViT-B/32 embeddings instead of dHash.
//
// CLIP catches semantically similar images (same apartment from
// different angles, cropped/resized/color-modified photos) that
// perceptual hashing misses entirely.
//
// Requires the Python ML microservice running on port 5001.
// If the ML service is down, operations return null and the
// system falls back to the perceptual hash adapter.
// ─────────────────────────────────────────────────────────────────

const { callML } = require("../mlBridge");

const algorithm = "clip_vit_b32";
const format = "float_array"; // 512-dim float vector

/**
 * Compute CLIP embedding for an image buffer.
 * Since CLIP requires the image URL (not buffer), this adapter
 * is designed to work with URLs. The service downloads the image.
 *
 * @param {string} imageUrl - URL of the image to embed
 * @returns {number[]|null} - 512-dim embedding or null on failure
 */
const computeHash = async (imageUrl) => {
  const result = await callML("/api/ml/image-embedding", {
    image_url: imageUrl,
  });

  if (!result || !result.embedding) return null;
  return result.embedding;
};

/**
 * Compare two CLIP embeddings using cosine similarity.
 *
 * @param {number[]} embedding1 - First 512-dim embedding
 * @param {number[]} embedding2 - Second 512-dim embedding
 * @returns {number} - Similarity score 0.0 to 1.0 (threshold: 0.92)
 */
const compareHashes = async (embedding1, embedding2) => {
  if (!embedding1 || !embedding2) return 0;

  const result = await callML("/api/ml/image-similarity", {
    embedding1,
    embedding2,
  });

  if (!result) return 0;
  return result.similarity || 0;
};

/**
 * Generate embeddings for multiple images at once.
 *
 * @param {string[]} imageUrls - Array of image URLs
 * @returns {object[]} - Array of { url, embedding, error }
 */
const batchHash = async (imageUrls) => {
  const result = await callML("/api/ml/batch-embeddings", {
    image_urls: imageUrls,
  });

  if (!result || !result.embeddings) return [];
  return result.embeddings;
};

module.exports = {
  algorithm,
  format,
  computeHash,
  compareHashes,
  batchHash,
  similarityThreshold: 0.92,
};
