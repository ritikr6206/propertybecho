const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");

const {
  getConversationByApplication,
  getMessages,
  sendMessage,
  markAsRead,
} = require("../controllers/rentalChatController");

router.get("/application/:applicationId", protect, getConversationByApplication);
router.get("/:conversationId/messages", protect, getMessages);
router.post("/:conversationId/messages", protect, sendMessage);
router.patch("/:conversationId/read", protect, markAsRead);

module.exports = router;
