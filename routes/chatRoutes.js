const express = require("express");
const router = express.Router();
const {
  createOrGetConversation,
  getMyConversations,
  getConversationById,
  archiveConversation,
  getMessages,
  sendMessage,
} = require("../controllers/chatController");
const { protect } = require("../middleware/authMiddleware");

// All chat routes are protected
router.use(protect);

// Conversation Routes
router.post("/conversations", createOrGetConversation);
router.get("/conversations", getMyConversations);
router.get("/conversations/:id", getConversationById);
router.put("/conversations/:id/archive", archiveConversation);

// Message Routes
router.get("/conversations/:id/messages", getMessages);
router.post("/messages", sendMessage);

module.exports = router;
