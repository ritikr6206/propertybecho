const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getMyTransactions,
  getTransactionById,
  updateTransactionStatus,
  cancelTransaction,
  getTimeline,
  uploadDocument,
  verifyDocument,
  getDocuments,
} = require("../controllers/transactionController");
const upload = require("../middleware/documentUploadMiddleware");

// All routes require authentication
router.use(protect);

router.get("/", getMyTransactions);
router.get("/:id", getTransactionById);
router.patch("/:id/status", updateTransactionStatus);
router.patch("/:id/cancel", cancelTransaction);
router.get("/:id/timeline", getTimeline);
router.get("/:id/documents", getDocuments);
router.post("/:id/documents", upload.array("documents", 5), uploadDocument);
router.patch("/:id/documents/:docId/verify", verifyDocument);

module.exports = router;
