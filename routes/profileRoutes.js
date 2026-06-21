const express = require("express");
const router = express.Router();
const {
  getMyProfile,
  updateMyProfile,
  uploadProfileImage,
  deleteProfileImage,
  getProfileByUserId,
  getAllProfiles,
  deleteProfile,
} = require("../controllers/profileController");
const { protect, authorize } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// ─── Public Routes ──────────────────────────────────────────────
router.get("/user/:userId", getProfileByUserId);

// ─── Protected Routes (Logged-in User) ──────────────────────────
router.get("/me", protect, getMyProfile);
router.put("/me", protect, updateMyProfile);
router.put("/me/image", protect, upload.single("profileImage"), uploadProfileImage);
router.delete("/me/image", protect, deleteProfileImage);

// ─── Admin Routes ───────────────────────────────────────────────
router.get("/all", protect, authorize("admin"), getAllProfiles);
router.delete("/:userId", protect, authorize("admin"), deleteProfile);

module.exports = router;
