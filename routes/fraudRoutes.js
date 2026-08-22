const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getReportByProperty,
  getAllReports,
  getReportById,
  updateReportStatus,
  analyzeProperty,
  getStats,
} = require("../controllers/fraudController");

const router = express.Router();

// ── All fraud report routes require authentication + admin role ──
router.use(protect);
router.use(authorize("admin"));

// ─── Stats (must be before /:id to avoid conflict) ──────────────
router.get("/stats", getStats);

// ─── CRUD Routes ────────────────────────────────────────────────
router.get("/", getAllReports);
router.get("/:id", getReportById);

// ─── Property-specific Routes ───────────────────────────────────
router.get("/property/:propertyId", getReportByProperty);
router.post("/analyze/:propertyId", analyzeProperty);

// ─── Admin Review ───────────────────────────────────────────────
router.put("/:id/status", updateReportStatus);

module.exports = router;
