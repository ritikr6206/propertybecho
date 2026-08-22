const sharp = require("sharp");

// ─────────────────────────────────────────────────────────────────
// Perceptual Hash Adapter  (dHash 8×8)
// ─────────────────────────────────────────────────────────────────
// Implements the ImageHashAdapter interface using difference-hash.
//
// dHash algorithm:
//   1. Resize image to (width+1) × height  → 9×8 pixels
//   2. Convert to grayscale
//   3. For each row, compare pixel[x] > pixel[x+1]
//   4. Produces a 64-bit binary hash → 16-char hex string
//
// Advantages:
//   - Rotation/scale/crop resistant
//   - Very fast (no ML model needed)
//   - Small storage (16 hex chars)
//
// To replace with AI embeddings later, create a new adapter
// implementing the same interface: { computeHash, compareHashes, algorithm }
// ─────────────────────────────────────────────────────────────────

const ALGORITHM = "dhash_8x8";
const HASH_SIZE = 8; // 8×8 = 64-bit hash

/**
 * Compute dHash from an image buffer.
 *
 * @param {Buffer} imageBuffer - Raw image data (JPEG, PNG, WebP, etc.)
 * @returns {Promise<string>} 16-character hex hash
 */
const computeHash = async (imageBuffer) => {
  // Resize to 9×8 grayscale (one extra column for horizontal gradient)
  const pixels = await sharp(imageBuffer)
    .resize(HASH_SIZE + 1, HASH_SIZE, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();

  // Compute difference hash: compare adjacent pixels
  let hash = BigInt(0);
  let bit = 0;

  for (let row = 0; row < HASH_SIZE; row++) {
    for (let col = 0; col < HASH_SIZE; col++) {
      const leftPixel = pixels[row * (HASH_SIZE + 1) + col];
      const rightPixel = pixels[row * (HASH_SIZE + 1) + col + 1];

      if (leftPixel > rightPixel) {
        hash |= BigInt(1) << BigInt(bit);
      }
      bit++;
    }
  }

  // Convert to 16-char hex string
  return hash.toString(16).padStart(16, "0");
};

/**
 * Compute Hamming distance between two hex hashes.
 *
 * @param {string} hash1 - First hex hash
 * @param {string} hash2 - Second hex hash
 * @returns {number} Number of differing bits (0 = identical, 64 = completely different)
 */
const hammingDistance = (hash1, hash2) => {
  const a = BigInt("0x" + hash1);
  const b = BigInt("0x" + hash2);
  let xor = a ^ b;
  let distance = 0;

  while (xor > 0n) {
    distance += Number(xor & 1n);
    xor >>= 1n;
  }

  return distance;
};

/**
 * Compare two hashes and return similarity score.
 *
 * @param {string} hash1 - First hex hash
 * @param {string} hash2 - Second hex hash
 * @returns {{ similarity: number, distance: number }}
 *   similarity: 0.0 (completely different) to 1.0 (identical)
 */
const compareHashes = (hash1, hash2) => {
  const distance = hammingDistance(hash1, hash2);
  const totalBits = HASH_SIZE * HASH_SIZE; // 64
  const similarity = 1 - distance / totalBits;
  return { similarity, distance };
};

module.exports = {
  algorithm: ALGORITHM,
  format: "hex",
  computeHash,
  compareHashes,
  hammingDistance,
  HASH_SIZE,
};
