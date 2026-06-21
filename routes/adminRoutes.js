const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getDashboardStats,
  getUsers,
  banUser,
  unbanUser,
  promoteUser,
  demoteUser,
  getProperties,
  toggleFeatureProperty,
  toggleActiveProperty,
  getAnalytics,
  getAdminLogs,
} = require("../controllers/adminController");
const {
  getPendingVerifications,
  updateVerificationStatus,
} = require("../controllers/adminVerificationController");

const router = express.Router();

// Apply protect and admin authorization to ALL routes in this router
router.use(protect);
router.use(authorize("admin"));

// ─── Dashboard & Analytics ───────────────────────────────────────
router.get("/dashboard/stats", getDashboardStats);
router.get("/analytics", getAnalytics);
router.get("/logs", getAdminLogs);

// ─── User Management ──────────────────────────────────────────────
router.get("/users", getUsers);
router.patch("/users/:id/ban", banUser);
router.patch("/users/:id/unban", unbanUser);
router.patch("/users/:id/promote", promoteUser);
router.patch("/users/:id/demote", demoteUser);

// ─── Property Management ──────────────────────────────────────────
router.get("/properties", getProperties);
router.patch("/properties/:id/feature", toggleFeatureProperty);
router.patch("/properties/:id/unfeature", toggleFeatureProperty);
router.patch("/properties/:id/activate", toggleActiveProperty);
router.patch("/properties/:id/deactivate", toggleActiveProperty);

// ─── Verification Management ──────────────────────────────────────
router.get("/verifications", getPendingVerifications); 
router.put("/verifications/:id/status", updateVerificationStatus);

module.exports = router;
