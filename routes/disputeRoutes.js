const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  createDispute,
  getMyDisputes,
  getDisputeById,
  resolveDispute,
} = require("../controllers/disputeController");

// All routes require authentication
router.use(protect);

router.post("/", createDispute);
router.get("/my", getMyDisputes);
router.get("/:id", getDisputeById);
router.patch("/:id/resolve", authorize("admin"), resolveDispute);

module.exports = router;
