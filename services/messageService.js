const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

/**
 * Core message-sending logic shared by both REST and Socket.IO paths.
 *
 * @param {Object} params
 * @param {string} params.conversationId
 * @param {string} params.senderId
 * @param {string} params.messageText
 * @returns {Object} { message, conversation, receiverId }
 * @throws {Error} on validation or auth failure
 */
const createMessage = async ({ conversationId, senderId, messageText }) => {
  if (!messageText || !messageText.trim()) {
    throw new Error("Message cannot be empty");
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const senderStr = senderId.toString();
  const isBuyer = conversation.buyer.toString() === senderStr;
  const isSeller = conversation.seller.toString() === senderStr;

  if (!isBuyer && !isSeller) {
    throw new Error("Not authorized to send messages in this conversation");
  }

  const receiverId = isBuyer
    ? conversation.seller.toString()
    : conversation.buyer.toString();

  // Update conversation metadata
  conversation.archivedBy = [];
  conversation.lastMessage = messageText.trim();
  conversation.lastMessageAt = Date.now();
  await conversation.save();

  // Persist message
  const message = await Message.create({
    conversation: conversationId,
    sender: senderId,
    receiver: receiverId,
    message: messageText.trim(),
  });

  await message.populate("sender", "name profileImage");

  return { message, conversation, receiverId };
};

/**
 * Create a notification for a new message.
 *
 * @param {Object} params
 * @param {string} params.receiverId
 * @param {string} params.conversationId
 * @param {string} params.propertyTitle
 * @returns {Object} notification document
 */
const createMessageNotification = async ({ receiverId, conversationId, propertyTitle }) => {
  return Notification.create({
    user: receiverId,
    title: "New Message",
    message: `New message regarding ${propertyTitle}`,
    type: "system",
    relatedEntity: conversationId,
  });
};

/**
 * Get the unread notification count for a user.
 */
const getUnreadNotificationCount = async (userId) => {
  return Notification.countDocuments({ user: userId, read: false });
};

module.exports = {
  createMessage,
  createMessageNotification,
  getUnreadNotificationCount,
};
