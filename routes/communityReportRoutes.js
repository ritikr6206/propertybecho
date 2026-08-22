const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  submitReport,
  getReportsByProperty,
  getMyReports,
  checkIfReported,
  getReportStats,
} = require("../controllers/communityReportController");

const router = express.Router();

// ── All routes require authentication ───────────────────────────
router.use(protect);

// ── User Routes ─────────────────────────────────────────────────
router.post("/:propertyId", submitReport);
router.get("/my", getMyReports);
router.get("/check/:propertyId", checkIfReported);

// ── Admin Routes ────────────────────────────────────────────────
router.get("/property/:propertyId", authorize("admin"), getReportsByProperty);
router.get("/stats/:propertyId", authorize("admin"), getReportStats);

module.exports = router;
