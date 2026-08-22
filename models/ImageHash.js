const mongoose = require("mongoose");

// ─── Image Hash Schema ──────────────────────────────────────────
// Stores perceptual hashes for property images.
// One document per image, linked to its property.
// Designed for pluggable hash backends (dHash now, AI embeddings later).
// ─────────────────────────────────────────────────────────────────
const imageHashSchema = new mongoose.Schema(
  {
    // ── Parent Property ──
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },

    // ── Image URL (Cloudinary or local) ──
    imageUrl: {
      type: String,
      required: true,
    },

    // ── Hash data ──
    hash: {
      type: String,
      required: true,
    },

    // ── Hash algorithm identifier ──
    // Allows multiple hash types to coexist.
    // e.g., "dhash_8x8", "phash_8x8", "clip_v1"
    algorithm: {
      type: String,
      required: true,
      default: "dhash_8x8",
    },

    // ── Hash format ──
    // "hex" for perceptual hashes, "float32" for embeddings, etc.
    format: {
      type: String,
      default: "hex",
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ─────────────────────────────────────────────────────
imageHashSchema.index({ property: 1 });
imageHashSchema.index({ algorithm: 1, hash: 1 });
imageHashSchema.index({ imageUrl: 1, algorithm: 1 }, { unique: true });

module.exports = mongoose.model("ImageHash", imageHashSchema);
