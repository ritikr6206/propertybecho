const { getIO } = require("../socket/socketInstance");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// @desc    Create or get a conversation for a property
// @route   POST /api/chats/conversations
// @access  Private
const createOrGetConversation = asyncHandler(async (req, res) => {
  const { propertyId, otherUserId } = req.body;

  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  const isOwner = property.owner.toString() === req.user._id.toString();
  let buyerId, sellerId;

  if (isOwner) {
    // Owner (landlord/seller) initiating chat — needs otherUserId (tenant/buyer)
    if (!otherUserId) {
      throw new ApiError("You cannot message yourself. Provide otherUserId for the other party.", 400);
    }
    if (otherUserId.toString() === req.user._id.toString()) {
      throw new ApiError("You cannot message yourself", 400);
    }
    buyerId = otherUserId;
    sellerId = req.user._id;
  } else {
    // Buyer/Tenant initiating chat
    buyerId = req.user._id;
    sellerId = property.owner;
  }

  // Check if conversation already exists
  let conversation = await Conversation.findOne({
    property: propertyId,
    buyer: buyerId,
    seller: sellerId,
  });

  if (!conversation) {
    const snapshotImage = property.images && property.images.length > 0 ? property.images[0].url : null;

    conversation = await Conversation.create({
      property: propertyId,
      buyer: buyerId,
      seller: sellerId,
      propertySnapshot: {
        title: property.title,
        price: property.price,
        image: snapshotImage,
      },
    });
  }

  res.status(200).json({
    success: true,
    data: conversation,
  });
});

// @desc    Get all conversations for the logged-in user
// @route   GET /api/chats/conversations
// @access  Private
const getMyConversations = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const conversations = await Conversation.find({
    $or: [{ buyer: userId }, { seller: userId }],
    archivedBy: { $ne: userId },
  })
    .populate("buyer", "name profileImage")
    .populate("seller", "name profileImage")
    .sort("-lastMessageAt")
    .lean();

  const conversationIds = conversations.map(c => c._id);
  const unreadCounts = await Message.aggregate([
    {
      $match: {
        conversation: { $in: conversationIds },
        receiver: userId,
        read: false,
      },
    },
    {
      $group: {
        _id: "$conversation",
        count: { $sum: 1 },
      },
    },
  ]);

  const unreadMap = {};
  unreadCounts.forEach(u => { unreadMap[u._id.toString()] = u.count; });

  for (let conv of conversations) {
    conv.unreadCount = unreadMap[conv._id.toString()] || 0;
  }

  res.status(200).json({
    success: true,
    count: conversations.length,
    data: conversations,
  });
});

// @desc    Get conversation by ID
// @route   GET /api/chats/conversations/:id
// @access  Private
const getConversationById = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id)
    .populate("buyer", "name profileImage")
    .populate("seller", "name profileImage");

  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  // Ensure user is part of the conversation
  if (
    conversation.buyer._id.toString() !== req.user._id.toString() &&
    conversation.seller._id.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to view this conversation", 403);
  }

  res.status(200).json({
    success: true,
    data: conversation,
  });
});

// @desc    Archive a conversation
// @route   PUT /api/chats/conversations/:id/archive
// @access  Private
const archiveConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);

  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  // Ensure user is part of the conversation
  if (
    conversation.buyer.toString() !== req.user._id.toString() &&
    conversation.seller.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to modify this conversation", 403);
  }

  // Add user to archivedBy array if not already present
  if (!conversation.archivedBy.includes(req.user._id)) {
    conversation.archivedBy.push(req.user._id);
    await conversation.save();
  }

  res.status(200).json({
    success: true,
    message: "Conversation archived successfully",
  });
});

// @desc    Get messages for a conversation
// @route   GET /api/chats/conversations/:id/messages
// @access  Private
const getMessages = asyncHandler(async (req, res) => {
  const conversationId = req.params.id;
  const userId = req.user._id;

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  if (
    conversation.buyer.toString() !== userId.toString() &&
    conversation.seller.toString() !== userId.toString()
  ) {
    throw new ApiError("Not authorized to view these messages", 403);
  }

  const limit = parseInt(req.query.limit) || 50;
  const before = req.query.before;

  const query = { conversation: conversationId };
  if (before) {
    query.createdAt = { $lt: new Date(before) };
  }

  const messages = await Message.find(query)
    .populate("sender", "name profileImage")
    .sort("-createdAt")
    .limit(limit + 1);

  const hasMore = messages.length > limit;
  const result = hasMore ? messages.slice(0, limit) : messages;
  result.reverse();

  await Message.updateMany(
    {
      conversation: conversationId,
      receiver: userId,
      read: false,
    },
    {
      $set: { read: true },
    }
  );

  res.status(200).json({
    success: true,
    hasMore,
    data: result,
  });
});

// @desc    Send a message (REST fallback)
// @route   POST /api/chats/messages
// @access  Private
const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, messageText } = req.body;
  const senderId = req.user._id;

  const { createMessage, createMessageNotification, getUnreadNotificationCount } = require("../services/messageService");

  const { message, conversation, receiverId } = await createMessage({
    conversationId,
    senderId,
    messageText,
  });

  // Create notification (REST path always creates one since there's no room awareness)
  const notification = await createMessageNotification({
    receiverId,
    conversationId,
    propertyTitle: conversation.propertySnapshot.title,
  });

  // Emit real-time events via Socket.IO
  const io = getIO();
  if (io) {
    io.to(`chat:${conversationId}`).emit("chat:newMessage", {
      message: message.toObject(),
    });
    io.to(`user:${receiverId}`).emit("notification:new", {
      notification: notification.toObject(),
    });
    const unreadCount = await getUnreadNotificationCount(receiverId);
    io.to(`user:${receiverId}`).emit("notification:unreadCount", { count: unreadCount });
  }

  res.status(201).json({
    success: true,
    data: message,
  });
});

module.exports = {
  createOrGetConversation,
  getMyConversations,
  getConversationById,
  archiveConversation,
  getMessages,
  sendMessage,
};

