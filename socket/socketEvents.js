// ─── Socket.IO Event Handlers ───────────────────────────────────
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

/**
 * Register all event handlers for a connected socket
 */
const registerSocketEvents = (io, socket) => {
  const userId = socket.user.id;

  // ─── Room Management ────────────────────────────────────────────

  socket.on("join:conversation", ({ conversationId }) => {
    if (conversationId) {
      socket.join(`chat:${conversationId}`);
    }
  });

  socket.on("leave:conversation", ({ conversationId }) => {
    if (conversationId) {
      socket.leave(`chat:${conversationId}`);
    }
  });

  // ─── Property Chat Messages ─────────────────────────────────────

  socket.on("chat:sendMessage", async ({ conversationId, messageText }) => {
    try {
      if (!messageText || !messageText.trim() || !conversationId) return;

      const conversation = await Conversation.findById(conversationId);
      if (!conversation) return;

      // Verify user is part of conversation
      const isBuyer = conversation.buyer.toString() === userId;
      const isSeller = conversation.seller.toString() === userId;
      if (!isBuyer && !isSeller) return;

      const receiverId = isBuyer
        ? conversation.seller.toString()
        : conversation.buyer.toString();

      // Unarchive and update last message
      conversation.archivedBy = [];
      conversation.lastMessage = messageText.trim();
      conversation.lastMessageAt = Date.now();
      await conversation.save();

      // Create message in DB
      const message = await Message.create({
        conversation: conversationId,
        sender: userId,
        receiver: receiverId,
        message: messageText.trim(),
      });

      await message.populate("sender", "name profileImage");

      // Create notification
      const notification = await Notification.create({
        user: receiverId,
        title: "New Message",
        message: `You have a new message regarding ${conversation.propertySnapshot.title}`,
        type: "system",
        relatedEntity: conversationId,
      });

      // Emit message to the chat room
      io.to(`chat:${conversationId}`).emit("chat:newMessage", {
        message: message.toObject(),
      });

      // Emit notification to receiver's personal room
      io.to(`user:${receiverId}`).emit("notification:new", {
        notification: notification.toObject(),
      });

      // Emit updated unread count to receiver
      const unreadCount = await Notification.countDocuments({
        user: receiverId,
        read: false,
      });
      io.to(`user:${receiverId}`).emit("notification:unreadCount", {
        count: unreadCount,
      });
    } catch (error) {
      console.error("Socket chat:sendMessage error:", error.message);
    }
  });

  // ─── Property Chat Typing Indicators ────────────────────────────

  socket.on("chat:typing", ({ conversationId }) => {
    if (conversationId) {
      socket.to(`chat:${conversationId}`).emit("chat:typing", {
        userId,
        conversationId,
      });
    }
  });

  socket.on("chat:stopTyping", ({ conversationId }) => {
    if (conversationId) {
      socket.to(`chat:${conversationId}`).emit("chat:stopTyping", {
        userId,
        conversationId,
      });
    }
  });

  // ─── Property Chat Read Receipts ────────────────────────────────

  socket.on("chat:markRead", async ({ conversationId }) => {
    try {
      if (!conversationId) return;

      await Message.updateMany(
        {
          conversation: conversationId,
          receiver: userId,
          read: false,
        },
        { $set: { read: true } }
      );

      // Notify the chat room that messages were read
      socket.to(`chat:${conversationId}`).emit("chat:messagesRead", {
        conversationId,
        readBy: userId,
      });
    } catch (error) {
      console.error("Socket chat:markRead error:", error.message);
    }
  });


};

module.exports = { registerSocketEvents };
