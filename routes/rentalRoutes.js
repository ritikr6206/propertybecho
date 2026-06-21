const express = require("express");
const router = express.Router();

const {
  applyForRental,
  getMyApplications,
  getApplicationById,
  getPropertyApplications,
  verifyDocuments,
  approveApplication,
  rejectApplication,
  withdrawApplication,
  getAllRentalApplications,
  getMyApplicationForProperty,
  getMyAppliedPropertyIds
} = require("../controllers/rentalController");

const { protect, authorize } = require("../middleware/authMiddleware");
const uploadVerificationDocuments = require("../middleware/documentUploadMiddleware");

// Tenant Routes
router.post(
  "/apply",
  protect,
  uploadVerificationDocuments.array("documents", 5),
  applyForRental
);

router.get("/my-applications", protect, getMyApplications);
router.get("/my-applied-property-ids", protect, getMyAppliedPropertyIds);
router.get("/property/:propertyId/my-application", protect, getMyApplicationForProperty);
router.patch("/:id/withdraw", protect, withdrawApplication);

// Shared Routes
router.get("/application/:id", protect, getApplicationById);

// Landlord Routes
router.get("/property/:propertyId", protect, getPropertyApplications);
router.patch("/:id/verify", protect, verifyDocuments);
router.patch("/:id/approve", protect, approveApplication);
router.patch("/:id/reject", protect, rejectApplication);

// Admin Routes
router.get("/admin/all", protect, authorize("admin"), getAllRentalApplications);

module.exports = router;
