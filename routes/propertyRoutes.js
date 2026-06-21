const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const {
  createProperty,
  getAllProperties,
  getPropertyById,
  updateProperty,
  deleteProperty,
  restoreProperty,
  getMyProperties,
} = require("../controllers/propertyController");
const {
  uploadImages,
  deleteImage,
  setCoverImage,
  getPropertyImages,
} = require("../controllers/imageController");
const {
  searchProperties,
  getRecentProperties,
  getFeaturedProperties,
  getSimilarProperties,
} = require("../controllers/searchController");
const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/propertyUploadMiddleware");

// ─── Rate Limiter for Property Creation ─────────────────────────
const createPropertyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Max 10 listings per 15 minutes per IP
  message: {
    success: false,
    error: "Too many property listings created. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test",
});

// ─────────────────────────────────────────────────────────────────
//  MUST be placed BEFORE /:id routes to avoid param conflicts
// ─────────────────────────────────────────────────────────────────

// ── Discovery (Public) ──────────────────────────────────────────
router.get("/search", searchProperties);
router.get("/recent", getRecentProperties);
router.get("/featured", getFeaturedProperties);

// ── User's own listings (Private) ──────────────────────────────
router.get("/my-properties", protect, getMyProperties);

// ─────────────────────────────────────────────────────────────────
//  Parameterised routes  /:id
// ─────────────────────────────────────────────────────────────────

// ── Public ──────────────────────────────────────────────────────
router.get("/", getAllProperties);
router.get("/:id", getPropertyById);
router.get("/:id/images", getPropertyImages);
router.get("/:id/similar", getSimilarProperties);

// ── Private (login required) ────────────────────────────────────
router.post("/", protect, createPropertyLimiter, createProperty);
router.put("/:id", protect, updateProperty);
router.delete("/:id", protect, deleteProperty);
router.put("/:id/restore", protect, restoreProperty);

// ── Image Management (owner only) ──────────────────────────────
router.put("/:id/images", protect, upload.array("images", 10), uploadImages);
router.delete("/:id/images/:imageId", protect, deleteImage);
router.put("/:id/cover-image/:imageId", protect, setCoverImage);

module.exports = router;
