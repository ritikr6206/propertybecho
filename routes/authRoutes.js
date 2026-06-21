const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

// ─── Public Routes ──────────────────────────────────────────────
router.post("/register", register);
router.post("/login", login);

// ─── Protected Routes (Requires Login) ─────────────────────────
router.get("/me", protect, getMe);
router.put("/update-profile", protect, updateProfile);
router.put("/change-password", protect, changePassword);

module.exports = router;
