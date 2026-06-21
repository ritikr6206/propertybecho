const express = require("express");
const router = express.Router();
const {
  submitVerification,
  getMyVerifications,
  getPropertyVerification,
} = require("../controllers/verificationController");
const {
  getPendingVerifications,
  updateVerificationStatus,
} = require("../controllers/adminVerificationController");
const { protect, authorize } = require("../middleware/authMiddleware");
const uploadVerificationDocuments = require("../middleware/documentUploadMiddleware");

// ── User Routes ──────────────────────────────────────────────────
router.post(
  "/",
  protect,
  uploadVerificationDocuments.array("documents", 5),
  submitVerification
);
router.get("/my", protect, getMyVerifications);
router.get("/property/:propertyId", protect, getPropertyVerification);

// ── Admin Routes ─────────────────────────────────────────────────
router.get(
  "/admin",
  protect,
  authorize("admin"),
  getPendingVerifications
);
router.put(
  "/admin/:id/status",
  protect,
  authorize("admin"),
  updateVerificationStatus
);

module.exports = router;
