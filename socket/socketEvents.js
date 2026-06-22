// ─── Socket.IO Event Handlers ───────────────────────────────────
const Message = require("../models/Message");
const { createMessage, createMessageNotification, getUnreadNotificationCount } = require("../services/messageService");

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

  // ─── Chat Messages (Real-time primary path) ────────────────────

  socket.on("chat:sendMessage", async ({ conversationId, messageText }) => {
    try {
      const { message, conversation, receiverId } = await createMessage({
        conversationId,
        senderId: userId,
        messageText,
      });

      // Emit message to the chat room
      io.to(`chat:${conversationId}`).emit("chat:newMessage", {
        message: message.toObject(),
      });

      // Only create a notification if the receiver is NOT in the chat room
      const receiverSockets = await io.in(`chat:${conversationId}`).fetchSockets();
      const receiverInRoom = receiverSockets.some(s => s.user && s.user.id === receiverId);

      if (!receiverInRoom) {
        const notification = await createMessageNotification({
          receiverId,
          conversationId,
          propertyTitle: conversation.propertySnapshot.title,
        });

        io.to(`user:${receiverId}`).emit("notification:new", {
          notification: notification.toObject(),
        });
      }

      const unreadCount = await getUnreadNotificationCount(receiverId);
      io.to(`user:${receiverId}`).emit("notification:unreadCount", {
        count: unreadCount,
      });
    } catch (error) {
      console.error("Socket chat:sendMessage error:", error.message);
    }
  });

  // ─── Typing Indicators ──────────────────────────────────────────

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

  // ─── Read Receipts ──────────────────────────────────────────────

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

